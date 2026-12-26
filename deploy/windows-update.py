"""Pinned, owner-installed Windows update agent. Never run on a public PR runner."""
import argparse, base64, hashlib, importlib.util, json, os, re, shutil, socket
import sqlite3, subprocess, sys, time, uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen, Request

REPOSITORY = "https://github.com/chensyuanruel/ntunhs-campus-hub.git"
FEED = "https://raw.githubusercontent.com/chensyuanruel/ntunhs-campus-hub/codex/deployment-channel/deploy/release-channel.json"
GATES = {"typecheck", "lint", "unit", "e2e", "build", "review"}
SENSITIVE = re.compile(r"^(prisma/|deploy/|scripts/|\.github/|package(-lock)?\.json$|next\.config\.|src/(middleware|proxy)\.|playwright\.config\.|src/generated/|src/lib/|src/app/api/|(middleware|proxy)\.)", re.I)

def validate_release(value, current_sha, now=None):
    now = now or time.time()
    if value.get("repository") != REPOSITORY or value.get("risk") != "LOW":
        raise ValueError("Repository or risk rejected")
    for key in ("sha", "baseSha", "previousSha"):
        if not re.fullmatch(r"[0-9a-f]{40}", value.get(key, "")):
            raise ValueError("Invalid exact SHA")
    if value["previousSha"] != current_sha or value["baseSha"] != current_sha:
        raise ValueError("Release is not based on current deployed version")
    if not now - 7*86400 <= value.get("createdAt", 0) <= now + 300:
        raise ValueError("Expired/future release")
    checks = value.get("checks", {})
    if not GATES <= checks.keys() or any(
        checks[k].get("status") != "PASS" or checks[k].get("sha") != value["sha"]
        or checks[k].get("baseSha") != value["baseSha"] for k in GATES
    ):
        raise ValueError("Missing, stale or failed checks")
    if not value.get("reviewEvidence"):
        raise ValueError("No review evidence")
    return value

def validate_paths(paths):
    if not paths or any(SENSITIVE.search(p) or p.startswith(".") for p in paths):
        raise ValueError("Sensitive/unknown change requires separate approval")

def atomic_json(path, value):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)

def snapshot(path, output):
    if output.exists():
        raise ValueError("Backup already exists")
    with sqlite3.connect("file:" + path.as_posix() + "?mode=ro", uri=True) as source:
        if source.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or source.execute("PRAGMA foreign_key_check").fetchall():
            raise ValueError("Database integrity check failed")
        with sqlite3.connect(output) as target:
            source.backup(target)
    return hashlib.sha256(output.read_bytes()).hexdigest()

@contextmanager
def exclusive_lock(path):
    # OS releases the lock after a crash; lockfile remains for recovery metadata.
    f = path.open("a+b")
    try:
        if os.name == "nt":
            import msvcrt
            f.seek(0); f.write(b"0"); f.flush(); f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield
    finally:
        f.close()

def run(command, cwd, log, env=None, timeout=1800):
    with log.open("ab") as output:
        subprocess.run([str(v) for v in command], cwd=cwd, env=env,
                       stdout=output, stderr=subprocess.STDOUT, timeout=timeout, check=True)

def isolated_env(database, origin, sha, production=False, extra=None):
    keep = {"PATH","SYSTEMROOT","WINDIR","COMSPEC","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA","PROGRAMFILES","PROGRAMFILES(X86)","HOMEDRIVE","HOMEPATH"}
    env = {k:v for k,v in os.environ.items() if k.upper() in keep}
    env.update(extra or {})
    env.update(NODE_ENV="production" if production else "development",
        APP_ENV="private" if production else "test", DEMO_AUTH="false",
        DATABASE_URL="file:"+database.as_posix(), APP_ORIGIN=origin,
        APP_VERSION=sha, NEXT_TELEMETRY_DISABLED="1")
    return env

