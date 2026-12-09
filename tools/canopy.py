from pathlib import Path
import json,sys
import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image
from inspect_assets import readmodel
root=Path('raw/meshes');root.mkdir(exist_ok=True)
manifest={}
def write(name,pos,nor,uv,idx,target,col=None):
 out=root/name;out.mkdir(exist_ok=True)
 for attr,a in [('position',pos),('normal',nor),('uv',uv),('index',idx),('color',col)]:
  if a is not None:np.ascontiguousarray(a,dtype='<u4' if attr=='index' else '<f4').tofile(out/(attr+'.bin'))
 manifest[name]=target
def compact(p,n,u,idx):
 ids,inv=np.unique(idx.ravel(),return_inverse=True);return p[ids],n[ids],u[ids],inv.reshape(-1,3)
def linear(a):
 a=np.array(a)/255.;return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def trees():
 atlas=Image.new('RGB',(1024,1024))
 for it,(name,numTrunk) in enumerate([('tree_small_02',2),('island_tree_02',0)]):
  j,ac=readmodel(name);pr=j['meshes'][0]['primitives']
  woods=[]
  for t,prid in enumerate([numTrunk,2-numTrunk]):
   p=pr[prid];a=p['attributes'];pos=ac(a['POSITION']).copy();nor=ac(a['NORMAL']);uv=ac(a['TEXCOORD_0']).copy();idx=ac(p['indices']).reshape(-1,3)
   if t==0:base=pos[pos[:,1]<np.percentile(pos[:,1],1)].mean(0);base[1]=pos[:,1].min()
   pos-=base
   mat=j['materials'][p['material']];ref=mat['pbrMetallicRoughness']['baseColorTexture'];uv=ac(a['TEXCOORD_'+str(ref.get('texCoord',0))]).copy()
   xf=ref.get('extensions',{}).get('KHR_texture_transform',{});uv=uv*xf.get('scale',[1,1])+xf.get('offset',[0,0])
   tex=j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];im=Image.open(Path('raw')/name/j['images'][tex]['uri']).convert('RGB').resize((512,512))
   atlas.paste(im,(512*t,512*it));uv=np.mod(uv,.999999)*.5+[.5*t,.5*it];uv[:,1]=1-uv[:,1]
   woods.append((pos,nor,uv,idx))
  p,n,u=[np.concatenate([c[ix] for c in woods]) for ix in range(3)];idx=np.concatenate([woods[0][3],woods[1][3].astype(np.uint32)+len(woods[0][0])])
  for lod,target in enumerate([16000,4200,680]):write(f'tree{it}wood{lod}',p,n,u,idx,target)
  p=pr[1];pts=ac(p['attributes']['POSITION'])-base;comp=np.load('raw/'+name+'_leaf_ids.npy');order=np.argsort(comp,kind='stable');lens=np.bincount(comp);offset=np.r_[0,np.cumsum(lens)];pts=pts[order]
  rng=np.random.default_rng(721+it);# Preserve leaf clusters around branch tips while opening irregular gaps in the crown.
  order=rng.permutation(len(lens));cloud=np.add.reduceat(pts,offset[:-1],axis=0)/lens[:,None]
  phase=cloud[:,0]*3.9+cloud[:,2]*1.8+np.sin(cloud[:,1]*4.6)
  density=.75+.23*np.sin(phase)*np.cos(cloud[:,2]*3.1-cloud[:,1]*1.9)
  selected=order[rng.random(len(order))<density[order]][:(12900 if it==0 else 10800)]
  centers=[];axes=[];cols=[]
  pal=linear([[221,154,55],[198,132,46],[238,177,67],[200,108,36],[172,132,49],[190,94,39],[209,155,71],[154,119,38],[226,168,75]])
  for ix in selected:
   a=pts[offset[ix]:offset[ix+1]];mid=a.mean(0);s,v=np.linalg.eigh((a-mid).T@(a-mid));long=v[:,2];wide=v[:,1];n=v[:,0]
   length=np.clip(np.ptp(a@long)*.55,.014,.055);width=np.clip(np.ptp(a@wide)*.55,.008,length*.58)
   if n[1]<0:n=-n;wide=-wide
   centers.append(mid);axes.append([long*length*1.17,wide*width*1.32,n])
   shade=.70+.24*np.clip((mid[1]-1.6)/2.,0,1)+rng.uniform(-.08,.09)
   col=pal[int(rng.integers(len(pal)))];cols.append(col*shade)
  ctr=np.array(centers);ax=np.array(axes);cl=np.array(cols)
  # Petiole-bearing twigs join a subset of the sampled leaf positions to the woody scan.
  from scipy.spatial import cKDTree
  wp=woods[1][0][::2];spatial=cKDTree(wp)
  for level,number in [(0,1650),(1,335)]:
   tip=ctr[:number]-ax[:number,0]*.88
   distance,index=spatial.query(tip);P=[];N=[];I=[];U=[]
   for end,root,rad in zip(tip,wp[index],distance):
    if rad<.012 or rad>.48:continue
    axis=end-root;axis/=np.linalg.norm(axis);a=np.cross(axis,[0,1,0] if abs(axis[1])<.9 else [1,0,0]);a/=np.linalg.norm(a);b=np.cross(axis,a)
    start=len(P)
    for k,(center,radius) in enumerate([(root,.0028+rad*.014),((root+end)/2+a*rad*.061,.0023+rad*.008),(end,.0011)]):
     for side in range(4):
      normal=a*np.cos(side*np.pi/2)+b*np.sin(side*np.pi/2)
      P.append(center+normal*radius);N.append(normal);U.append([.02+side*.016,.1+k*.15])
      if k>0:
       left=start+(k-1)*4+side;right=start+(k-1)*4+(side+1)%4
       I.extend([[left,right,right+4],[left,right+4,left+4]])
   write(f'tree{it}twig{level}',np.array(P),np.array(N),np.array(U),np.array(I),0)
  for lod,(count,scale) in enumerate([(len(ctr),1.0),(int(len(ctr)*.23),1.64),(int(len(ctr)*.045),2.95)]):
   l=ax[:count,0]*scale;w=ax[:count,1]*scale;n=ax[:count,2];c=ctr[:count];k=cl[:count]
   # Real botanical cutouts are folded about the midrib, then bowed toward the tip.
   shape=[(-1,-1),(0,-1),(1,-1),(-1,1),(0,1),(1,1)] if lod==0 else [(-1,-1),(1,-1),(1,1),(-1,1)]
   triangle=np.array([[0,1,4],[0,4,3],[1,2,5],[1,5,4]]) if lod==0 else np.array([[0,1,2],[0,2,3]])
   tile=(np.arange(count)*11+it)%4;tile=np.where((np.arange(count)%5!=0)&(it==0),np.arange(count)%2,tile)
   outp=[];outn=[];outuv=[]
   for across,along in shape:
    curve=np.linalg.norm(w,axis=1)[:,None]*(.20*(1-abs(across))+.13*along*along)
    outp.append(c+along*l+across*w+n*curve);bent=n+w/(np.linalg.norm(w,axis=1)[:,None]+1e-9)*across*.19
    outn.append(bent/(np.linalg.norm(bent,axis=1)[:,None]+1e-9))
    outuv.append(np.stack([(tile%2+(.009+.982*(across+1)/2))*.5,1-(tile//2+.009+.982*(1-along)/2)*.5],axis=-1))
   slen=len(shape);pt=np.stack(outp,axis=1).reshape(-1,3);normal=np.stack(outn,axis=1).reshape(-1,3);uv=np.stack(outuv,axis=1).reshape(-1,2)
   tint=np.clip(.40+.56*k/linear([215,143,53]),.48,1.22);color=np.repeat(tint,slen,axis=0)
   ids=(triangle[None,:,:]+(np.arange(count)*slen)[:,None,None]).reshape(-1,3)
   write(f'tree{it}leaf{lod}',pt,normal,uv,ids,0,color)
 atlas.save('assets/treebark.webp',quality=92)
def props():
 for name,short,target,allowed in [('fire_hydrant','hydrant',7200,lambda n:'aged' in n),('water_manhole_cover','manhole',1800,lambda n:True),('metal_trash_can','bin',3000,lambda n:'rust' in n),('utility_box_02','utility',2600,lambda n:True),('trashbag','bag',1900,lambda n:True),('grass_medium_02','grass',2400,lambda n:n.endswith('_e'))]:
  j,ac=readmodel(name);P=[];N=[];U=[];I=[];total=0
  for nd in j['nodes']:
   if 'mesh' not in nd or not allowed(nd['name']):continue
   for pr in j['meshes'][nd['mesh']]['primitives']:
    a=pr['attributes'];rot=Rotation.from_quat(nd.get('rotation',[0,0,0,1]));p=rot.apply(ac(a['POSITION'])*nd.get('scale',[1,1,1]))+nd.get('translation',[0,0,0]);n=rot.apply(ac(a['NORMAL']));uv=ac(a['TEXCOORD_0']).copy();uv[:,1]=1-uv[:,1];idx=ac(pr['indices']).ravel()
    P.append(p);N.append(n);U.append(uv);I.append(idx.astype(np.uint32)+total);total+=len(p)
  p=np.concatenate(P);center=(p.max(0)+p.min(0))/2;center[1]=p.min(0)[1];p-=center
  write(short,p,np.concatenate(N),np.concatenate(U),np.concatenate(I),target)
  m=j['materials'][pr['material']]['pbrMetallicRoughness'];tex=j['textures'][m['baseColorTexture']['index']]['source'];im=Image.open(Path('raw')/name/j['images'][tex]['uri']).convert('RGB')
  if short=='grass':
   im=Image.open(Path('raw')/name/'dry_diff.jpg').convert('RGBA');alpha=np.array(Image.open(Path('raw')/name/'Alpha.png'));im.putalpha(Image.fromarray((alpha/257).astype('B')))
  im.resize((768,768) if short!='grass' else (1024,1024)).save('assets/'+short+'.webp',quality=90)
if __name__=='__main__':
 trees();(root/'canopy.json').write_text(json.dumps({n:v for n,v in manifest.items() if 'wood' not in n}))
