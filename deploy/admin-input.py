"""Prompts stay on stderr; only JSON goes through the pipe to bootstrap-admin."""
import getpass,json,sys
if not sys.stdin.isatty():raise SystemExit('請從互動終端執行，密碼不會寫入指令或檔案。')
def prompt(label):
 print(label,file=sys.stderr,end='',flush=True)
 return sys.stdin.readline().strip()
username=prompt('本站管理員帳號（英文小寫、數字或連字號）：')
name=prompt('顯示名稱：')
password=getpass.getpass('新的本站密碼（至少12字、最多72 bytes，不是學校密碼）：')
if password!=getpass.getpass('再輸入一次：'):raise SystemExit('兩次密碼不一致，沒有建立帳號。')
print(json.dumps({'username':username,'displayName':name,'password':password},ensure_ascii=False))
