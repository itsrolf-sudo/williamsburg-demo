"""Diffuse and metal/roughness atlas for the expanded-metal park litter basket."""
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
rng=np.random.default_rng(193)
S=512
maps=[Image.new('RGB',(4*S,2*S)) for i in range(2)]
def font(n,b=False):
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
for i,base in enumerate([(45,59,45),(42,56,44),(47,58,42),(34,33,32),(150,115,76),(190,181,158),(140,64,45),(210,199,169)]):
 tile=Image.new('RGB',(S,S),base);d=ImageDraw.Draw(tile)
 ivory='#dbd7c3';warm='#aaab91'
 if i==1:
  d.ellipse((104,31,408,337),outline=ivory,width=9)
  leaf=[(249,287),(246,247),(163,253),(177,230),(127,192),(155,185),(145,145),(180,156),(186,132),(219,163),(205,92),(231,108),(254,58),(276,108),(298,93),(285,162),(319,132),(326,155),(363,145),(353,186),(382,193),(332,228),(347,251),(266,245),(266,288)]
  d.polygon(leaf,fill=ivory);d.text((256,383),'NYC Parks',font=font(68,True),anchor='mm',fill=ivory)
  d.text((256,463),'NEW YORK CITY',font=font(25),anchor='mm',fill=warm)
 if i==2:
  d.text((256,234),'NYC',font=font(173,True),anchor='mm',fill=ivory)
  d.text((256,386),'P A R K S',font=font(55,True),anchor='mm',fill=warm)
 if i==4:
  for y in range(2,511,9): d.line((0,y,511,y),fill='#95714c')
  d.text((220,255),'HANDLE WITH CARE',font=font(32,True),anchor='mm',fill='#644a30')
 if i==5:
  d.text((245,50),'THE BOROUGH',anchor='mm',font=font(48,True),fill='#494741')
  for y in range(95,490,12):
   for a in [20,187,349]: d.line((a,y,a+int(rng.uniform(60,145)),y),fill='#716e63',width=3)
 if i==6:
  for k in range(-3,7):d.polygon([(k*140,0),(k*140+50,0),(k*140-155,512),(k*140-205,512)],fill='#beb3a0')
 if i==7:
  d.rectangle((0,118,511,385),fill='#956c47');d.text((251,267),'COFFEE',font=font(67,True),anchor='mm',fill='#efe1bc')
 n=rng.normal(size=(S,S));coarse=gaussian_filter(n,6)*23;chip=gaussian_filter(n,1.4)*4+.35*coarse>2.3
 a=np.array(tile).astype(float);rough=np.full(n.shape,[.46,.49,.38,.28,.87,.84,.32,.74][i]);metal=np.full(n.shape,[.39,.21,.46,.025,0,0,.70,.02][i])
 if i<3:
  a[chip]=np.array([95,79,59]);rough[chip]=.7;metal[chip]=.48
 a+=(n*2.5+coarse*3)[:,:,None];rough+=n*.024
 for dst,data in zip(maps,[a,np.stack([np.ones_like(n),rough,metal],-1)*255]):
  dst.paste(Image.fromarray(np.uint8(np.clip(data,0,255))),((i%4)*S,(1-i//4)*S))
maps[0].save('assets/bin.webp',quality=94);maps[1].save('assets/bin-arm.webp',quality=85)
