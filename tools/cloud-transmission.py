"""Project sky luminance at the cloud base into a reusable solar transmission map."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates

size=768
span=2304.
height=256.
sun=np.array([.15,.21,-1.])
sky=np.asarray(Image.open('assets/sky.webp').convert('RGB'),dtype='f')/255.
x,z=np.meshgrid((np.arange(size)+.5-size/2)*span/size,(np.arange(size)+.5-size/2)*span/size)
# The shader maps the ground intercept of each incident ray into this field.
x+=sun[0]/sun[1]*height
z+=sun[2]/sun[1]*height
norm=np.sqrt(x*x+z*z+height*height)
az=np.arctan2(z,x)
coords=[(.5-np.arcsin(height/norm)/np.pi)*(sky.shape[0]-1),(az/(2*np.pi)+.5)*(sky.shape[1]-1)]
rgb=np.stack([map_coordinates(sky[:,:,i],coords,order=1,mode='nearest',prefilter=False) for i in range(3)],axis=-1)
value=rgb@np.array([.2126,.7152,.0722])
# Backlit breaks transmit light; cool unobstructed blue sky also passes it.
trans=np.clip((value-.345)/.53,0,1)
trans=np.maximum(trans,np.clip((rgb[:,:,2]-rgb[:,:,0])/.20,0,.86))
trans=gaussian_filter(trans**1.7,.64)
# Small breaks in the backlit cloud bank transmit the direct solar disc.
# Store this higher-frequency transmittance separately from broad sky illumination.
groundX=x-sun[0]/sun[1]*height
groundZ=z-sun[2]/sun[1]*height
aperture=np.zeros_like(trans)
for cx,cz,rx,rz,tilt,strength in [(-129,73,13,25,.36,1.),(-211,162,19,41,-.31,.94),
 (-115,9,9,27,-.25,.81),(-184,-87,23,37,.31,1.),(-83,-156,13,34,.4,.91),
 (-38,-94,8,23,-.19,.77),(77,130,13,39,-.29,.80),(131,-77,22,36,.39,.85)]:
 dx=groundX-cx;dz=groundZ-cz
 u=(dx*np.cos(tilt)+dz*np.sin(tilt))/rx;v=(-dx*np.sin(tilt)+dz*np.cos(tilt))/rz
 aperture=np.maximum(aperture,strength*np.exp(-.5*(u*u+v*v)))
direct=np.clip(.14*trans**2.5+aperture*(.75+.25*trans),0,1)
trans=np.stack((trans,direct,trans),-1)
Image.fromarray(np.uint8(trans*255)).save('assets/cloud-light.webp',quality=95)
