from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
im=Image.open('checks/printing-house.png').convert('RGB')
im.save('assets/printing.webp',quality=95,method=5)
a=np.asarray(im).astype(float)/255
y=a@np.array([.27,.57,.16])
height=.29*gaussian_filter(y,1.1)+.22*(y-gaussian_filter(y,7))
dy,dx=np.gradient(height);n=np.stack([-dx*2.3,dy*2.3,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=-1)[...,None]
Image.fromarray(np.uint8((n*.5+.5)*255)).save('assets/printing-n.webp',quality=88)
