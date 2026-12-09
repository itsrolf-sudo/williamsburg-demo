from compress import encode
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
names=['botany','botany-n','specimens','specimens-n','loft','loft-n']
def job(n):
 im=Image.open('assets/'+n+'.webp');im.thumbnail((352,352));im.save('assets/previews/'+n+'.webp',quality=87)
 encode(n)
with ThreadPoolExecutor(2) as e:list(e.map(job,names))
