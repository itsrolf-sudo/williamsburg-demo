from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial.transform import Rotation
from concurrent.futures import ThreadPoolExecutor
import numpy as np,json
from fetch import manifest,download
from models import write,manifest as meshjobs
from inspect_assets import readmodel
assets=Path('assets')
names=['shrub_02','nettle_plant','weed_plant_02','grass_medium_01']
def source(n):
 d=manifest(n)
 for field in ['Alpha','nor_gl','dry_diff']:
  if field not in d:continue
  block=d[field]['1k'];fmt='png' if field=='Alpha' else 'jpg';fmt=fmt if fmt in block else next(iter(block))
  download(block[fmt]['url'],Path('raw')/n/(field+'.'+fmt))
with ThreadPoolExecutor(4) as pool:list(pool.map(source,names))
atlas=Image.new('RGBA',(2048,2048));norm=Image.new('RGB',(2048,2048))
for i,n in enumerate(names):
 base=Path('raw')/n
 c=Image.open(next((base/'textures').glob('*diff*'))).convert('RGB')
 dry=next(base.glob('dry_diff.*'),None)
 if dry:c=Image.blend(c,Image.open(dry).convert('RGB').resize(c.size),.82 if i==3 else .67)
 hsv=np.asarray(c.convert('HSV')).astype(float)
 green=np.clip((hsv[:,:,0]-17)/16,0,1)*np.clip((142-hsv[:,:,0])/37,0,1)
 shift=[22,14,11,9][i]
 hsv[:,:,0]=np.maximum(0,hsv[:,:,0]-green*shift);hsv[:,:,1]*=[.83,.70,.78,.79][i]
 c=Image.fromarray(hsv.astype('B'),'HSV').convert('RGBA')
 alpha=np.asarray(Image.open(next(base.glob('Alpha.*'))));alpha=alpha[:,:,0] if alpha.ndim>2 else alpha
 alpha=Image.fromarray((alpha.astype(float)*255/max(alpha.max(),1)).astype('uint8'))
 c.putalpha(alpha.resize(c.size));tile=(i%2*1024,i//2*1024)
 atlas.paste(c.resize((1024,1024),Image.Resampling.LANCZOS),tile)
 norm.paste(Image.open(next(base.glob('nor_gl.*'))).convert('RGB').resize((1024,1024)),tile)
 j,ac=readmodel(n)
 for k,num in enumerate([[0,2],[0,4],[0,1],[4,1]][i]):
  node=j['nodes'][num%len(j['nodes'])];pr=j['meshes'][node['mesh']]['primitives'][0];a=pr['attributes'];rot=Rotation.from_quat(node.get('rotation',[0,0,0,1]))
  p=rot.apply(ac(a['POSITION'])*node.get('scale',[1,1,1]));center=(p.max(0)+p.min(0))/2;center[1]=p[:,1].min();p-=center
  p/=max(p[:,1].max(),.01);uv=np.clip(ac(a['TEXCOORD_0']).copy(),.001,.999)
  uv[:,0]=(i%2+uv[:,0])*.5;uv[:,1]=1-(i//2+uv[:,1])*.5
  for lv,target in enumerate([[3900,680],[1400,360],[1100,290],[1700,380]][i]):
   write(f'botany{i}-{k}-{lv}',p,rot.apply(ac(a['NORMAL'])),uv,ac(pr['indices']).reshape(-1,3),target)
atlas.save(assets/'botany.webp',quality=93,method=4);norm.save(assets/'botany-n.webp',quality=90)
Path('raw/meshes/botany.json').write_text(json.dumps(meshjobs))
# Isolate each specimen and dilate edge color under transparency for clean mipmaps.
sheet=Image.open('/workspace/generated_images/exec-a79e8d3b-d727-4d5f-a886-f5e796fbcec1.png').convert('RGB')
leaves=Image.new('RGBA',(1536,1536));relief=Image.new('RGB',(1536,1536),(128,128,255))
for i in range(9):
 x,y=i%3,i//3;sw,sh=sheet.size;crop=sheet.crop((round(x*sw/3),round(y*sh/3),round((x+1)*sw/3),round((y+1)*sh/3)))
 a=np.asarray(crop).astype(float);r,g,b=a.transpose(2,0,1)
 keep=np.clip((g+38-b)/39,0,1)*np.clip((r+38-b)/30,0,1)
 labels,count=nd.label(keep>.42);sizes=np.bincount(labels.ravel());sizes[0]=0;big=sizes.argmax()
 main=nd.binary_dilation(labels==big,iterations=2);keep*=main;ys,xs=np.where(keep>.45)
 ids=nd.distance_transform_edt(keep<.9,return_distances=False,return_indices=True)
 rgb=a[tuple(ids)];pix=np.dstack([rgb,keep*255]).astype('B');bounds=(xs.min(),ys.min(),xs.max()+1,ys.max()+1)
 cell=Image.fromarray(pix).crop(bounds).resize((492,492),Image.Resampling.LANCZOS);offset=(x*512+10,y*512+10);leaves.paste(cell,offset)
 grey=np.asarray(cell.convert('L')).astype(float)/255;dy,dx=np.gradient(nd.gaussian_filter(grey,.82))
 n=np.dstack((-dx*2.7,dy*2.7,np.ones_like(dx)));n/=np.linalg.norm(n,axis=2,keepdims=True)
 relief.paste(Image.fromarray(((n*.5+.5)*255).astype('B')),offset)
leaves.save(assets/'specimens.webp',quality=94,method=4);relief.save(assets/'specimens-n.webp',quality=90)
# The tree geometry already has four UV islands, with individual leaves fitted to the branches.
canopy=Image.new('RGBA',(1024,1024))
for slot,leaf in enumerate([0,2,3,6]):
 x,y=leaf%3*512,leaf//3*512
 canopy.paste(leaves.crop((x,y,x+512,y+512)),(slot%2*512,slot//2*512))
canopy.save(assets/'leaves.webp',quality=94)
