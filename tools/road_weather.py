import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
rng=np.random.default_rng(341)
n=1024
def field(radius):
 a=gaussian_filter(rng.normal(size=(n,n)).astype('f'),radius,mode='wrap')
 return a/(np.std(a)+.00001)
patch=field(82)*.49+field(33)*.29+field(9)*.20+field(2.6)*.18
grain=np.asarray(Image.open('raw/asphalt_02_Diffuse.jpg').convert('L').resize((n,n)),dtype='f');grain=(grain-grain.mean())/grain.std()
wear=np.clip(.43+patch*.28+grain*.035,0,1)
rough=np.clip(.40+.18*field(14)+.14*field(2.0)+grain*.1,0,1)
out=np.stack([wear,rough,np.clip(.48+grain*.15+field(.55)*.10,0,1)],-1)
Image.fromarray(np.uint8(out*255)).save('assets/road-weather.webp',quality=93)
