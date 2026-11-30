"""Fetch one anonymous public course query; never reads or sends school cookies."""
import argparse,hashlib,json,urllib.request,urllib.parse
from html.parser import HTMLParser
from datetime import datetime,timezone
from pathlib import Path
from public_course_parser import normalize
URL='https://system10.ntunhs.edu.tw/AcadInfoSystem/Modules/QueryCourse/QueryCourse.aspx'
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):raise RuntimeError('公開頁發生轉址，停止查詢；不跟隨登入頁。')
class Form(HTMLParser):
 def __init__(self):super().__init__();self.data={};self.select=None;self.chosen=False;self.sem_options={};self.sem_checks={};self.option=None
 def handle_starttag(self,t,attrs):
  a=dict(attrs)
  if t=='input' and a.get('name'):
   if a.get('type','text') in ('text','hidden'):self.data[a['name']]=a.get('value','')
   if 'cblSemNo$' in a['name']:self.sem_checks[a.get('value')]=a['name']
  if t=='select':self.select=a.get('name');self.chosen=False
  if t=='option' and self.select:
   if not self.chosen or 'selected' in a:self.data[self.select]=a.get('value','');self.chosen=True
   if self.select.endswith('$ddlSem'):self.option={'value':a.get('value',''),'system':a.get('systemtype',''),'parts':[]}
 def handle_data(self,s):
  if self.option:self.option['parts'].append(s)
 def handle_endtag(self,t):
  if t=='option' and self.option:self.sem_options[self.option['value']]={'system':self.option['system'],'label':''.join(self.option['parts']).strip()};self.option=None
  if t=='select':self.select=None

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--term',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
 if not args.term.isdigit() or len(args.term)!=4 or args.term[-1] not in '12':raise ValueError('請提供如 1151 的公開學期代碼')
 opener=urllib.request.build_opener(NoRedirect());headers={'User-Agent':'CampusHub-LocalPublicCatalog/0.1','Accept':'text/html'}
 with opener.open(urllib.request.Request(URL,headers=headers),timeout=40) as response:initial=response.read(2_000_001)
 if len(initial)>2_000_000:raise ValueError('公開表單過大')
 form=Form();form.feed(initial.decode('utf-8-sig'));selected=form.sem_options.get(args.term)
 if not selected or selected['system']!='N' or args.term not in form.sem_checks:raise ValueError('此學期未在新版公開查詢選單中，不猜測未公布資料')
 form.data.update({'ctl00$ContentPlaceHolder1$ddlSem':args.term,'ctl00$ContentPlaceHolder1$hidSystemType':'N','ctl00$ContentPlaceHolder1$btnQuery':'查詢',form.sem_checks[args.term]:args.term})
 req=urllib.request.Request(URL,data=urllib.parse.urlencode(form.data).encode(),headers={**headers,'Content-Type':'application/x-www-form-urlencoded','Origin':'https://system10.ntunhs.edu.tw','Referer':URL})
 with opener.open(req,timeout=60) as response:raw=response.read(25_000_001)
 if len(raw)>25_000_000:raise ValueError('公開回應超過大小限制')
 data=normalize(raw.decode('utf-8-sig'),args.term)
 data.update({'schemaVersion':1,'sourceUrl':URL,'termLabel':selected['label'],'verifiedAt':datetime.now(timezone.utc).isoformat(),'sha256':hashlib.sha256(raw).hexdigest()})
 output=Path(args.output);output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(data,ensure_ascii=False,indent=2));print(f"已解析 {data['courseCount']} 門公開課程，未登入或使用學校 Cookie。")
if __name__=='__main__':
 try:main()
 except Exception as error:raise SystemExit(f'公開資料查詢失敗：{type(error).__name__}；未更新既有快照。')
