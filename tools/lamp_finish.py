"""Unwrapped printed and enamel finish for the street lamp pedestal."""
from PIL import Image, ImageDraw, ImageFont
import numpy as np, random, math
from scipy.ndimage import gaussian_filter
W,H=1536,2560
rng=random.Random(67); nr=np.random.default_rng(86)
Y=lambda h:round(H*(1-h/3.3))
img=Image.new('RGB',(W,H),(48,49,48));d=ImageDraw.Draw(img)
response=Image.new('RGB',(W,H),(255,85,143));rm=ImageDraw.Draw(response)
red='#a43d32';ink='#242622';paper='#d6d0bd'
def font(size,bold=False):
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if bold else '')+'.ttf',size)
def label(cx,bottom,width,height,style):
 tile=Image.new('RGB',(256,512),paper);q=ImageDraw.Draw(tile)
 q.rectangle((5,5,250,506),outline='#827e72',width=3)
 if style=='stack':
  q.ellipse((44,22,212,190),fill=red,outline=ink,width=5)
  q.polygon([(78,84),(72,45),(102,62),(127,37),(145,64),(177,44),(165,87)],fill=paper,outline=ink,width=4)
  q.ellipse((78,76,177,149),fill=paper,outline=ink,width=4);q.rounded_rectangle((98,115,157,161),9,fill=paper)
  for a in [102,149]:q.ellipse((a-11,96,a+11,120),fill=ink)
  q.polygon([(124,117),(117,130),(132,130)],fill=ink)
  for a in range(104,156,12):q.line((a,145,a+2,158),fill=ink,width=3)
  q.line((4,207,252,207),fill=ink,width=3);q.line((4,313,252,313),fill=ink,width=3)
  q.text((127,252),'KENT',font=font(72,True),fill=ink,anchor='mm',stroke_width=1)
  q.line([(20,275),(220,230),(205,243),(236,235)],fill=ink,width=7)
  for x in [53,86,147,193]:q.polygon([(x,271),(x+6,263),(x+4,291+rng.randrange(10))],fill=ink)
  q.ellipse((75,355,203,450),fill=red);q.ellipse((43,366,119,434),fill=red)
  q.polygon([(44,387),(44,350),(72,372),(103,349),(118,389)],fill=red)
  q.arc((116,375,235,464),12,156,fill=red,width=12)
  for x in (64,88):q.arc((x,388,x+13,400),0,160,fill=paper,width=3)
  q.text((128,481),'KENT AVENUE PRESS',font=font(16,True),anchor='mm',fill=ink)
 elif style=='card':
  q.text((126,94),'40',font=font(120,True),anchor='mm',fill=red,stroke_width=2,stroke_fill=ink)
  q.text((127,223),'♠♠',font=font(88),anchor='mm',fill=ink)
  for a in range(5):
   t=a*math.tau/5;cx1=128+42*math.sin(t);cy=365+42*math.cos(t);q.ellipse((cx1-29,cy-31,cx1+29,cy+31),outline=red,width=7)
  q.ellipse((116,353,140,377),fill=red)
 else:
  q.text((128,58),'NYC • DOT',anchor='mm',font=font(35,True),fill=ink)
  for y in range(108,389,6):q.rectangle((30,y,226,y+rng.choice([1,2,3,4])),fill=ink)
  q.text((128,431),'BK / 0147',anchor='mm',font=font(28,True),fill=ink)
 for _ in range(570):
  x=rng.randrange(256);y=rng.randrange(512);r=rng.choice([1,1,2,3]) if 12<x<244 else rng.randrange(2,10)
  q.ellipse((x,y,x+r,y+2*r),fill=rng.choice(['#aaa18b','#736a56','#aba596','#bab39e']))
 tile=tile.resize((width,height),Image.Resampling.LANCZOS);left=cx-width//2;top=Y(bottom)-height
 img.paste(tile,(left,top));rm.rectangle((left,top,left+width-1,top+height-1),fill=(255,179,7))
# Cast access-panel seams and polished rims surrounding the removable body panels.
for a in range(6):
 x=16+256*a
 d.rounded_rectangle((x,Y(1.21),x+228,Y(.575)),radius=13,outline='#171815',width=5)
 d.line((x+5,Y(.59),x+222,Y(.59)),fill='#555550',width=2)
for band in [.041,.157,.318,.373,.483,1.34,1.39,1.59,1.64,2.37]:
 for i in range(190):
  x=rng.randrange(W);y=Y(band)+rng.randrange(-3,4);length=rng.randrange(1,19);col=rng.choice(['#645b48','#887961','#534b3f','#555651'])
  d.line((x,y,x+length,y-1),fill=col,width=rng.choice([1,1,2]));rm.line((x,y,x+length,y-1),fill=(255,139,204),width=2)
for _ in range(2600):
 x=rng.randrange(W);y=rng.randrange(H);d.line((x,y,x+rng.randrange(-3,4),y+rng.randrange(1,12)),fill=rng.choice(['#555650','#3d3d36','#2c2d2a']))
for args in [(1310,1.72,265,384,'stack'),(976,1.74,99,329,'code'),(1330,.68,146,315,'card'),(1092,.67,63,298,'code'),(478,.73,114,246,'code'),(450,1.8,195,315,'card')]:label(*args)
a=np.asarray(img).astype(np.float32);noise=nr.normal(0,2.6,(H,W));coarse=gaussian_filter(nr.normal(0,1,(H,W)),8)*100
a+= (noise+coarse)[:,:,None];Image.fromarray(np.uint8(np.clip(a,0,255))).save('assets/lamp-finish.webp',quality=92,method=5)
response.save('assets/lamp-arm.webp',lossless=True,method=5)
