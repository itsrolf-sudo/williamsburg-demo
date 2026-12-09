from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import io,base64,json,os,sys,time
os.environ['XDG_CACHE_HOME']='/tmp/williamsburg-chrome-cache'
with sync_playwright() as b:
 browser=b.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'])
 page=browser.new_page(viewport={'width':1280,'height':720})
 page.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
 page.on('console',lambda m:print(m.type,m.text[:1500],flush=True) if m.type in ['warning','error'] else None)
 page.add_init_script("""const native=window.requestAnimationFrame.bind(window);let fn;window.requestAnimationFrame=cb=>window.streetReady?(fn=cb,0):native(cb);window.tick=()=>{let cb=fn;fn=null;cb?.(performance.now());};""")
 page.goto('http://127.0.0.1:3000/?clean&quality=high',wait_until='domcontentloaded',timeout=90000);page.wait_for_function('!!window.streetDetailReady',timeout=165000,polling=250)
 for name in sys.argv[1:] or ['mural','bridge']:
  now=time.monotonic();page.evaluate('(n)=>{streetView.view(n);tick();}',name)
  pic=page.evaluate('streetView.capture()').split(',')[1]
  Image.open(io.BytesIO(base64.b64decode(pic))).convert('RGB').save('checks/view-'+name+'.jpg',quality=93)
  print(name,round(time.monotonic()-now,2),flush=True)
 browser.close()
