from pathlib import Path
import numpy as np, random,subprocess,json
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageOps,ImageEnhance
from scipy.ndimage import gaussian_filter,sobel
rng=np.random.default_rng(1007)
path=Path('assets')
def save(im,n,q=93): im.save(path/(n+'.webp'),quality=q,method=4)
def normal(im,n,strength=1.2):
 a=np.asarray(im.convert('L'),dtype=np.float32)/255;detail=gaussian_filter(a,.65)-gaussian_filter(a,8);dx=-sobel(detail,axis=1)*strength;dy=sobel(detail,axis=0)*strength;len2=np.sqrt(dx*dx+dy*dy+1);b=np.stack([dx/len2,dy/len2,1/len2],axis=-1)
 save(Image.fromarray(np.uint8(np.clip(b*.5+.5,0,1)*255)),n,94)
def tiled(src,size,tile):
 src=src.resize(tile);out=Image.new(src.mode,size)
 for iy in range(0,size[1],tile[1]):
  for ix in range(0,size[0],tile[0]):out.paste(src,(ix,iy))
 return out
def fftnoise(w,h,scale):
 arr=rng.normal(0,1,(max(3,int(h/scale)),max(3,int(w/scale))))
 a=Image.fromarray(np.uint8(np.clip(127+arr*42,0,255))).resize((w,h),Image.Resampling.BICUBIC)
 return np.asarray(a).astype('f')/255
for n in ['tenements','warehouses','houses']:
 im=Image.open('raw/'+n+'.png').convert('RGB');save(im,n,97);normal(im,n+'-n',.42)
# One continuous wall texture, from loading door to the coping, with pigment worn through to red brick.
brick=Image.open('raw/brick_wall_001_Diffuse.jpg').convert('RGB')
im=tiled(brick,(1536,2560),(718,718));art=Image.open('raw/mural.png').convert('RGB').resize((1536,1716),Image.Resampling.LANCZOS)
width,height=art.size;Y,X=np.mgrid[:height,:width];edge=np.minimum(np.minimum(X,width-X),np.minimum(Y,height-Y));fade=fftnoise(width,height,19)*7+fftnoise(width,height,85)*11+fftnoise(width,height,3)*3
mask=Image.fromarray(np.uint8(np.clip((edge-fade+6)/5,0,1)*255));im.paste(art,(0,240),mask)
shop=Image.open('raw/warehouses.png').crop((0,716,788,1024)).resize((1536,606),Image.Resampling.LANCZOS);im.paste(shop,(0,1954))
save(im,'mural-wall',96);normal(im.resize((1152,1920)), 'mural-wall-n',.50)
for alias,src in [('asphalt','asphalt_04'),('cracked','asphalt_02'),('concrete','concrete_floor_01'),('brick','brick_wall_001'),('ground','worn_concrete_floor'),('steel','rusty_metal_02')]:
 im=Image.open('raw/'+src+'_Diffuse.jpg').convert('RGB');a=np.array(im,dtype='f')
 if alias=='asphalt':
  m=a.mean(axis=(0,1));a=a/m*np.array([54,55,57]);a=(a-52)*1.23+52
 if alias=='cracked':
  a=a/a.mean(axis=(0,1))*np.array([58,58,58])
 if alias=='concrete':
  a=a*.93+[14,13,12]
 if alias=='steel':
  y=a.mean(2);rust=np.clip((a[:,:,0]-a[:,:,2]-25)/95,0,1)
  a=np.stack([40+y*.11+rust*25,44+y*.13-rust*4,44+y*.14-rust*16],axis=-1)
 save(Image.fromarray(a.clip(0,255).astype('B')),alias,92)
 for raw,suf,sz in [('nor_gl','-n',1536),('arm','-arm',1024),('Displacement','-d',768)]:
  p=Path('raw/'+src+'_'+raw+'.jpg')
  if p.exists():
   m=Image.open(p).convert('RGB');m.thumbnail((sz,sz));save(m,alias+suf,90)
# A single transparent sheet for street signs and handbills. Each tile has a safe border for mipmaps.
N=512;atlas=Image.new('RGBA',(2048,2048),(0,0,0,0));ids={}
fn='/usr/share/fonts/truetype/dejavu/'
def font(s,face):return ImageFont.truetype(fn+{'sans':'DejaVuSansCondensed-Bold.ttf','serif':'DejaVuSerif-Bold.ttf','small':'DejaVuSansCondensed.ttf','italic':'DejaVuSerifCondensed-Italic.ttf'}[face],s)
def tile(n,bg,lines,edge=None):
 i=len(ids);im=Image.new('RGBA',(N,N),(0,0,0,0));d=ImageDraw.Draw(im);d.rounded_rectangle((7,7,N-8,N-8),radius=7,fill=bg);d.rounded_rectangle((17,17,N-18,N-18),radius=4,outline=edge if edge else bg,width=5)
 for txt,y,s,face,c in lines:
  f=font(s,face)
  while d.textlength(txt,font=f)>466:s-=1;f=font(s,face)
  d.text((N/2,y),txt,font=f,anchor='mm',fill=c,stroke_width=0)
 pix=np.array(im);grain=rng.normal(0,6,(N,N,1));pix[:,:,:3]=(pix[:,:,:3].astype('f')+grain).clip(0,255).astype('B')
 if i>=8:
  u=rng.uniform(0,1,(N,N));wear=(fftnoise(N,N,18)+.19*u>.84)&(pix[:,:,3]>0);pix[wear,3]=65
 im=Image.fromarray(pix);x=i%4;y=i//4;atlas.paste(im,(N*x,N*y));ids[n]=[x/4,1-(y+1)/4,(x+1)/4,1-y/4]
