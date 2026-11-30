"""Run the local production app behind a temporary HTTPS tunnel."""
import os,re,signal,subprocess,time,threading
from urllib.request import urlopen
from pathlib import Path
root=Path(__file__).resolve().parent
state=root/'state'
children=[]
stopping=threading.Event()
def stop(signum=None,frame=None):
 stopping.set()
 for child in children:
  if child.poll() is None:child.terminate()
signal.signal(signal.SIGTERM,stop)
signal.signal(signal.SIGINT,stop)
def main():
 endpoint=state/'公開網址.txt'
 endpoint.unlink(missing_ok=True)
 with (state/'tunnel.log').open('a') as log:
  tunnel=subprocess.Popen(['/opt/homebrew/bin/cloudflared','tunnel','--no-autoupdate','--protocol','http2','--url','http://127.0.0.1:3000'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
  children.append(tunnel)
  found=threading.Event()
  addresses=[]
  def read():
   for line in tunnel.stdout:
    try:log.write(line);log.flush()
    except ValueError:break
    match=re.search(r'https://[a-z0-9-]+\.trycloudflare\.com',line)
    if match and not addresses:
     addresses.append(match.group());found.set()
  threading.Thread(target=read,daemon=True).start()
  for attempt in range(120):
   if stopping.is_set() or tunnel.poll() is not None:raise RuntimeError('連線程序中斷')
   if found.wait(1):break
  if not addresses:raise RuntimeError('無法取得臨時網址')
  origin=addresses[0]
  env={**os.environ,'NODE_ENV':'production','APP_ENV':'private','DEMO_AUTH':'false','APP_ORIGIN':origin,'DATABASE_URL':'file:'+str(state/'campus.db')}
  app=subprocess.Popen(['/usr/local/bin/node',str(root/'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port','3000'],cwd=root,env=env)
  children.append(app)
  endpoint.write_text(origin+'\n此為免費臨時網址；重新啟動後可能改變。\n');endpoint.chmod(0o600)
  print('朋友連線網址：'+origin,flush=True)
  next_check=time.monotonic()+60
  failed_checks=0
  while not stopping.wait(1):
   if app.poll() is not None or tunnel.poll() is not None:raise RuntimeError('服務中斷，將由Mac重新啟動')
   if time.monotonic()>=next_check:
    try:
     with urlopen(origin+'/api/health',timeout=10) as response:
      healthy=response.status==200 and b'"ok"' in response.read(1024)
    except Exception:healthy=False
    failed_checks=0 if healthy else failed_checks+1
    next_check=time.monotonic()+60
    if failed_checks>=3:raise RuntimeError('對外連線連續失敗，重新建立通道')
try:main()
except Exception:
 print('服務暫時中斷，Mac將重試；請檢查本機紀錄。',flush=True)
finally:
 stop()
 for child in children:
  try:child.wait(timeout=8)
  except subprocess.TimeoutExpired:child.kill()
 (state/'公開網址.txt').unlink(missing_ok=True)