class Agent:
    def __init__(self, config, host):
        self.c, self.host = config, host
        self.root = Path(config["stateDirectory"]).resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        self.database = Path(config["database"]).resolve(strict=True)
        self.node = Path(config["node"]).resolve(strict=True)
        self.npm = Path(config["npmCli"]).resolve(strict=True)
        self.script_shell = Path(config["scriptShell"]).resolve(strict=True)
        self.current = {"sha":config["currentSha"], "repo":str(Path(config["currentRepo"]).resolve(strict=True))}
        if (self.root/"active.json").exists():
            self.current = json.loads((self.root/"active.json").read_text())
        current_repo=Path(self.current["repo"])
        if self.root.is_relative_to(current_repo):
            raise ValueError("Runtime state must be outside source checkout")
        if not re.fullmatch(r"[0-9a-f]{40}", self.current["sha"]):
            raise ValueError("Invalid current SHA")
        actual=subprocess.check_output(["git","rev-parse","HEAD"],cwd=current_repo,text=True).strip()
        if actual != self.current["sha"] or not (current_repo/".next/BUILD_ID").is_file():
            raise ValueError("Current checkout/build must match verified SHA")
        for folder in (self.root, current_repo):
            if self.database.is_relative_to(folder):
                raise ValueError("Database must be outside updater state and source releases")
        self.origin = None
        self.app = None
        self.restart_id = ""
    def event(self, status, **details):
        with (self.root/"audit.ndjson").open("a", encoding="utf-8") as out:
            out.write(json.dumps({"at":datetime.now(timezone.utc).isoformat(),"status":status,**details})+"\n")
    def start(self, release):
        repo = Path(release["repo"])
        env = isolated_env(self.database, self.origin, release["sha"], True, self.c.get("runtimeEnv"))
        env["CAMPUS_RESTART_ID"] = self.restart_id
        app = self.spawn([self.node, repo/"node_modules/next/dist/bin/next", "start",
                          "--hostname","127.0.0.1","--port","3212"],
                          cwd=repo, log=self.root/("app-"+release["sha"]+".log"), env=env)
        try:
            self.host.wait_until_ready(app, "http://127.0.0.1:3212", release["sha"], 45)
            self.host.wait_until_ready(app, self.origin, release["sha"], 60)
            return app
        except Exception:
            app.terminate(); app.wait(timeout=20)
            raise
    def stop_app(self):
        if self.app and self.app.poll() is None:
            self.app.terminate(); self.app.wait(timeout=20)
        self.app = None
    def read_release(self):
        req = Request(FEED+"?poll="+str(int(time.time()//60)), headers={"Cache-Control":"no-cache","User-Agent":"CampusHubUpdater"})
        with urlopen(req, timeout=20) as response:
            data = response.read(256*1024+1)
        if len(data)>256*1024: raise ValueError("Feed too large")
        envelope = json.loads(data)
        if envelope.get("status") == "idle": return None
        (self.root/"envelope.json").write_bytes(data)
        verified = subprocess.check_output([str(self.node), str(Path(__file__).with_name("release-envelope.mjs")),
            "verify",str(self.root/"envelope.json"),str(Path(self.c["publicKey"]).resolve(strict=True))], timeout=20)
        release = json.loads(verified)
        if release.get("sha") == self.current["sha"]: return None
        return validate_release(release, self.current["sha"])
    def prepare(self, release):
        target = self.root/("release-"+release["sha"])
        if target.exists(): raise ValueError("Candidate exists; manual inspection required")
        log = self.root/("build-"+release["sha"]+".log")
        self.event("Preparing",sha=release["sha"])
        run(["git","clone","--no-checkout",REPOSITORY,target], self.root, log)
        run(["git","checkout","--detach",release["sha"]],target,log)
        actual = subprocess.check_output(["git","rev-parse","HEAD"],cwd=target,text=True).strip()
        if actual != release["sha"]: raise ValueError("Checkout version mismatch")
        run(["git","merge-base","--is-ancestor",self.current["sha"],release["sha"]],target,log)
        paths = subprocess.check_output(["git","diff","--name-only",self.current["sha"],release["sha"]],cwd=target,text=True).splitlines()
        validate_paths(paths)
        # Never build against the live database or inherit production secrets.
        testdb = target/"prisma/p1-test.db"
        env = isolated_env(testdb, self.origin, release["sha"])
        env["npm_config_script_shell"]=str(self.script_shell)
        run([self.node,self.npm,"ci"],target,log,env)
        run([self.node,target/"node_modules/next/dist/bin/next","typegen"],target,log,env)
        for step in ("typecheck","lint","test","test:e2e"):
            self.event("Testing",sha=release["sha"],step=step)
            run([self.node,self.npm,"run",step],target,log,env)
        run([self.node,self.npm,"run","build"],target,log,
            isolated_env(testdb,self.origin,release["sha"],True))
        return {"sha":release["sha"],"repo":str(target)}
    def deploy(self, release):
        failed = self.root/("failed-"+release["sha"]+".json")
        if failed.exists(): return
        candidate = self.prepare(release)
        old = self.current.copy()
        # No migrations or DB restores: rollback changes code only.
        self.event("Switching",sha=release["sha"])
        self.stop_app()
        backup = self.root/("backup-"+str(time.time_ns())+".db")
        try:
            checksum = snapshot(self.database, backup)
            atomic_json(self.root/"pending.json",{"old":old,"candidate":candidate,"backup":backup.name,"sha256":checksum})
            self.app = self.start(candidate)
            atomic_json(self.root/"active.json",candidate)
            self.current = candidate
            (self.root/"pending.json").unlink()
            self.event("Completed",sha=candidate["sha"],previousSha=old["sha"],backupSha256=checksum)
        except Exception:
            self.stop_app()
            self.app = self.start(old)
            atomic_json(self.root/"active.json",old)
            (self.root/"pending.json").unlink(missing_ok=True)
            self.event("RolledBack",sha=candidate["sha"],previousSha=old["sha"],databaseRestored=False)
            raise
    def serve(self):
        import campus_restart
        with exclusive_lock(self.root/"agent.lock"), self.host.managed_children() as spawn:
            self.spawn = spawn
            with socket.socket() as sock:
                sock.bind(("127.0.0.1",3212))
            if (self.root/"pending.json").exists():
                # A prior process died during switch; active pointer is last stable.
                pending = json.loads((self.root/"pending.json").read_text())
                self.current = pending["old"]
                atomic_json(self.root/"active.json",self.current)
                self.event("RecoveredInterruptedSwitch",sha=self.current["sha"])
                (self.root/"pending.json").unlink()
            tunnel_log=self.root/("tunnel-"+str(time.time_ns())+".log")
            tunnel=spawn([Path(self.c["cloudflared"]).resolve(strict=True),"tunnel","--no-autoupdate","--protocol","http2","--url","http://127.0.0.1:3212"],cwd=self.root,log=tunnel_log)
            self.origin=self.host.wait_for_origin(tunnel,tunnel_log)
            self.app=self.start(self.current)
            self.event("Online", sha=self.current["sha"])
            atomic_json(self.root/"origin.json",{"origin":self.origin,"sha":self.current["sha"]})
            next_poll=0
            failures=0
            while True:
                if tunnel.poll() is not None: raise RuntimeError("Tunnel ended; task should restart agent")
                if self.app.poll() is not None:
                    self.event("RestartingApp",sha=self.current["sha"])
                    self.app=self.start(self.current)
                if time.monotonic()>=next_poll:
                    failures=0 if self.host.health_ok(self.origin,self.current["sha"]) else failures+1
                    if failures>=3: raise RuntimeError("Tunnel/site unhealthy; restart with fresh origin")
                    try:
                        if campus_restart.poll(self):
                            failures=0
                            next_poll=time.monotonic()+60
                            continue
                    except Exception as error:
                        self.event("RestartCheckFailed",errorType=type(error).__name__)
                        if not self.app or self.app.poll() is not None: raise
                    if self.c.get("restartOnly", False):
                        next_poll=time.monotonic()+60
                        continue
                    release=None
                    try:
                        release=self.read_release()
                        if release: self.deploy(release)
                        atomic_json(self.root/"origin.json",{"origin":self.origin,"sha":self.current["sha"]})
                    except Exception as error:
                        if release:
                            atomic_json(self.root/("failed-"+release["sha"]+".json"),{"status":"Failed","sha":release["sha"]})
                        self.event("BlockedOrFailed",sha=release.get("sha") if release else None,errorType=type(error).__name__)
                        if not self.app or self.app.poll() is not None: raise
                    next_poll=time.monotonic()+max(60,int(self.c.get("pollSeconds",60)))
                time.sleep(1)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--config",type=Path,required=True);a=p.parse_args()
    if os.name!="nt":p.error("Windows only; run unit tests on other systems")
    spec=importlib.util.spec_from_file_location("trusted_host",Path(__file__).with_name("windows-host.py"))
    host=importlib.util.module_from_spec(spec);spec.loader.exec_module(host)
    Agent(json.loads(a.config.read_text(encoding="utf-8-sig")),host).serve()

if __name__=="__main__":main()
