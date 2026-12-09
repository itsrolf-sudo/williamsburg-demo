import os,time,json,base64,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
os.environ['XDG_CACHE_HOME']='/tmp/williamsburg-chrome-cache'
report={};errors=[]
def check(page,expr,seconds=80):
 page.wait_for_function(expr,timeout=seconds*1000,polling=180)
def listen(page):
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:2000]) if m.type=='error' else None)
def log(k,v):report[k]=v;print(k,v,flush=True)
with sync_playwright() as p:
 chrome=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'],timeout=65000)
 ctx=chrome.new_context(viewport={'width':720,'height':405});pg=ctx.new_page();listen(pg)
 pg.goto('http://127.0.0.1:3000/',wait_until='domcontentloaded',timeout=80000);check(pg,'window.streetDetailReady === true && streetView.details().frame>=2',160)
 details=lambda:pg.evaluate('streetView.details()')
 log('desktop_start',details())
 pg.keyboard.down('w');check(pg,'streetView.details().position[2]<19.84');pg.keyboard.up('w');log('walk',details()['position'])
 pg.mouse.move(337,163);pg.mouse.down();pg.mouse.move(391,174,steps=2);pg.mouse.up();check(pg,'Math.abs(streetView.details().yaw)>.05');log('drag_look',details()['yaw'])
 pg.keyboard.press('r');check(pg,'Math.abs(streetView.details().position[2]-20)<.001 && Math.abs(streetView.details().yaw)<.001')
 pg.keyboard.press('h');assert pg.locator('#stage').evaluate("e=>e.classList.contains('clean')");pg.keyboard.press('h')
 pg.locator('#guideButton').click(timeout=80000,force=True);assert pg.locator('#guide').evaluate('e=>e.open')
 pg.locator('#quality').select_option('balanced');check(pg,'streetView.details().quality===1')
 pg.locator('#viewpoint').select_option('bridge');check(pg,'streetView.details().position[2]<-130 && !document.querySelector("dialog").open');log('bridge_view',details()['position'])
 pg.locator('#guideButton').click(force=True);pg.locator('#viewpoint').select_option('mural');check(pg,'Math.abs(streetView.details().position[2]+.4)<.01')
 pg.keyboard.down('Shift');pg.keyboard.down('w');check(pg,'streetView.details().position[0]<-10.08 && streetView.details().position[2]<-5.1',65)
 reached=details()['frame'];check(pg,'streetView.details().frame>='+str(reached+4),45);pg.keyboard.up('w');pg.keyboard.up('Shift')
 position=details()['position'];assert position[2]>-6.27 and (position[0]+11.1)**2+(position[2]+6.2)**2>=.729**2,position;log('loading_yard_planter_collision',position)
 pg.keyboard.press('r');pg.locator('#fullButton').click(force=True);check(pg,'!!document.fullscreenElement');pg.locator('#fullButton').click(force=True);check(pg,'!document.fullscreenElement')
 pg.locator('#walkButton').click(force=True);check(pg,'!!document.pointerLockElement');pg.evaluate('document.exitPointerLock()');check(pg,'!document.pointerLockElement');log('keyboard_fullscreen_pointerlock','passed')
 dl=ctx.request.head('http://127.0.0.1:3000/Williamsburg.zip');assert dl.ok and int(dl.headers['content-length'])>1000000;log('download_bytes',int(dl.headers['content-length']))
 ctx.close()
 touch=chrome.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,device_scale_factor=1)
 pg=touch.new_page();listen(pg);pg.goto('http://127.0.0.1:3000/',wait_until='domcontentloaded');check(pg,'window.streetDetailReady===true',150)
 assert pg.locator('#joystick').is_visible();box=pg.locator('#joystick').bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
 cdp=touch.new_cdp_session(pg)
 def finger(kind,X,Y):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':X,'y':Y,'id':1}]})
 finger('touchStart',x,y);finger('touchMove',x,y-23);check(pg,'streetView.details().position[2]<19.85');finger('touchEnd',x,y)
 finger('touchStart',508,141);finger('touchMove',542,151);finger('touchEnd',542,151);check(pg,'Math.abs(streetView.details().yaw)>.035')
 log('touch_move_and_look',pg.evaluate('streetView.details().position'));touch.close()
 chrome.close()
log('browser_errors',errors);assert not errors,errors
Path('checks/verification.json').write_text(json.dumps(report,indent=2))
