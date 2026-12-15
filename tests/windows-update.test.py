import importlib.util,json,sqlite3,subprocess,tempfile,time,unittest
from unittest.mock import patch
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
s=importlib.util.spec_from_file_location("agent",ROOT/"deploy/windows-update.py")
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
class Tests(unittest.TestCase):
 def payload(self):
  a="a"*40;b="b"*40
  return dict(repository=m.REPOSITORY,sha=b,baseSha=a,previousSha=a,risk="LOW",createdAt=time.time(),reviewEvidence="Exact-source review",checks={k:dict(status="PASS",sha=b,baseSha=a) for k in m.GATES})
 def test_valid(self):m.validate_release(self.payload(),"a"*40)
 def test_reject_stale_sha_checks(self):
  p=self.payload();p["checks"]["build"]["sha"]="c"*40
  with self.assertRaises(ValueError):m.validate_release(p,"a"*40)
 def test_reject_old_current(self):
  with self.assertRaises(ValueError):m.validate_release(self.payload(),"c"*40)
 def test_reject_old_base(self):
  p=self.payload();p["baseSha"]="c"*40
  with self.assertRaises(ValueError):m.validate_release(p,"a"*40)
 def test_reject_high(self):
  p=self.payload();p["risk"]="HIGH"
  with self.assertRaises(ValueError):m.validate_release(p,"a"*40)
 def test_reject_expired(self):
  p=self.payload();p["createdAt"]=0
  with self.assertRaises(ValueError):m.validate_release(p,"a"*40)
 def test_reject_missing_gate(self):
  p=self.payload();del p["checks"]["e2e"]
  with self.assertRaises(ValueError):m.validate_release(p,"a"*40)
 def test_sensitive_paths(self):
  for p in ("deploy/agent.py","prisma/schema.prisma","package-lock.json","src/lib/security.ts",".github/workflows/test.yml","src/app/api/auth/login/route.ts","src/proxy.ts"):
   with self.assertRaises(ValueError):m.validate_paths([p])
  m.validate_paths(["src/app/globals.css"])
 def test_production_secrets_not_in_build(self):
  e=m.isolated_env(Path("/isolated/test.db"),"https://test.invalid","a"*40)
  self.assertEqual(e["APP_ENV"],"test");self.assertNotIn("GH_TOKEN",e);self.assertEqual(e["DEMO_AUTH"],"false")
 def test_backup_never_overwrites(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);db=p/"db";c=sqlite3.connect(db);c.execute("create table t(id primary key)");c.execute("insert into t values(1)");c.commit();c.close();before=db.read_bytes()
   m.snapshot(db,p/"backup");self.assertEqual(before,db.read_bytes())
   with self.assertRaises(ValueError):m.snapshot(db,p/"backup")
 def test_lock(self):
  with tempfile.TemporaryDirectory() as d:
   with m.exclusive_lock(Path(d)/"lock"):
    with self.assertRaises(OSError):
     with m.exclusive_lock(Path(d)/"lock"):pass
 def test_signature_tampering(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);tool=ROOT/"deploy/release-envelope.mjs"
   def call(*args):return subprocess.run(["node",str(tool),*map(str,args)],capture_output=True)
   self.assertEqual(call("keygen",p/"key",p/"pub").returncode,0)
   (p/"payload").write_text(json.dumps(self.payload()))
   self.assertEqual(call("sign",p/"payload",p/"key",p/"envelope").returncode,0)
   self.assertEqual(call("verify",p/"envelope",p/"pub").returncode,0)
   e=json.loads((p/"envelope").read_text());e["payload"]="e30=";(p/"envelope").write_text(json.dumps(e))
   self.assertNotEqual(call("verify",p/"envelope",p/"pub").returncode,0)
class FakeProcess:
 def __init__(self):self.alive=True
 def poll(self):return None if self.alive else 0
 def terminate(self):self.alive=False
 def wait(self,timeout=None):return 0
class SwitchTests(unittest.TestCase):
 def agent(self,p):
  a=object.__new__(m.Agent);a.root=p;a.database=p/"live.db";a.current=dict(sha="a"*40,repo="old");a.app=FakeProcess();a.event=lambda *args,**kwargs:None
  c=sqlite3.connect(a.database);c.execute("create table t(id primary key)");c.execute("insert into t values(1)");c.commit();c.close()
  a.prepare=lambda r:dict(sha=r["sha"],repo="candidate")
  return a
 def test_failed_build_keeps_site_running(self):
  with tempfile.TemporaryDirectory() as d:
   a=self.agent(Path(d));old=a.app
   def fail(r):raise RuntimeError("Build failure")
   a.prepare=fail
   with self.assertRaises(RuntimeError):a.deploy(dict(sha="b"*40))
   self.assertTrue(old.alive);self.assertFalse(list(Path(d).glob("backup*")))
 def test_failed_switch_rolls_back_code_not_new_data(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);a=self.agent(p)
   def start(r):
    if r["sha"]=="b"*40:
     c=sqlite3.connect(a.database);c.execute("insert into t values(2)");c.commit();c.close();raise RuntimeError("Health failed")
    return FakeProcess()
   a.start=start
   with self.assertRaises(RuntimeError):a.deploy(dict(sha="b"*40))
   self.assertEqual(json.loads((p/"active.json").read_text())["sha"],"a"*40)
   with sqlite3.connect(a.database) as c:self.assertEqual(c.execute("select count(*) from t").fetchone()[0],2)
   self.assertFalse((p/"pending.json").exists());self.assertTrue(a.app.alive)
 def test_success_saves_stable_pointer_and_backup(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);a=self.agent(p);a.start=lambda r:FakeProcess();a.deploy(dict(sha="b"*40))
   self.assertEqual(a.current["sha"],"b"*40);self.assertEqual(len(list(p.glob("backup*"))),1);self.assertFalse((p/"pending.json").exists())
if __name__=="__main__":unittest.main()
