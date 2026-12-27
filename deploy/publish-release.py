"""Publish only exact-source LOW releases after real local gates."""
import argparse, importlib.util, json, subprocess, tempfile, time
from pathlib import Path
import os, shutil, re

def trusted_node(path):
 expected=shutil.which("node")
 if not expected or not Path(path).is_absolute() or not Path(path).samefile(expected):
  raise ValueError("Expected the installed Node executable")
 return Path(expected).resolve(strict=True)

def sign_release(node, payload, key, feed):
 signer=Path(__file__).resolve().with_name("release-envelope.mjs")
 target=feed/"deploy"/"release-channel.json"
 if target.parent.is_symlink() or target.is_symlink() or not key.is_file():
  raise ValueError("Unsafe signing target")
 env={k:v for k,v in os.environ.items() if k.upper() in {"SYSTEMROOT","WINDIR","TEMP","TMP","PATH"}}
 subprocess.run([node,signer,"sign",payload,key,target],check=True,timeout=20,env=env)

spec=importlib.util.spec_from_file_location("policy",Path(__file__).with_name("windows-update.py"))
pcy=importlib.util.module_from_spec(spec);spec.loader.exec_module(pcy)
def main():
 p=argparse.ArgumentParser()
 for k in ("candidate","previous-sha","review","key","feed-checkout","node","npm-cli"):p.add_argument("--"+k,required=True)
 a=p.parse_args();repo=Path(a.candidate).resolve();feed=Path(a.feed_checkout).resolve()
 node=trusted_node(a.node)
 if not re.fullmatch("[0-9a-f]{40}",a.previous_sha):raise ValueError("Invalid SHA")
 if Path(a.key).resolve(strict=True).is_relative_to(feed):raise ValueError("Signing key must be outside the feed")
 def git(*args,cwd=repo):return subprocess.check_output(["git",*args],cwd=cwd,text=True).strip()
 sha=git("rev-parse","HEAD")
 if git("status","--porcelain"):raise ValueError("Dirty source")
 if git("merge-base",a.previous_sha,sha)!=a.previous_sha:raise ValueError("Non-ancestor previous version")
 pcy.validate_paths(git("diff","--name-only",a.previous_sha,sha).splitlines())
 review=json.loads(Path(a.review).read_text())
 if any(review.get(k)!=v for k,v in dict(sha=sha,baseSha=a.previous_sha,risk="LOW",status="PASS").items()) or not review.get("evidence"):raise ValueError("Exact-source review required")
 if git("remote","get-url","--push","--all","origin",cwd=feed)!=pcy.REPOSITORY or git("remote","get-url","origin",cwd=feed)!=pcy.REPOSITORY or git("branch","--show-current",cwd=feed)!="codex/deployment-channel" or git("status","--porcelain",cwd=feed):raise ValueError("Wrong or dirty channel checkout")
 subprocess.run(["git","pull","--ff-only"],cwd=feed,check=True)
 log=repo/".apcc-state/release-gates.log";log.parent.mkdir(exist_ok=True);checks={}
 with tempfile.TemporaryDirectory(prefix="campus-gates-") as t:
  db=repo/"prisma/p1-test.db";env=pcy.isolated_env(db,"https://release.invalid",sha)
  pcy.run([a.node,a.npm_cli,"ci"],repo,log,env)
  pcy.run([a.node,repo/"node_modules/next/dist/bin/next","typegen"],repo,log,env)
  for gate,script in (("typecheck","typecheck"),("lint","lint"),("unit","test"),("e2e","test:e2e"),("build","build")):
   use=pcy.isolated_env(db,"https://release.invalid",sha,True) if gate=="build" else env
   pcy.run([a.node,a.npm_cli,"run",script],repo,log,use)
   checks[gate]=dict(status="PASS",sha=sha,baseSha=a.previous_sha)
 checks["review"]=dict(status="PASS",sha=sha,baseSha=a.previous_sha)
 if git("rev-parse","HEAD")!=sha or git("status","--porcelain"):raise ValueError("Source changed during checks")
 subprocess.run(["git","fetch","origin"],cwd=repo,check=True)
 if not git("branch","-r","--contains",sha):raise ValueError("Push source first")
 payload=dict(repository=pcy.REPOSITORY,sha=sha,baseSha=a.previous_sha,previousSha=a.previous_sha,risk="LOW",createdAt=time.time(),checks=checks,reviewEvidence=review["evidence"])
 pcy.validate_release(payload,a.previous_sha);path=repo/".apcc-state/release-payload.json";pcy.atomic_json(path,payload)
 sign_release(node,path,Path(a.key).resolve(strict=True),feed)
 for cmd in (["git","add","--","deploy/release-channel.json"],["git","commit","-m","Release tested source "+sha],["git","push","origin","HEAD:codex/deployment-channel"]):subprocess.run(cmd,cwd=feed,check=True)
 print("Signed release published: "+sha)
if __name__=="__main__":main()
