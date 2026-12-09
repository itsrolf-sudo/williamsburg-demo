import numpy as np,struct,sys
from PIL import Image,ImageDraw
from pathlib import Path
from scipy.ndimage import map_coordinates
from scipy.spatial.transform import Rotation
def readhdr(path):
 with open(path,'rb') as f:
  while f.readline().strip(): pass
  words=f.readline().split();h=int(words[1]);w=int(words[3]);planes=np.empty((h,4,w),np.uint8);data=f.read()
 offset=0
 for row in planes:
  if data[offset:offset+2]!=b'\2\2':raise RuntimeError('invalid HDR scanline')
  offset+=4
  for c in row:
   i=0
   while i<w:
    code=data[offset];offset+=1
    if code>128:
     n=code-128;c[i:i+n]=data[offset];offset+=1
    else:
     n=code;c[i:i+n]=np.frombuffer(data,np.uint8,n,offset);offset+=n
    i+=n
  # rows have independent RLE packets.
 a=planes.transpose(0,2,1)
 return np.ldexp(a[:,:,:3].astype('f'),a[:,:,3:].astype('i')-136)
def writehdr(path,rgb):
 # Radiance's flat RGBE scanlines are supported by the RGBE loader at widths below eight and in the old non-RLE format.
 m=rgb.max(axis=2);man,exp=np.frexp(m)
 rgbe=np.dstack([np.clip(rgb*np.divide(man*256,m,out=np.zeros_like(m),where=m>0)[:,:,None],0,255).astype('B'),np.where(m>0,exp+128,0).astype('B')])
 h,w=m.shape
 with open(path,'wb') as f:
  f.write(f'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n'.encode())
  for row in rgbe:
   f.write(bytes([2,2,w>>8,w&255]))
   for c in row.T:
    for i in range(0,w,120):
     p=c[i:i+120];f.write(bytes([len(p)]));f.write(p.tobytes())
def dirs(u,v):
 a=(u-.5)*2*np.pi;b=(.5-v)*np.pi;d=np.cos(b);return np.stack([np.cos(a)*d,np.sin(b),np.sin(a)*d],axis=-1)
def sample(im,d):
 u=np.mod(np.arctan2(d[...,2],d[...,0])/(2*np.pi)+.5,1)
 v=.5-np.arcsin(np.clip(d[...,1],-1,1))/np.pi
 coords=[v*(im.shape[0]-1),u*(im.shape[1]-1)]
 return np.stack([map_coordinates(im[:,:,c],coords,order=1,mode='nearest',prefilter=False) for c in range(3)],axis=-1)
def tonemap(s):
 # A soft shoulder preserves cloud texture while allowing the low sun to reach white.
 a=s*(2.51*s+.03)/(s*(2.43*s+.59)+.14)
 a=np.clip(a,0,1);return np.uint8(255*np.where(a<=.0031308,12.92*a,1.055*a**(1/2.4)-.055))
sun=np.array([.18,.182,-1.]);sun/=np.linalg.norm(sun)
def run(n,save):
 im=readhdr('raw/'+n+'.hdr');l=im.mean(axis=2);h,w=l.shape
 y,x=np.unravel_index(np.argmax(l[:h//2]),l[:h//2].shape);source=dirs(x/w,y/h);az0=np.arctan2(source[2],source[0]);az1=np.arctan2(sun[2],sun[0])
 # Preserve the photograph's verticals as the solar azimuth and elevation are aligned.
 yaw=Rotation.from_rotvec([0,az1-az0,0])
 axis=np.cross(sun,[0,1,0]);axis/=np.linalg.norm(axis)
 pitch=Rotation.from_rotvec(axis*(np.arcsin(source[1])-np.arcsin(sun[1])))
 rot=yaw*pitch
 print(n,'solar',source.round(3),'radiance',l.max(),'upper median',np.median(l[:h//2]),flush=True)
 xx,yy=np.meshgrid(np.linspace(-.77,.52,750),np.linspace(.507,-.255,420))
 d=np.stack([xx,yy,-np.ones_like(xx)],axis=-1);d/=np.linalg.norm(d,axis=-1)[:,:,None]
 photo=sample(im,d@rot.as_matrix().T);gain=.36/np.median(l[:h//2]);Image.fromarray(tonemap(photo*gain)).save('checks/'+n+'.jpg')
 if save:
  u=np.linspace(0,1,4096,endpoint=False)+.5/4096; batches=[];env=[]
  for k in range(0,2048,64):
   uu,vv=np.meshgrid(u,(np.arange(k,k+64)+.5)/2048)
   sky=sample(im,dirs(uu,vv)@rot.as_matrix().T)
   batches.append(tonemap(sky*gain))
   env.append(sky[::8,::8]*gain)
  Image.fromarray(np.concatenate(batches)).save('assets/sky.webp',quality=94,method=4)
  writehdr('assets/light.hdr',np.concatenate(env).astype('f'))
if __name__=='__main__':
 for n in ['industrial_sunset_puresky','industrial_sunset_02_puresky']:run(n,len(sys.argv)>1 and n==sys.argv[1])
