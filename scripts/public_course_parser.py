from html.parser import HTMLParser
from pathlib import Path
from collections import Counter
import re,json,hashlib
class Grid(HTMLParser):
 def __init__(self):super().__init__();self.in_grid=False;self.tables=0;self.tr_depth=0;self.active=None;self.row_depth=None;self.spans=[];self.rows=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='table':
   if self.in_grid:self.tables+=1
   elif a.get('id')=='ContentPlaceHolder1_NewGridView':self.in_grid=True;self.tables=1
  if not self.in_grid:return
  if tag=='tr':
   self.tr_depth+=1
   if a.get('group') is not None:
    if self.active:raise ValueError('nested source group')
    self.active={'group':a['group'],'fields':{}};self.row_depth=self.tr_depth
  if tag=='span' and self.active:self.spans.append({'field':re.sub(r'_\d+$','',a.get('id','').split('NewGridView_')[-1]) if 'NewGridView_' in a.get('id','') else None,'attrs':a,'parts':[]})
 def handle_data(self,text):
  if self.active:
   for frame in self.spans:frame['parts'].append(text)
 def handle_endtag(self,tag):
  if not self.in_grid:return
  if tag=='span' and self.active and self.spans:
   frame=self.spans.pop()
   if frame['field']:self.active['fields'][frame['field']]={'text':''.join(frame['parts']).strip(),'title':frame['attrs'].get('title','')}
  if tag=='tr':
   if self.active and self.row_depth==self.tr_depth:
    self.rows.append(self.active);self.active=None;self.spans=[];self.row_depth=None
   self.tr_depth-=1
  if tag=='table':
   self.tables-=1
   if not self.tables:self.in_grid=False

def normalize(text,term='1151'):
 p=Grid();p.feed(text)
 if not p.rows:raise ValueError('沒有公開課程結果，不能以空資料覆寫')
 groups={}
 for row in p.rows:
  group=groups.setdefault(row['group'],{'fields':{},'rows':[]})
  for key,value in row['fields'].items():
   if key not in group['fields'] or not group['fields'][key]['text']:group['fields'][key]=value
  group['rows'].append(row['fields'])
 courses=[]
 def minutes(s):return int(s[:2])*60+int(s[3:])
 for index,g in groups.items():
  f=g['fields'];get=lambda key:f.get(key,{}).get('text','')
  if get('lblSEMNo')!=term:raise ValueError('學期不一致')
  code=get('hidCOURSEFULLNO');name=get('lblCourseName');dept=get('lblGroupName')
  if not all((code,name,dept)):raise ValueError(f'缺少課程主要欄位：{index}')
  schedules=[]
  for row in g['rows']:
   val=lambda key:row.get(key,{}).get('text','')
   title=row.get('lblSecNo',{}).get('title','').replace(chr(92)+"n",chr(10))
   slots=[]
   for period,start,end in re.findall(r'節\s*(\d+)\s*\(\s*(\d{2}:\d{2})\s*[~～]\s*(\d{2}:\d{2})\s*\)',title):
    if minutes(start)>=minutes(end):raise ValueError('時段順序錯誤')
    slots.append({'period':int(period),'startMinute':minutes(start),'endMinute':minutes(end)})
   day=int(val('lblWeekNo')) if val('lblWeekNo').isdigit() and 1<=int(val('lblWeekNo'))<=7 else None
   raw=val('lblSecNo')
   if day is None and not raw and not val('lblRoomNo'):continue
   entry={'weekday':day,'periodLabel':raw,'timeText':title,'periods':slots,'room':val('lblRoomNo'),'roomName':row.get('lblRoomNo',{}).get('title','')}
   if entry not in schedules:schedules.append(entry)
  credit=get('lblCredit');count=get('lblTotalCNT')
  courses.append({'sourceKey':code,'term':term,'code':code,'subjectCode':get('lblCourseNo'),'name':name,'department':dept,'grade':get('lblGrade'),'classGroup':get('lblClass'),'className':get('hidCLASSNAME'),'teachers':get('lblTeachNames') or get('hidTeachNames'),'credits':float(credit) if re.fullmatch(r'\d+(?:\.\d+)?',credit) else None,'courseType':get('lblCourseTypeName'),'publishedCount':int(count) if count.isdigit() else None,'weeksText':get('hidWEEKDESC'),'notes':f.get('lblRemark',{}).get('title',''),'schedules':schedules})
 keys=[c['sourceKey'] for c in courses]
 if len(keys)!=len(set(keys)):raise ValueError('公開課程全碼重複，需要人工核對，不自動合併')
 return {'term':term,'sourceRowCount':len(p.rows),'courseCount':len(courses),'meetingCount':sum(len(c['schedules']) for c in courses),'courses':courses}
