"""Read-only source and exclusive backup destination for both CLI entry points."""
import hashlib
import json
import sqlite3
from contextlib import closing
from pathlib import Path

def inspect(c):
 if c.execute('PRAGMA integrity_check').fetchone()[0]!='ok' or c.execute('PRAGMA foreign_key_check').fetchall():raise RuntimeError('資料完整性檢查失敗')
 result={}
 for (name,) in c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"):
  quoted='"'+name.replace('"','""')+'"';rows=c.execute('SELECT * FROM '+quoted).fetchall();normalized=sorted(json.dumps(row,ensure_ascii=False,default=str) for row in rows);result[name]={'count':len(rows),'sha256':hashlib.sha256('\n'.join(normalized).encode()).hexdigest()}
 return result

def snapshot(database, destination=None):
    source = Path(database).resolve(strict=True)
    if not source.is_file():
        raise ValueError("找不到資料庫檔案。")
    with closing(sqlite3.connect(source.as_uri()+"?mode=ro",uri=True)) as reader:
        reader.execute("BEGIN")
        before = inspect(reader)
        if destination is None:
            return {"integrity":"ok","tables":len(before),"rows":sum(v["count"] for v in before.values())}
        output = Path(destination).absolute()
        output.parent.mkdir(parents=True,exist_ok=True)
        output.touch(mode=0o600,exist_ok=False)
        with closing(sqlite3.connect(output)) as writer:
            reader.backup(writer)
    with closing(sqlite3.connect(output.as_uri()+"?mode=ro",uri=True)) as check:
        if before != inspect(check):
            raise RuntimeError("備份逐表內容雜湊不一致")
    return {"verified":True,"file":str(output),"tables":len(before)}
