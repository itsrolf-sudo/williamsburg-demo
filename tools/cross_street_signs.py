from PIL import Image,ImageDraw,ImageFont
import numpy as np
W,H=1024,768
rng=np.random.default_rng(839)
im=Image.new('RGB',(W,H),(43,54,46));d=ImageDraw.Draw(im)
def face(name,size):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/'+name+'.ttf',size)
for row,text in enumerate(['Wythe Av','S 4 St','Berry St','ONE WAY']):
 y=row*128
 d.rectangle((0,y,1023,y+127),fill='#254d42' if row!=3 else '#d9d6c7')
 d.rounded_rectangle((6,y+5,1016,y+121),radius=9,outline='#e0dfcd' if row!=3 else '#20241e',width=3)
 d.text((65,y+60),text,anchor='lm',font=face('DejaVuSansCondensed-Bold',92),fill='#f0efdc' if row!=3 else '#222722')
 if row==3:d.polygon([(655,y+49),(870,y+49),(870,y+24),(960,y+64),(870,y+103),(870,y+78),(655,y+78)],fill='#222722')
 for x in [23,999]:d.ellipse((x-5,y+58,x+4,y+68),fill='#a29e83')
d.rectangle((0,512,511,767),fill='#282e26')
for s,y,sz in [('SOUTH FOURTH',548,39),('ESPRESSO  BAR',613,42),('Coffee   •   Pastries',695,31)]:
 d.text((257,y),s,anchor='mm',font=face('DejaVuSerif',sz),fill='#dcd8b6')
d.rectangle((512,512,1023,767),fill='#71583c')
for y in range(512,768,6):d.line((512,y,1023,y),fill='#806448')
d.text((766,645),'PAPER STOCK',font=face('DejaVuSansCondensed-Bold',48),fill='#39352a',anchor='mm')
a=np.array(im).astype(float);a+=rng.normal(0,3,(H,W,1));Image.fromarray(a.clip(0,255).astype('B')).save('assets/corner-lettering.webp',quality=94)