iv='#ece7d6'
tile('kent','#244e41',[('Kent Av',243,132,'sans',iv)],iv)
tile('south','#315947',[('S 4 St',243,150,'sans',iv)],iv)
tile('parking','#e8e5d7',[('NO',102,100,'sans','#991f22'),('PARKING',198,95,'sans','#991f22'),('MON – FRI',306,47,'sans','#991f22'),('8 AM – 6 PM',365,47,'sans','#991f22'),('→',437,67,'sans','#991f22')],'#9c2e2b')
tile('gate','#d09228',[('ACTIVE',93,60,'sans','#24201e'),('DRIVEWAY',171,67,'sans','#24201e'),('NO',278,94,'sans','#221c18'),('PARKING',387,85,'sans','#221c18')],'#322518')
tile('oneway','#dfdcd2',[('ONE WAY',218,91,'sans','#171c1c'),('⟶',329,146,'sans','#171c1c')],'#293130')
tile('cafe','#443329',[('MORROW',198,79,'serif','#d5b77f'),('COFFEE',317,69,'serif','#d5b77f')],'#96815b')
tile('iron','#28312d',[('M · I · W',170,83,'serif','#d9b771'),('IRON WORKS',302,56,'serif','#d9b771')],'#a88048')
tile('dock','#234443',[('EAST RIVER',181,74,'sans',iv),('WATERFRONT',296,47,'sans',iv),('↑',395,78,'sans',iv)],'#bac7b1')
tile('post1','#c7b48b',[('NIGHT',94,110,'serif','#2a302c'),('SHIFT',199,135,'serif','#2a302c'),('— LIVE JAZZ —',302,48,'sans','#56352a'),('SATURDAY  8 PM',395,45,'sans','#463a2d')])
tile('post2','#a45e45',[('SMALL',101,87,'sans','#292b2a'),('PRESS',211,105,'sans','#292b2a'),('FAIR',325,116,'sans','#292b2a'),('BROOKLYN  /  OCT 19',438,38,'sans','#292b2a')])
tile('post3','#c4c1ae',[('RIVER',123,112,'serif','#323d41'),('STUDIOS',240,81,'serif','#323d41'),('OPEN HOUSE',355,56,'sans','#3c4a4b'),('12—6    SUNDAY',428,40,'small','#3c4a4b')])
tile('post4','#7b9097',[('PERMANENT',95,63,'sans','#e2d6af'),('WAVES',213,112,'italic','#dbd1af'),('RADIO',331,78,'serif','#313c43'),('91.7   FM',432,51,'sans','#ddd2ae')])
tile('electric','#9f9c84',[('DANGER',135,86,'sans','#933d2f'),('HIGH VOLTAGE',278,62,'sans','#292b2b'),('KEEP OUT',391,61,'sans','#393b35')])
tile('license','#394c46',[('152',241,173,'serif','#dbcaa7')],'#ac9a76')
tile('service','#5f6965',[('FREIGHT',170,91,'sans','#e6dcc2'),('ENTRANCE',319,75,'sans','#e6dcc2')],'#d2c7a7')
tile('power','#c6bd9e',[('NYC',196,118,'serif','#343b38'),('ELECTRIC',324,65,'sans','#393e3c')])
save(atlas,'signs',91);Path('src/signs.json').write_text(json.dumps(ids))
# A worn thermoplastic paint mask, including bare aggregate in the lettering.
sz=512;y,x=np.mgrid[:sz,:sz];f=fftnoise(sz,sz,23);p=fftnoise(sz,sz,2);alpha=np.clip((p*.41+f*.59-.32)*3.8,0,.87);edge=np.minimum(np.minimum(x,sz-1-x),np.minimum(y,sz-1-y));alpha*=np.clip((edge-f*9+2)/2,0,1)
a=np.empty((sz,sz,4),dtype='B');a[:,:,:3]=(165+f[:,:,None]*38).astype('B');a[:,:,3]=(alpha*255).astype('B');save(Image.fromarray(a),'paint',86)
im=Image.new('RGBA',(768,768),(0,0,0,0));d=ImageDraw.Draw(im);c=(207,207,188,226)
for cx in [172,569]:d.ellipse((cx-104,446-104,cx+104,446+104),outline=c,width=16)
for line in [[(172,446),(279,294),(359,446),(172,446)],[(359,446),(501,300),(282,300)],[(277,299),(246,248)],[(211,246),(289,246)],[(570,447),(474,222),(537,220)],[(358,447),(391,463)]]:d.line(line,fill=c,width=18,joint='curve')
d.polygon([(320,122),(385,45),(447,122),(400,107),(400,166),(367,166),(367,107)],fill=c)
a=np.array(im);a[:,:,3]=(a[:,:,3]*np.asarray(Image.fromarray(np.uint8(alpha*255)).resize((768,768)))/255 if False else a[:,:,3].astype('f')*np.asarray(Image.fromarray(np.uint8(alpha*255)).resize((768,768)))/255).astype('B');save(Image.fromarray(a),'bike',92)
