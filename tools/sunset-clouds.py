from sky import *
from PIL import Image
from pathlib import Path
# Bake the painted western sky and the HDR panorama into one seamless world-space environment.
rawpic=Path('checks/sunset-clouds.png')
base=Path('raw/sky-original.webp')
if not base.exists():base.write_bytes(Path('assets/sky.webp').read_bytes())
baseEnv=Path('raw/light-original.hdr')
if not baseEnv.exists():baseEnv.write_bytes(Path('assets/light.hdr').read_bytes())
back=np.asarray(Image.open(base).convert('RGB'),dtype='f')/255.;hdr=readhdr(baseEnv)
photo=np.asarray(Image.open(rawpic).convert('RGB'),dtype='f')/255.;height,width=back.shape[:2];h,w=photo.shape[:2];out=[];env=[]
# Match cloud whites to daylight and preserve the chromaticity of clipped film highlights.
warm=np.clip((photo[:,:,0]-photo[:,:,2])*.8,0,.42)
photo[:,:,1]=np.clip(photo[:,:,1]+warm*.13,0,1)
photo[:,:,2]=np.clip(photo[:,:,2]+warm*.055,0,1)
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
for row in range(0,height,64):
 u,v=np.meshgrid((np.arange(width)+.5)/width,(np.arange(row,row+64)+.5)/height);d=dirs(u,v);f=-d[:,:,2];den=np.maximum(f,.015);px=d[:,:,0]/den;py=d[:,:,1]/den
 a=.659+(px-.150)/1.86;b=.762-(py-.210)/.76
 weight=sm((a+.015)/.107)*sm((1.025-a)/.085)*sm((b+.015)/.16)*sm((1.06-b)/.075)*sm((f-.20)/.22)
 coords=[np.clip(b,0,1)*(h-1),np.clip(a,0,1)*(w-1)]
 plate=np.stack([map_coordinates(photo[:,:,k],coords,order=1,mode='nearest',prefilter=False) for k in range(3)],-1)
 # Continue the overcast around the lateral sky while keeping one solar disk.
 alt=d[:,:,1];az=np.arctan2(d[:,:,2],d[:,:,0])
 lateral=.87*sm((alt+.035)/.12)*(1-sm((alt-.68)/.30))
 sidecoords=[np.clip(.975-alt*.99,0,1)*(h-1),(.325+.271*np.cos(az*2+.18)+.078*np.sin(az))* (w-1)]
 other=np.stack([map_coordinates(photo[:,:,k],sidecoords,order=1,mode='nearest',prefilter=False) for k in range(3)],-1)
 other*=np.array([1.02,.99,.98])
 combined=weight+lateral*(1-weight)
 plate=(plate*weight[:,:,None]+other*(lateral*(1-weight))[:,:,None])/np.maximum(.00001,combined[:,:,None])
 weight=combined
 pic=back[row:row+64]*(1-weight[:,:,None])+plate*weight[:,:,None];out.append(np.uint8(pic.clip(0,1)*255))
 c=np.clip(plate[::8,::8],0,1);linear=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
 lum=linear@np.array([.2126,.7152,.0722]);aa=2.51-2.43*lum;bb=.03-.59*lum
 radiance=(-bb+np.sqrt(bb*bb+4*aa*.14*lum))/(2*aa)
 # The solar disc is supplied by the directional light; the panorama provides diffuse sky energy.
 lc=linear*(np.minimum(radiance,2.7)/np.maximum(lum,.0001))[:,:,None]
 weight=weight[::8,::8,None]*.68
 env.append(hdr[row//8:(row+64)//8]*(1-weight)+lc*weight)
Image.fromarray(np.concatenate(out)).save('assets/sky.webp',quality=95,method=4)
writehdr('assets/light.hdr',np.concatenate(env).astype('f'))
