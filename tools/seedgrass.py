import numpy as np,json
from models import write,root,manifest
def make(low):
 rng=np.random.default_rng(828915);P=[];N=[];I=[];C=[]
 def strip(centers,widths,sides,tones):
  k=len(P)
  for j,(center,width,side,tone) in enumerate(zip(centers,widths,sides,tones)):
   tangent=centers[min(j+1,len(centers)-1)]-centers[max(j-1,0)]
   norm=np.cross(tangent,side);norm/=max(1e-7,np.linalg.norm(norm))
   if norm[1]<0:norm*=-1
   for col in [-1,0,1]:
    P.append(center+side*width*col+norm*(1-abs(col))*width*.36);N.append(norm+side*col*.19);C.append(tone)
   if j:
    a=k+(j-1)*3;I.extend([[a,a+3,a+1],[a+3,a+4,a+1],[a+1,a+4,a+2],[a+4,a+5,a+2]])
 for k in range(18 if low else 48):
  ang=k*2.39996+rng.uniform(-.28,.28);v=np.array([np.cos(ang),0,np.sin(ang)]);side=np.array([-v[2],0,v[0]]);up=np.array([0.,1,0]);r=rng.uniform(.012,.058)
  h=rng.uniform(.16,.35);spread=rng.uniform(.068,.26);phase=rng.random()*6;dry=rng.random();tone=np.array([.39+dry*.37,.35+dry*.23,.16+dry*.15])**2.2
  curve=[];width=[];sides=[];colors=[];bladeWidth=rng.uniform(.0016,.0043)*(1.38 if low else 1);curl=rng.uniform(.36,.94)
  for u in np.linspace(0,1,5 if low else 8):
   curve.append(v*(r+spread*(.20*u+.80*u**2))+up*(h*(1.26*u-curl*u**2.9))+side*.035*np.sin(u*3.2+phase)*u)
   width.append(bladeWidth*((1-u)**.66+.022));sides.append(side*np.cos(u*.52)+v*np.sin(u*.52));colors.append(tone*(.55+.51*u))
  strip(np.array(curve),width,sides,colors)
 for k in range(4 if low else 11):
  a=k*2.4+rng.uniform(-.8,.8);v=np.array([np.cos(a),0,np.sin(a)]);side=np.array([-v[2],0,v[0]]);up=np.array([0.,1.,0.]);h=rng.uniform(.27,.47);reach=rng.uniform(.10,.25);r=rng.uniform(.01,.047)
  def pt(u):return v*(r+reach*(.17*u+.83*u**2.5))+up*h*(u-.23*u**3)
  samples=np.linspace(0,1,6 if low else 10);strip(np.array([pt(u) for u in samples]),[.0014*(1-.72*u) for u in samples],[side]*len(samples),[np.array([.34,.25,.09])*(.59+.5*u) for u in samples])
  for i,u in enumerate(np.linspace(.69,1,6 if low else 13)):
   base=pt(u);length=.011+.022*np.sin((u-.57)*np.pi*2.4);sgn=(-1)**i
   end=base+up*(length*.72)+side*sgn*length*.58+v*.004
   strip(np.array([base,base*.47+end*.53,end]),[.0005,.00175,.00012],[v]*3,[np.array([.46,.30,.10]),np.array([.66,.45,.19]),np.array([.77,.57,.30])])
 write('plume-low' if low else 'plume',np.array(P),np.array(N),None,np.array(I),0,np.array(C))
make(False);make(True);(root/'panicles.json').write_text(json.dumps(manifest))
