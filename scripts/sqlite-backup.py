"""Consistent SQLite backup; restore checks never overwrite an existing target."""
import argparse,sqlite3,hashlib,json
from pathlib import Path
from datetime import datetime,timezone
p=argparse.ArgumentParser();p.add_argument('--database',default='prisma/dev.db');p.add_argument('--output');p.add_argument('--verify',action='store_true');a=p.parse_args()
source=Path(a.database).resolve()
if not source.is_file():raise SystemExit('找不到資料庫檔案。')
source_db=sqlite3.connect(f'file:{source}?mode=ro',uri=True)
source_db.execute("BEGIN")
def inspect(c):
 if c.execute('PRAGMA integrity_check').fetchone()[0]!='ok' or c.execute('PRAGMA foreign_key_check').fetchall():raise RuntimeError('資料完整性檢查失敗')
 result={}
 for (name,) in c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"):
  quoted='"'+name.replace('"','""')+'"';rows=c.execute('SELECT * FROM '+quoted).fetchall();normalized=sorted(json.dumps(row,ensure_ascii=False,default=str) for row in rows);result[name]={'count':len(rows),'sha256':hashlib.sha256('\n'.join(normalized).encode()).hexdigest()}
 return result
before=inspect(source_db)
if a.verify:print(json.dumps({'integrity':'ok','tables':len(before),'rows':sum(v['count'] for v in before.values())},ensure_ascii=False));raise SystemExit(0)
output=Path(a.output or f'.codex-backups/database-{datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")}.db').resolve()
if output.exists():raise SystemExit('目的檔案已存在；為保護資料，不會覆寫。')
output.parent.mkdir(parents=True,exist_ok=True)
target=sqlite3.connect(output);source_db.backup(target);target.close();source_db.rollback();source_db.close();check=sqlite3.connect(f'file:{output}?mode=ro',uri=True);after=inspect(check)
if before!=after:raise RuntimeError('備份逐表內容雜湊不一致')
output.chmod(0o600);print(json.dumps({'verified':True,'file':str(output),'tables':len(before)},ensure_ascii=False))
