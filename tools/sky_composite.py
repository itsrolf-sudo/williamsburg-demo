from sky import *
from PIL import Image
from pathlib import Path
# Bake the painted western sky and the HDR panorama into one seamless world-space environment.
rawpic=Path('/workspace/generated_images/exec-8ea4f5e6-989e-46ba-89aa-fbdee794e73c.png')
base=Path('raw/sky-original.webp')
if not base.exists():base.write_bytes(Path('assets/sky.webp').read_bytes())
baseEnv=Path('raw/light-original.hdr')
if not baseEnv.exists():baseEnv.write_bytes(Path('assets/light.hdr').read_bytes())
back=np.asarray(Image.open(base).convert('RGB'),dtype='f')/255.;hdr=readhdr(baseEnv)
photo=np.asarray(Image.open(rawpic).convert('RGB'),dtype='f')/255.;height,width=back.shape[:2];h,w=photo.shape[:2];out=[];env=[]
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
for row in range(0,height,64):
 u,v=np.meshgrid((np.arange(width)+.5)/width,(np.arange(row,row+64)+.5)/height);d=dirs(u,v);f=-d[:,:,2];den=np.maximum(f,.015);px=d[:,:,0]/den;py=d[:,:,1]/den
 a=.7572+(px-.141)/2.16;b=.795-(py-.20)/.85
 weight=sm((a+.015)/.107)*sm((1.025-a)/.085)*sm((b+.015)/.16)*sm((1.06-b)/.075)*sm((f-.20)/.22)
 coords=[np.clip(b,0,1)*(h-1),np.clip(a,0,1)*(w-1)]
 plate=np.stack([map_coordinates(photo[:,:,k],coords,order=1,mode='nearest',prefilter=False) for k in range(3)],-1)
 pic=back[row:row+64]*(1-weight[:,:,None])+plate*weight[:,:,None];out.append(np.uint8(pic.clip(0,1)*255))
 c=plate[::8,::8];linear=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4);aa=2.51-2.43*linear;bb=.03-.59*linear;lc=(-bb+np.sqrt(bb*bb+4*aa*.14*linear))/(2*aa);weight=weight[::8,::8,None]
 env.append(hdr[row//8:(row+64)//8]*(1-weight)+lc*weight)
Image.fromarray(np.concatenate(out)).save('assets/sky.webp',quality=95,method=4)
writehdr('assets/light.hdr',np.concatenate(env).astype('f'))
