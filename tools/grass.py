import numpy as np
def plume(write,low=False):
 rng=np.random.default_rng(233);P=[];N=[];C=[];I=[]
 def rgb(x):return np.array(x)**2.2
 for i in range(27 if low else 87):
  t=rng.uniform(0,2*np.pi);out=np.array([np.cos(t),0,np.sin(t)]);per=np.array([-np.sin(t),0,np.cos(t)])
  base=out*rng.uniform(.006,.075);h=rng.uniform(.19,.48);spread=rng.uniform(.056,.24)*(1.28-h);thick=rng.uniform(.0030,.0064)*(1.65 if low else 1.);arc=rng.uniform(.10,.37);stalk=i%13==0
  if stalk:h*=1.40;spread*=.78;thick*=.38
  col=rgb(rng.uniform([.43,.33,.14],[.72,.61,.35]));start=len(P);nsteps=3 if low else 5
  points=[]
  for j in range(nsteps+1):
   u=j/nsteps;center=base+out*(spread*(.17*u+.83*u*u));center[1]=h*(u-arc*u**3)
   wide=thick*((1.-u)**.65+0.03);n=out*(-(1-u)*.84)+np.array([0,.4+u,0]);n/=np.linalg.norm(n)
   for k in [-1,0,1]:
    v=center+k*wide*per+(out*wide*.38 if k==0 else 0);P.append(v);N.append(n);C.append(col*(.44+.64*u)*(.95 if k else 1.24))
   points.append(center)
   if j: 
    off=start+(j-1)*3;I+= [[off,off+3,off+1],[off+1,off+3,off+4],[off+1,off+4,off+2],[off+2,off+4,off+5]]
  if stalk and not low:
   a=points[-1];axis=a-points[-2];axis/=np.linalg.norm(axis)
   for l in range(9):
    mid=a+axis*(.0038*l);rad=.006*(.5+np.sin(l/8*np.pi)*.75);r0=len(P)
    for u in range(4):
     ang=u*np.pi/2+l*.8;side=per*np.cos(ang)+out*np.sin(ang);p=mid+side*rad
     P.extend([p-axis*.006,p+side*.002+per*.0015,p+axis*.014]);N.extend([side,side,side]);C.extend([[.40,.27,.11],[.74,.52,.23],[.61,.42,.19]]);I.append([r0+u*3,r0+u*3+1,r0+u*3+2])
 write('plume-low' if low else 'plume',np.array(P),np.array(N),None,np.array(I),0,np.array(C))
