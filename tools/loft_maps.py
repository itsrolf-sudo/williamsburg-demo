from PIL import Image
import numpy as np
from scipy import ndimage as nd
im=Image.open('/workspace/generated_images/exec-ffb02cad-0a88-440b-a69b-be612d460637.png').convert('RGB')
im.save('assets/loft.webp',quality=95)
a=np.asarray(im,dtype=float)/255;g=a@np.array([.21,.72,.07]);height=g-nd.gaussian_filter(g,3.8);dy,dx=np.gradient(nd.gaussian_filter(height,.84));n=np.dstack((-dx*2.7,dy*2.7,np.ones_like(dx)));n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*.5+.5)*255).astype('B')).save('assets/loft-n.webp',quality=92)
