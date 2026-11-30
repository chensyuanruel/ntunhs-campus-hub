import argparse,subprocess,sys,re,secrets
from datetime import datetime,timezone
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--database',default='/data/campus.db');p.add_argument('--directory',default='/backups');p.add_argument('--keep-days',type=int,default=30);a=p.parse_args()
if a.keep_days<1:raise SystemExit('保留天數至少1天。')
folder=Path(a.directory).resolve();folder.mkdir(parents=True,exist_ok=True,mode=0o700)
now=datetime.now(timezone.utc);name=f'campus-auto-{now.strftime("%Y%m%dT%H%M%SZ")}-{secrets.token_hex(4)}.db'
result=subprocess.run([sys.executable,str(Path(__file__).with_name('sqlite-backup.py')),'--database',a.database,'--output',str(folder/name)],check=False)
if result.returncode:raise SystemExit('新備份未驗證成功，保留所有舊備份。')
removed=0
for item in folder.iterdir():
 if item.is_symlink() or not item.is_file():continue
 match=re.fullmatch(r'campus-auto-(\d{8}T\d{6}Z)-[0-9a-f]{8}\.db',item.name)
 if not match:continue
 created=datetime.strptime(match[1],'%Y%m%dT%H%M%SZ').replace(tzinfo=timezone.utc)
 if (now-created).total_seconds()>a.keep_days*86400:item.unlink();removed+=1
print(f'已建立且驗證新的私人備份；清理{removed}份超過保留期限的自動備份。')
