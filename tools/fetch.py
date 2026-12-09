from pathlib import Path
import json, subprocess, concurrent.futures
from PIL import Image,ImageDraw
from io import BytesIO
base=Path('raw')
def download(url,path):
 path=Path(path);path.parent.mkdir(exist_ok=True, parents=True)
 if path.is_file() and path.stat().st_size>200: return
 subprocess.run(['curl','-fLsS','--retry','2','--max-time','160',url,'-o',str(path)],check=True)
def manifest(n):
 p=base/(n+'.json');download('https://api.polyhaven.com/files/'+n,p);return json.load(open(p))
def model(n):
 d=manifest(n)['gltf']['1k']['gltf'];root=base/n
 download(d['url'],root/(n+'.gltf'))
 for k,v in d['include'].items():
  if k.endswith('.bin') or 'diff' in k or (n=='fire_hydrant' and ('aged_arm' in k or 'aged_nor_gl' in k)):
   download(v['url'],root/k)
 if n=='grass_medium_02':
  g=manifest(n)
  for typ in ['Alpha','dry_diff']:
   a=g[typ]['1k'];fmt='png' if 'png' in a and typ=='Alpha' else 'jpg'
   download(a[fmt]['url'],root/(typ+'.'+fmt))
 print('model',n,flush=True)
def surface(n,keys):
 m=manifest(n)
 for k,s in keys.items():
  link=m[k][s]['jpg'];download(link['url'],base/(n+'_'+k+'.jpg'))
 print('surface',n,flush=True)
def sky(n):
 m=manifest(n);download(m['hdri']['4k']['hdr']['url'],base/(n+'.hdr'));print('sky',n,flush=True)
tasks=[
 (model,['tree_small_02']),(model,['island_tree_02']),(model,['fire_hydrant']),(model,['grass_medium_02']),
 (surface,['asphalt_04',{'Diffuse':'2k','nor_gl':'2k','arm':'2k','Displacement':'1k'}]),
 (surface,['road_damaged_clean',{'Diffuse':'2k','nor_gl':'1k','arm':'1k'}]),
 (surface,['worn_concrete_floor',{'Diffuse':'2k','nor_gl':'1k','arm':'1k'}]),
 (surface,['brick_wall_08',{'Diffuse':'2k','nor_gl':'2k','arm':'1k','Displacement':'1k'}]),
 (surface,['bark_platanus',{'Diffuse':'1k','nor_gl':'1k'}]),
 (surface,['rusty_metal_02',{'Diffuse':'1k','nor_gl':'1k'}]),
 (sky,['industrial_sunset_puresky']),(sky,['industrial_sunset_02_puresky'])]
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(5) as e:
  fs=[e.submit(f,*a) for f,a in tasks]
  for x in concurrent.futures.as_completed(fs):
   try:x.result()
   except Exception as e:print('asset error',e,flush=True)
