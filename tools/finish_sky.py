from sky import *
from fetch import manifest,download
n='kloppenheim_06_puresky';d=manifest(n)['hdri']['4k']['hdr'];path=Path('raw')/(n+'.hdr');download(d['url'],path);im=readhdr(path);lum=im.mean(2);h,w=lum.shape;y,x=np.unravel_index(np.argmax(lum[:h//2]),(h//2,w));e0=(.5-y/h)*np.pi;az0=(x/w-.5)*2*np.pi;az1=np.arctan2(sun[2],sun[0]);e1=np.arcsin(sun[1]);exposure=.22/np.median(lum[:h//2])
print(n,e0,e1,exposure,flush=True)
rgb=[];ill=[]
for row in range(0,2048,64):
 u,v=np.meshgrid((np.arange(4096)+.5)/4096,(np.arange(row,row+64)+.5)/2048);el=(.5-v)*np.pi
 alt=np.interp(el,[-np.pi/2,0,e1,np.pi/2],[-np.pi/2,0,e0,np.pi/2]);a=sample(im,dirs(u+(az0-az1)/(2*np.pi),.5-alt/np.pi))*exposure
 # Keep the cool skylight and the amber light from the western horizon.
 rgb.append(tonemap(a*np.array([1.025,1,.975])))
 ill.append(a[::8,::8])
Image.fromarray(np.concatenate(rgb)).save('assets/sky.webp',quality=94,method=4)
writehdr('assets/light.hdr',np.concatenate(ill).astype('f'))
