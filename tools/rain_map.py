from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage as nd
rng=np.random.default_rng(4295)
w,h=1920,4096
x0,x1=-78,78;z0,z1=-232,110
def xy(x,z):return ((x-x0)*w/(x1-x0),(z-z0)*h/(z1-z0))
def field(x,y):
 a=rng.uniform(0,255,(y,x)).astype('B')
 return np.asarray(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC)).astype('f')/255
shapes=Image.new('L',(w,h));d=ImageDraw.Draw(shapes)
def patch(x,z,rx,rz):
 variation=nd.gaussian_filter1d(rng.uniform(-1,1,48),2,mode='wrap');points=[]
 for j,r in enumerate(variation):
  a=j*2*np.pi/48;points.append(xy(x+rx*(1+.75*r)*np.cos(a)+.11*rx*np.sin(2*a),z+rz*(1+.60*r)*np.sin(a)))
 d.polygon(points,fill=255)
for side,edge in [(-1,-6.78),(1,7.71)]:
 for z in np.arange(-215,98,6.1):
  zz=z+rng.uniform(-2,2);rx=rng.uniform(.21,.76);patch(edge-side*(rx*.75+rng.uniform(.05,.30)),zz,rx,rng.uniform(.92,3.30))
  if rng.random()<.53: patch(edge+side*rng.uniform(.63,2.65),zz+.8,rng.uniform(.22,.53),rng.uniform(.62,1.7))
for params in [(-6.17,2.7,.51,2.52),(-5.86,-4.2,.84,2.1),(-6.04,-12.5,.70,2.7),(-2.1,11.3,1.14,1.59),(2.17,14.4,.73,1.7),(5.63,2.2,.43,1.65),(-9.41,4.35,.62,.78),(-7.95,-2.3,.62,1.11)]:patch(*params)
for i in range(40):patch(rng.uniform(-5,6),rng.uniform(-200,91),rng.uniform(.18,.82),rng.uniform(.76,2.08))
# Broken sheets of runoff and pools at the foot of each east–west curb.
for lo,hi in [(7.35,24.65),(-98,-82.6)]:
 for side in [-1,1]:
  for x in np.arange(12,74,4.0):
   xx=side*(x+rng.uniform(-1,1))
   for edge,dr in [(lo,1),(hi,-1)]:
    patch(xx,edge+dr*rng.uniform(.18,1.25),rng.uniform(.98,3.6),rng.uniform(.24,.89))
   if rng.random()<.8:
    patch(xx,rng.uniform(lo+2.2,hi-2.2),rng.uniform(1.04,3.48),rng.uniform(.42,1.55))
for zz in np.arange(-132,28,3.8):
 for track in [-3.8,1.55,5.6]:
  if rng.random()<.76:patch(track+rng.uniform(-1.65,1.65),zz+rng.uniform(-2,2),rng.uniform(.42,1.53),rng.uniform(.8,3.13))
for water in [(-4.78,12.63,.71,.51),(3.89,17.66,.60,.34),(-5.47,-28.5,.49,.85),(2.41,-73.1,.89,.61),(-1.21,21.55,.75,.89),(4.3,22.41,.41,1.42),(-5.06,18.57,.31,1.74),(.86,17.28,.34,.66)]:
 patch(*water)
# Connected hollows left and right of the crowned intersection hold shallow sheets.
# The central tire paths remain stippled with exposed aggregate.
for water in [(-4.15,15.45,2.17,3.90),(-3.05,12.52,1.62,1.81),
              (-5.82,10.31,1.63,3.08),(-5.34,16.78,1.69,1.85),
              (4.78,14.7,2.15,3.79),(6.19,10.34,1.92,2.95),
              (2.60,11.78,1.13,2.04),(-2.70,22.46,1.42,.72),
              (.32,8.82,1.15,2.58),(2.73,5.49,1.63,3.2),
              (14.66,13.26,3.33,1.28),(28.41,18.41,4.1,1.39),
              (-30.14,-91.3,3.05,1.24)]:
 patch(*water)
raw=np.array(shapes)>0;pool=nd.distance_transform_edt(raw)-nd.distance_transform_edt(~raw)
large=field(61,154);fine=field(224,803);grain=field(600,1810)
pool+=5*(large-.5)+3*(fine-.5)+1.7*(grain-.5)
wet=np.clip(.49+pool*.29,0,1)
# High aggregate and wheel wear split shallow sheets into connected, irregular islands.
relief=.63*field(116,314)+.28*fine+.09*grain
wet*=np.clip((.78-relief)*5.2+.16,0,1)
damp=np.clip(.28+.61*large+.26*fine+.23*np.exp(-np.abs(pool)*.084)+.25*wet-.13,0,1)
Image.fromarray((np.stack((wet,damp,grain),-1)*255).astype('B')).save('assets/rain-field.webp',quality=93)
