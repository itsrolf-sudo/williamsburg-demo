from PIL import Image
from scipy.ndimage import distance_transform_edt
import numpy as np
im=Image.open('/workspace/generated_images/exec-5c72fb27-3241-4572-b0ac-4a96c71fdda8.png').convert('RGB');w,h=im.size;atlas=Image.new('RGBA',(1024,1024))
for i in range(4):
 x=i%2;y=i//2;rgb=np.array(im.crop((x*w//2,y*h//2,(x+1)*w//2,(y+1)*h//2)));a=np.clip((250-rgb.min(2).astype('f'))/30,0,1);yy,xx=np.where(a>.55)
 rgb=rgb[yy.min():yy.max()+1,xx.min():xx.max()+1];a=a[yy.min():yy.max()+1,xx.min():xx.max()+1];rgb=np.pad(rgb,((4,4),(4,4),(0,0)),constant_values=255);a=np.pad(a,((4,4),(4,4)))
 nearest=distance_transform_edt(a<.2,return_distances=False,return_indices=True);rgb=rgb[nearest[0],nearest[1]]
 tile=Image.fromarray(np.dstack([rgb,(a*255).astype('B')])).resize((512,512),Image.Resampling.LANCZOS);atlas.paste(tile,(x*512,y*512))
atlas.save('assets/leaves.webp',quality=92,method=4)
