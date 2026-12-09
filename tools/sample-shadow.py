import os,sys,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
os.environ['XDG_CACHE_HOME']='/tmp/williamsburg-chrome-cache'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'],timeout=60000)
 page=browser.new_page(viewport={'width':640,'height':360},device_scale_factor=1)
 page.on('console',lambda msg: print('console',msg.type,msg.text[:4000],flush=True) if msg.type in ['warning','error'] else None)
 page.on('pageerror',lambda e: print('ERROR',e,flush=True))
 page.on('requestfailed',lambda r:print('reqfail',r.url,r.failure,flush=True))
 page.add_init_script("const native=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=callback=>window.streetReady?0:native(callback)")
 page.goto('http://127.0.0.1:3000/survey.html?clean',wait_until='domcontentloaded',timeout=60000)
 try:page.wait_for_function('window.streetDetailReady === true',timeout=155000,polling=250)
 except Exception as e:print('load failed',page.locator('#loadStatus').text_content(),e,flush=True);page.screenshot(path='checks/failure.jpg',timeout=45000);raise
 print('initial',page.evaluate('streetView.details()'),flush=True)
 import numpy as np
 a=np.array(page.evaluate('sunSurvey()')).reshape(230,72)
 for z in range(-145,7,4):
  ix=round((z+190)/210*229)
  print(z,''.join('#' if v>128 else '.' for v in a[ix,::2]),flush=True)
 browser.close()
