from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
im=Image.open('checks/shops-plate.png').convert('RGB')
im.save('assets/shopfronts.webp',quality=96,method=5)
a=np.asarray(im).astype(float)/255
lum=a@np.array([.299,.587,.114])
lit=np.clip((lum-.14)*1.85,0,1)*np.clip((a[:,:,0]-a[:,:,2])/.18+.18,0,1)
Image.fromarray(np.uint8(a*lit[:,:,None]*255)).save('assets/shop-glow.webp',quality=91)
rng=np.random.default_rng(811)
im=Image.new('RGBA',(1024,512));d=ImageDraw.Draw(im)
bold='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
narrow='/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'
for top,txt,n,f in [(60,'METROPOLITAN',90,narrow),(204,'PRINTING CO.',111,bold),(383,'BOOK  &  JOB  PRINTERS',54,narrow)]:
 d.text((512,top),txt,(211,190,146,200),anchor='mt',font=ImageFont.truetype(f,n))
d.rectangle((64,169,960,177),fill=(172,150,105,161));d.rectangle((92,350,932,355),fill=(197,177,137,184))
a=np.array(im);n=rng.normal(size=(512,1024));f=np.clip(.69+gaussian_filter(n,7)*6+.2*n,0,1)
for i in range(0,512,26): f[i:i+2]*=.29
a[:,:,3]=a[:,:,3]*f;Image.fromarray(a).save('assets/printers-mark.webp',quality=91,method=5)
