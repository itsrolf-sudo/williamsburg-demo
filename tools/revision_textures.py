from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage as nd
from glob import glob
out=Path("assets")
vegetation=Image.open(glob("/workspace/generated_images/*9cf66*")[0]).convert("RGB")
sheet=Image.new("RGBA",(2048,2048))
for i in range(4):
    s=vegetation.width//2
    x,y=i%2*s,i//2*s
    rgb=np.asarray(vegetation.crop((x,y,x+s,y+s))).astype(float)
    # White point differs slightly across the studio backdrop. Retain pale, saturated seed hairs.
    coverage=np.clip((251-rgb.min(axis=2))/37,0,1)
    solid=coverage>.075
    yy,xx=np.where(solid)
    # Remove the white matte before filtering thin stems down to screen size.
    color=np.clip((rgb-255*(1-coverage[:,:,None]))/np.maximum(.01,coverage[:,:,None]),0,255)
    indices=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True)
    color=color[tuple(indices)]
    tile=Image.fromarray(np.dstack((color,coverage*255)).astype('uint8')).crop((xx.min(),yy.min(),xx.max()+1,yy.max()+1))
    tile=tile.resize((1004,1004),Image.Resampling.LANCZOS)
    sheet.paste(tile,(i%2*1024+10,i//2*1024+10))
sheet.save(out/'understory.webp',quality=91,method=5,exact=True)
slab=Image.open(glob("/workspace/generated_images/*74348*")[0]).convert("RGB")
slab.save(out/'slabs.webp',quality=92,method=6)
a=np.asarray(slab).astype('float32')/255
grey=a@np.array([.21,.72,.07])
relief=grey-nd.gaussian_filter(grey,8)
dy,dx=np.gradient(nd.gaussian_filter(relief,.55))
z=np.ones_like(dx)
n=np.stack((-dx*4.6,dy*4.6,z),-1);n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*.5+.5)*255).astype('uint8')).save(out/'slabs-n.webp',quality=94)
occ=np.clip(1+np.minimum(relief,0)*2.4,.5,1)
rough=np.clip(.77+relief*1.4+.037*nd.gaussian_filter(grey,3),.49,.98)
Image.fromarray((np.stack((occ,rough,np.zeros_like(grey)),-1)*255).astype('uint8')).save(out/'slabs-arm.webp',quality=91)
