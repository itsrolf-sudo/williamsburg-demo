"""Cast enamel, dull aluminium paint and oxidised hardware in a shared 2K atlas."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
rng=np.random.default_rng(4217)
size=1024
atlas=[Image.new('RGB',(size*2,size*2)) for _ in range(3)]
y,x=np.mgrid[0:size,0:size]/size
v=1-y
def noise(spread):
 a=gaussian_filter(rng.standard_normal((size,size)),spread,mode='wrap')
 return a/a.std()
for cell in range(4):
 silver=cell==1; hardware=cell==3
 fine=noise(.6); grain=noise(1.35); mottling=noise(11); broad=noise(47)
 bands=[[.075,.115,.183,.222,.943],[.03,.19,.255,.322,.416,.475,.82,.92],[.24,.33,.45,.52,.68,.77,.88],[.1,.89]][cell]
 edge=np.maximum.reduce([np.exp(-((v-b)/.012)**2) for b in bands])
 ribs=np.maximum(np.cos(x*2*np.pi*(18 if silver else 16)),0)**6
 abrasion=.48*mottling+.28*noise(3)+.21*broad+.21*grain+edge*.92+ribs*.24
 chip=abrasion>(1.36 if not hardware else .80)
 core=abrasion>1.62
 rust=core & (mottling+.35*broad>1.35)
 base=np.array(([174,171,161] if silver else [81,69,54] if hardware else [48,49,48]),float)
 shade=fine*3+grain*3+mottling*3+broad*4
 color=base+shade[...,None]
 under=[104,71,48] if silver or hardware else [129,62,45]
 color[chip]=np.array(under)+shade[chip,None]*1.6
 color[core]=np.array([115,105,87])+shade[core,None]*1.3
 color[rust]=np.array([89,62,44])+shade[rust,None]*1.7
 # Powdery pitting breaks up the specular response of exposed iron.
 rough=np.clip((.52 if hardware else .43 if silver else .38)+.025*grain+.035*broad+.22*chip+.1*rust,.25,.94)
 metal=np.where(chip,.60,.75 if hardware else .48 if silver else .22);metal[rust]=.13
 height=.015*fine+.035*grain+.038*mottling-.16*chip-.065*core
 dy,dx=np.gradient(gaussian_filter(height,.55))
 n=np.stack([-dx*3.4,dy*3.4,np.ones_like(dx)],axis=-1);n/=np.linalg.norm(n,axis=-1)[...,None]
 maps=[color,np.stack([np.ones_like(rough),rough,metal],axis=-1)*255,(n*.5+.5)*255]
 for out,arr in zip(atlas,maps):
  out.paste(Image.fromarray(np.uint8(np.clip(arr,0,255))),((cell%2)*size,(1-cell//2)*size))
for im,name,q in zip(atlas,['hydrant','hydrant-arm','hydrant-n'],[91,84,88]):
 im.save('assets/'+name+'.webp',quality=q,method=5)
