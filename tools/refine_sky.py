from sky import *
from scipy.ndimage import gaussian_filter,gaussian_filter1d
# Match the all-sky panorama's low-frequency illumination to the western plate at every elevation.
# Five spatial bands blend cloud edges independently from the global sky colour.
plate=np.asarray(Image.open('/workspace/generated_images/exec-8ea4f5e6-989e-46ba-89aa-fbdee794e73c.png').convert('RGB'),dtype='f')/255
original=np.asarray(Image.open('raw/sky-original.webp').convert('RGB'),dtype='f')/255
H,W=original.shape[:2];ph,pw=plate.shape[:2];A=[];mask=[]
vertical=np.arcsin(np.sin((.5-(np.arange(H)+.5)/H)*np.pi))
yi=np.clip((.795-(np.tan(vertical)-.20)/.85)*(ph-1),0,ph-1).astype('i')
target=np.percentile(plate,.52*100,axis=1)[yi];current=np.median(original,axis=1)
grade=gaussian_filter1d(np.clip(target/(current+.001),.40,1.70),20,axis=0)
B=original*(.17+.83*grade[:,None,:]);B=B.clip(0,1)
for row in range(0,H,64):
 u,v=np.meshgrid((np.arange(W)+.5)/W,(np.arange(row,row+64)+.5)/H)
 d=dirs(u,v);f=-d[:,:,2];den=np.maximum(f,.03);x=d[:,:,0]/den;y=d[:,:,1]/den
 a=.7572+(x-.141)/2.16;b=.795-(y-.20)/.85
 xy=[np.clip(b,0,1)*(ph-1),np.clip(a,0,1)*(pw-1)]
 A.append(np.stack([map_coordinates(plate[:,:,c],xy,order=1,prefilter=False) for c in range(3)],axis=-1));mask.append(((a>0)&(a<1)&(b>-.05)&(b<1.04)&(f>.20)).astype('f'))
A=np.concatenate(A);mask=np.concatenate(mask);Ab=A;Bb=B;out=np.zeros_like(B)
def blurred(img,px):
 # The wide Gaussian filters run at a lower sampling rate.
 step=max(1,int(px/3.1));small=img[::step,::step];s=(px/step,px/step)+( (0,) if img.ndim==3 else () )
 a=gaussian_filter(small,sigma=s,mode='nearest')
 if step==1:return a
 if img.ndim==2:return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BILINEAR))
 return np.stack([np.asarray(Image.fromarray(a[:,:,i]).resize((W,H),Image.Resampling.BILINEAR)) for i in range(3)],-1)
for scale,smooth in [(5,20),(22,49),(68,95),(190,175)]:
 a=blurred(A,scale);b=blurred(B,scale);w=blurred(mask,smooth)[:,:,None]
 out+=(Ab-a)*w+(Bb-b)*(1-w);Ab,Bb=a,b
w=blurred(mask,215)[:,:,None];out+=Ab*w+Bb*(1-w);out=np.clip(out,0,1)
Image.fromarray(np.uint8(out*255)).save('assets/sky.webp',quality=95,method=4)
small=out[::8,::8];yy=np.clip(np.where(small<.04045,small/12.92,((small+.055)/1.055)**2.4),0,.998);a=2.51-2.43*yy;b=.03-.59*yy
env=(-b+np.sqrt(b*b+4*a*.14*yy))/(2*a)
writehdr('assets/light.hdr',env.astype('f'))
