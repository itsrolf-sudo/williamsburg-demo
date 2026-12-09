from sky import *
from fetch import manifest,download
import concurrent.futures as cf
names=['kloppenheim_06_puresky','kloppenheim_07_puresky','qwantani_sunset_puresky','belfast_sunset_puresky','kloofendal_43d_clear_puresky','kloofendal_48d_partly_cloudy_puresky','autumn_field_puresky','kiara_1_sunrise','kiara_5_noon','rogland_sunset','kloppenheim_04_puresky','kloofendal_28d_misty_puresky','table_mountain_1_puresky','evening_road_01_puresky','venice_sunrise','dikhololo_sunset']
out=Image.new('RGB',(1000,158*4));draw=ImageDraw.Draw(out)
def get(it):
 i,n=it
 try:
  meta=manifest(n);path=Path('raw')/(n+'_small.hdr');download(meta['hdri']['1k']['hdr']['url'],path);im=readhdr(path);lum=im.mean(2);h,w=lum.shape;y,x=np.unravel_index(np.argmax(lum[:h//2]),(h//2,w));sx=x/w;alt=(.5-y/h)*np.pi
  xx,yy=np.meshgrid(np.linspace(-.79,.53,250),np.linspace(.50,-.005,138));angle=np.arctan2(-1,xx)-np.arctan2(-1,.18);uu=angle/(2*np.pi)+sx;elev=np.arctan2(yy,np.hypot(xx,1))
  v=.5-(elev+(alt-.18)*np.clip(elev/.18,0,1))/np.pi;rgb=sample(im,dirs(uu,v));color=tonemap(rgb*.28/np.median(lum[:h//2]));out.paste(Image.fromarray(color),(i%4*250,i//4*158));draw.text((i%4*250,i//4*158+139),n[:34])
 except Exception as x:print(n,x)
with cf.ThreadPoolExecutor(5) as e:list(e.map(get,enumerate(names)))
out.save('checks/skies.jpg')
