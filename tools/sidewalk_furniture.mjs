import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import draco from 'draco3dgltf';
import fs from 'node:fs';

const dc=await draco.createEncoderModule({});
const V=(a)=>new T.Vector3(...a);
const whole=[0,0,1,1],iron=[.13,.055,.035],bright=[1.4,1.2,.9];
let pos=[],nor=[],uv=[],col=[],idx=[];
function part(g,tile=3,rect=whole,tint=[1,1,1]){
  const p=g.attributes.position,n=g.attributes.normal,base=pos.length/3;
  for(let i=0;i<p.count;i++){
    pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(...tint);
    const u=rect[0]+(rect[2]-rect[0])*g.attributes.uv.getX(i),v=rect[1]+(rect[3]-rect[1])*g.attributes.uv.getY(i);
    uv.push(((tile%2)+.004+.992*u)/2,(1-Math.floor(tile/2)+.004+.992*v)/2);
  }
  for(const i of g.index?.array??Array.from({length:p.count},(_,j)=>j))idx.push(base+i);
}
function finish(name){
 const mesh=new dc.Mesh(),b=new dc.MeshBuilder(),e=new dc.Encoder();
 for(const [attr,data,dim,bits] of [[dc.POSITION,pos,3,15],[dc.NORMAL,nor,3,10],[dc.TEX_COORD,uv,2,13],[dc.COLOR,col,3,10]]){
  b.AddFloatAttributeToMesh(mesh,attr,pos.length/3,dim,new Float32Array(data));e.SetAttributeQuantization(attr,bits);
 }
 b.AddFacesToMesh(mesh,idx.length/3,new Uint32Array(idx));const arr=new dc.DracoInt8Array(),len=e.EncodeMeshToDracoBuffer(mesh,arr);
 fs.writeFileSync('assets/'+name+'.drc',Buffer.from(Array.from({length:len},(_,i)=>arr.GetValue(i))));
 console.log(name,idx.length/3,len);for(const o of [arr,e,b,mesh])dc.destroy(o);
 pos=[];nor=[];uv=[];col=[];idx=[];
}
function box(x,y,z,w,h,d,r=.003,tilt=0,tile=3,tint,rect=whole){
 const g=new RoundedBoxGeometry(w,h,d,1,r);g.rotateX(tilt);g.translate(x,y,z);part(g,tile,rect,tint);
}
function rod(a,b,r,rt=r,tint=iron,segments=12){
 const dir=V(b).sub(V(a)),g=new T.CylinderGeometry(rt,r,dir.length(),segments);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V([0,1,0]),dir.normalize()));g.translate(...V(a).lerp(V(b),.5).toArray());part(g,3,whole,tint);
}
function path(points,r,tint){
 const c=new T.CatmullRomCurve3(points.map(V),false,'centripetal');
 part(new T.TubeGeometry(c,points.length*4,r,9,false),3,whole,tint);
}
function panel(vertices,tex,coords){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(coords.flat(),2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();part(g,tex);
}
const quad=[[0,0],[1,0],[1,1],[0,1]];
// Bent steel housing: broad front and rear doors, arched side cheeks and a rolled hood.
const W=.61,R=.26,Y=.975,B=.165;
for(const side of [-1,1]){
 const x=side*W/2;
 const profile=new T.Shape();profile.moveTo(-R,B);profile.lineTo(R,B);profile.lineTo(R,Y);
 for(let i=0;i<=40;i++){const a=i*Math.PI/40;profile.lineTo(R*Math.cos(a),Y+R*Math.sin(a));}
 profile.closePath();const g=new T.ShapeGeometry(profile,40),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const u=p.getX(i),v=p.getY(i);g.attributes.uv.setXY(i,.5+u/(2*R),(v-B)/(Y+R-B));p.setXYZ(i,x,v,-side*u);
 }
 g.computeVertexNormals();part(g,1);
 const seam=[[-R,B],[-R,Y],...Array.from({length:23},(_,i)=>{const a=Math.PI*(22-i)/22;return [R*Math.cos(a),Y+R*Math.sin(a)];}),[R,B]];
 for(let j=1;j<seam.length;j++)rod([x,seam[j-1][1],seam[j-1][0]],[x,seam[j][1],seam[j][0]],.009,.009,bright,8);
}
for(let i=0;i<48;i++){
 const a=i*Math.PI/48,b=(i+1)*Math.PI/48;
 const q=(x,t)=>[x,Y+R*Math.sin(t),R*Math.cos(t)];
 panel([q(-W/2,a),q(W/2,a),q(W/2,b),q(-W/2,b)],3,[[0,i/48],[1,i/48],[1,(i+1)/48],[0,(i+1)/48]]);
}
for(const side of [-1,1]){
 const z=R*side;
 panel([[-side*W/2,B,z],[side*W/2,B,z],[side*W/2,Y,z],[-side*W/2,Y,z]],side===1?0:1,quad);
 for(const y of [B+.021,Y-.012])box(0,y,z,.609,.018,.022);
 for(const x of [-.281,.281]){
  box(x,.56,z,.017,.79,.018);
  for(let j=0;j<7;j++)rod([x,.21+j*.115,z],[x,.21+j*.115,z+side*.013],.006,.005,bright,8);
 }
}
box(0,.839,.265,.505,.032,.024,.004,0,3,iron);
box(0,.86,.275,.531,.031,.062,.012);
for(const x of [-.14,.14])rod([x,.882,.273],[x,.882,.318],.009,.009,bright);
rod([-.145,.882,.318],[.145,.882,.318],.009,.009,bright);
rod([.231,.687,.262],[.231,.687,.276],.018,.016,bright);
for(const x of [-.279,.279])for(const z of [-.232,.232]){
 box(x,.108,z,.046,.203,.047);box(x,.012,z,.096,.023,.08);
}
finish('mailbox');
// Separate eased slats retain the photographed long grain down the length of each board.
function slat(y,z,h,d,tilt,i){
 const g=new RoundedBoxGeometry(1.85,h,d,2,.009),p=g.attributes.position;
 for(let k=0;k<p.count;k++){
  const long=p.getX(k)/1.85+.5;
  const face=Math.abs(g.attributes.normal.getZ(k))>.56?p.getY(k)/h+.5:p.getZ(k)/d+.5;
  g.attributes.uv.setXY(k,.016+.968*long,(i%8+.12+.76*Math.min(1,Math.max(0,face)))/8);
 }
 g.rotateX(tilt);g.translate(0,y,z);part(g,2);
}
for(let j=0;j<5;j++)slat(.456+.013*(j/4)**2,.213-j*.098,.047,.088,0,j);
for(let j=0;j<5;j++)slat(.533+j*.093,-.213-j*.021,.079,.049,-.21,j+3);
for(const x of [-.777,.777]){
 for(const z of [-.231,.219]){
  box(x,.013,z,.112,.026,.095,.008,0,3,iron);
  path([[x,.024,z],[x,.15,z*.94],[x,.31,z*.75],[x,.414,z*.71]],.026,iron);
 }
 path([[x,.414,.24],[x,.402,.12],[x,.406,-.14],[x,.469,-.218],[x,.68,-.273],[x,.926,-.33]],.024,iron);
 path([[x,.413,.182],[x,.49,.237],[x,.61,.221],[x,.661,.16],[x,.669,-.14],[x,.683,-.245]],.024,iron);
 for(let i=0;i<5;i++){
  const y=.533+i*.093,z=-.213-i*.021;rod([x,y,z+.021],[x,y,z+.031],.010,.007,bright);
  rod([x,.478,.213-i*.098],[x,.488,.213-i*.098],.008,.006,bright);
 }
}
rod([-.78,.389,-.146],[.78,.389,-.146],.018,.018,iron);
finish('bench');
