from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import subprocess,base64,json,io,os
os.environ['XDG_CACHE_HOME']='/tmp/williamsburg-chrome-cache'
launcher=subprocess.Popen(['python','-u','release/Start.py','--no-open'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
url=launcher.stdout.readline().strip();print('Local launcher responded',bool(url),flush=True)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'])
  ctx=browser.new_context(viewport={'width':800,'height':450});page=ctx.new_page();errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:errors.append(m.text[:1500]) if m.type=='error' else None)
  page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http:','https:')) else None)
  page.goto(url,wait_until='domcontentloaded',timeout=95000)
  ctx.set_offline(True)
  page.wait_for_function('window.streetDetailReady===true',polling=200,timeout=150000)
  page.keyboard.down('w');page.wait_for_function('streetView.details().position[2]<19.9',polling=200,timeout=65000);page.keyboard.up('w');page.keyboard.press('r')
  data=page.evaluate('streetView.capture()');im=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB');im.save('checks/offline-view.jpg',quality=94)
  assert im.getextrema()[0][1]-im.getextrema()[0][0]>120
  report={'network_requests_after_document':len(requests)-1,'external_hosts':any(s!=url for s in requests),'browser_errors':errors,'camera':page.evaluate('streetView.details().position')}
  print(report,flush=True);assert requests==[url] and not errors,report
  Path('checks/offline-verification.json').write_text(json.dumps(report,indent=2));ctx.close();browser.close()
finally:
 launcher.terminate();launcher.wait(timeout=5)
