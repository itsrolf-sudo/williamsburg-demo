import subprocess
from pathlib import Path
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
import json
names=['asphalt','brick','concrete','cracked','ground','tenements','warehouses','houses','mural-wall','asphalt-n','concrete-n','brick-n','mural-wall-n','tenements-n','warehouses-n','houses-n','signs']
def encode(n):
 p=Path('assets')/(n+'.webp');im=Image.open(p);im=im.resize(((im.width+3)//4*4,(im.height+3)//4*4),Image.Resampling.LANCZOS);im.save('raw/'+n+'.png')
 args=['node_modules/basis_universal/bin/basisu','-ktx2','-mipmap','-y_flip','-file','raw/'+n+'.png','-output_file','assets/'+n+'.ktx2','-max_threads','2']
 if n.endswith('-n'):args+=['-uastc','-uastc_level','0','-linear','-uastc_rdo_l','1.2']
 else:args+=['-q','170','-comp_level','1']
 with open('raw/'+n+'.compress.log','w') as f:subprocess.run(args,stdout=f,stderr=f,check=True)
 print(n,flush=True)
if __name__=='__main__':
 with ThreadPoolExecutor(2) as e:list(e.map(encode,names))
