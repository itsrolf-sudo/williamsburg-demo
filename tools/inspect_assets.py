from pathlib import Path
import numpy as np,json
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
from PIL import Image,ImageDraw
def readmodel(n):
 root=Path('raw')/n
 j=json.load(open(root/(n+'.gltf')));data=(root/(n+'.bin')).read_bytes()
 def acc(i):
  a=j['accessors'][i];b=j['bufferViews'][a['bufferView']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);sz={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  return np.ndarray((a['count'],sz),dt,buffer=data,offset=b.get('byteOffset',0)+a.get('byteOffset',0),strides=(b.get('byteStride',sz*dt.itemsize),dt.itemsize))
 return j,acc
if __name__=='__main__':
 for name in ['island_tree_02','tree_small_02']:
  j,acc=readmodel(name)
  for p in j['meshes'][0]['primitives']:
   pos=acc(p['attributes']['POSITION']);print(name,j['materials'][p['material']]['name'],pos.shape,pos.min(0),pos.max(0),j['nodes'][0],flush=True)
   if p['material']!=1:continue
   tri=acc(p['indices']).reshape(-1,3)
   graph=sp.coo_array((np.ones(tri.size,dtype='b'),(tri.flatten(),tri[:,[1,2,0]].flatten())),shape=(len(pos),len(pos))).tocsr()
   count,comp=connected_components(graph,directed=False);lens=np.bincount(comp);print('leaves components',count,np.percentile(lens,[0,25,50,75,90,100]));np.save('raw/'+name+'_leaf_ids.npy',comp)
 mats=list(Path('raw').glob('*Diffuse.jpg'))+[next(Path('raw/fire_hydrant/textures').glob('*aged_diff*')),next(Path('raw/tree_small_02/textures').glob('*leaves_diff*'))]
 out=Image.new('RGB',(200*4,184*((len(mats)+3)//4)));d=ImageDraw.Draw(out)
 for i,n in enumerate(mats):
  im=Image.open(n).convert('RGB');im.thumbnail((196,157));out.paste(im,(i%4*200,i//4*184));d.text((i%4*200,i//4*184+158),n.name[:26])
 out.save('checks/scans.jpg')
