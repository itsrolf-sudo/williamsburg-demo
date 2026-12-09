import os,base64
from playwright.sync_api import sync_playwright
from sky import writehdr
import numpy as np
os.environ['XDG_CACHE_HOME']='/tmp/williamsburg-chrome-cache'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'])
 page=b.new_page(viewport={'width':640,'height':360});page.add_init_script('const n=requestAnimationFrame;window.requestAnimationFrame=cb=>window.streetReady?0:n(cb)')
 page.goto('http://127.0.0.1:3000/bake.html',wait_until='domcontentloaded');page.wait_for_function('window.streetDetailReady===true',polling=300,timeout=160000)
 raw=base64.b64decode(page.evaluate('bake()'));a=np.frombuffer(raw,np.uint8).reshape(384,768,4)[::-1];rgb=np.ldexp(a[:,:,:3].astype('f'),a[:,:,3:].astype('i')-136)
 writehdr('assets/street-light.hdr',rgb);print('Street probe',np.percentile(rgb,[10,50,90,99]));b.close()
