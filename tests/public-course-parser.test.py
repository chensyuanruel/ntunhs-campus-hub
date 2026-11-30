import unittest,sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from public_course_parser import normalize

def span(field,index,text,title=''):
 return f'<span id="ContentPlaceHolder1_NewGridView_{field}_{index}" title="{title}">{text}</span>'
def course(group,index,code,name,day=1,weeks='全18週'):
 fields={'lblSEMNo':'1151','hidCOURSEFULLNO':code,'lblCourseName':name,'lblGroupName':'公開範例系所','lblCredit':'2','lblTeachNames':'公開教師','hidWEEKDESC':weeks,'lblWeekNo':str(day),'lblRoomNo':'F101','lblSecNo':'1~2節','hidKEY':'SHOULD_NOT_BE_IMPORTED'}
 return '<tr group="'+group+'">'+''.join(span(k,index,v,'節01(08:10~09:00)&#92;n節02(09:10~10:00)' if k=='lblSecNo' else '') for k,v in fields.items())+'</tr>'
def grid(*rows):return '<table id="ContentPlaceHolder1_NewGridView">'+''.join(rows)+'</table>'
class ParserTests(unittest.TestCase):
 def test_grouped_rows_preserve_multiple_meetings_and_week_text(self):
  follow='<tr group="0001">'+span('lblWeekNo',1,'3')+span('lblRoomNo',1,'F102')+span('lblSecNo',1,'3節','節03(10:10~11:00)')+'</tr>'
  result=normalize(grid(course('0001',0,'12345678901110','公開課程',weeks='第1,3,5週'),follow,course('0002',2,'12345678901111','另一門')))
  self.assertEqual(result['courseCount'],2);self.assertEqual(result['sourceRowCount'],3);self.assertEqual(result['meetingCount'],3);self.assertEqual(result['courses'][0]['weeksText'],'第1,3,5週');self.assertEqual(result['courses'][0]['schedules'][1]['weekday'],3)
  self.assertEqual(result['courses'][0]['schedules'][0]['periods'][0]['startMinute'],490);self.assertIn('\n',result['courses'][0]['schedules'][0]['timeText']);self.assertNotIn('SHOULD_NOT_BE_IMPORTED',json.dumps(result))
 def test_empty_wrong_term_and_duplicate_codes_rejected(self):
  with self.assertRaises(ValueError):normalize('<html>沒有查詢結果</html>')
  with self.assertRaises(ValueError):normalize(grid(course('0001',0,'12345678901110','課程')),'1152')
  with self.assertRaises(ValueError):normalize(grid(course('0001',0,'12345678901110','A'),course('0002',1,'12345678901110','B')))
if __name__=='__main__':unittest.main()
