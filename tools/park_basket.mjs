import * as T from 'three';
import draco from 'draco3dgltf';
import fs from 'node:fs';
const positions=[],uv=[],normal=[],indices=[];
function append(g,cell){
  const offset=positions.length/3;
  for(const x of g.attributes.position.array)positions.push(x);
  for(const x of g.attributes.normal.array)normal.push(x);
  for(let i=0;i<g.attributes.uv.count;i++){
    uv.push((cell%4+.006+.988*g.attributes.uv.getX(i))/4,(Math.floor(cell/4)+.006+.988*g.attributes.uv.getY(i))/2);
  }
  for(const x of g.index?.array??Array.from({length:g.attributes.position.count},(_,i)=>i))indices.push(offset+x);
}
function shell(rings,mat){append(new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),80),mat);}
shell([[0,.236],[.008,.249],[.039,.25],[.045,.241],[.076,.24],[.084,.248]],0);
shell([[.702,.277],[.709,.29],[.722,.29],[.727,.281],[.859,.292],[.865,.302],[.882,.303],[.888,.284],[.882,.268],[.858,.269]],0);
function strip(y0,y1,a0,a1,b0,b1,cell,radius,steps){
 const p=[],n=[],u=[],idx=[];
 const across=Math.max(1, Math.ceil(Math.abs(b0-a0)/.08));
 for(let i=0;i<=steps;i++){
   const t=i/steps,y=y0+(y1-y0)*t,r=radius(y);
   for(let j=0;j<=across;j++){
     const v=j/across, left=a0+(a1-a0)*t,right=b0+(b1-b0)*t;
     const a=left+(right-left)*v;
     p.push(r*Math.sin(a),y,r*Math.cos(a));n.push(Math.sin(a),0,Math.cos(a));u.push(v,t);
     if(i&&j){const k=i*(across+1)+j;idx.push(k-across-2,k-across-1,k-1,k-across-1,k,k-1);}
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);append(g,cell);
}
const r=y=>.236+.055*y;
for(let k=0;k<42;k++)for(const slope of [-1,1]){
 const a=k*Math.PI/21,b=a+slope*1.36;strip(.056,.725,a,b,a+.021,b+.021,0,r,21);
}
for(let i=0;i<5;i++){
 const a=i*2*Math.PI/5;
 strip(.046,.72,a-.048,a-.048,a+.048,a+.048,0,y=>r(y)+.003,3);
}
for(let i=0;i<3;i++){
 const a=i*2*Math.PI/3; // Curved plaques face outward and follow the barrel taper.
 strip(.344,.678,a-.53,a-.53,a+.53,a+.53,1,y=>r(y)+.006,7);
 strip(.746,.855,a-.35,a-.35,a+.35,a+.35,2,y=>.288+(y-.727)*.082,7);
}
// Bag liner folds catch light independently around the lip.
const liner=new T.LatheGeometry([[.012,.46],[.218,.53],[.252,.70],[.267,.845],[.284,.884],[.302,.876],[.3,.826]].map(v=>new T.Vector2(...v)),96);
const lp=liner.attributes.position;
for(let i=0;i<lp.count;i++){
 const a=Math.floor(i/7)*2*Math.PI/96,h=lp.getY(i),f=1+.019*Math.sin(a*17+h*13)+.011*Math.sin(31*a-h*9);
 lp.setXYZ(i,lp.getX(i)*f,h+.008*Math.cos(17*a)+.006*Math.sin(9*a+.5),lp.getZ(i)*f);
}
liner.computeVertexNormals();append(liner,3);
let seed=97;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<10;i++){
 const a=i*2.4,r=Math.sqrt(random())*.17;
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;
 for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j),f=.82+.18*Math.sin(x*15+z*10+y*8);
   p.setXYZ(j,x*f,y*f,z*f);
 }
 g.computeVertexNormals();g.scale(.089+random()*.04,.062+random()*.05,.071+random()*.034);g.rotateY(a);g.translate(Math.cos(a)*r,.773+.056*random(),Math.sin(a)*r);
 append(g,[3,4,3,5][i%4]);
}
const cup=new T.CylinderGeometry(.043,.029,.112,26);cup.rotateZ(.74);cup.translate(.09,.89,-.08);append(cup,7);
const can=new T.CylinderGeometry(.031,.034,.104,20);can.scale(1,.88,.75);can.rotateX(1.12);can.translate(-.127,.89,.063);append(can,6);
const canEnd=new T.CylinderGeometry(.031,.031,.0025,24);
canEnd.translate(0,.046,0);canEnd.rotateX(1.12);canEnd.translate(-.127,.89,.063);append(canEnd,5);
const carton=new T.BoxGeometry(.112,.093,.149);
carton.rotateZ(-.19);carton.rotateY(.62);carton.translate(-.012,.846,-.102);append(carton,4);
for(const side of [-1,1]){
 const flap=new T.BoxGeometry(.061,.002,.148);flap.rotateZ(side*.48);
 flap.translate(side*.027,.897,0);flap.rotateY(.62);flap.translate(-.012,0,-.102);append(flap,4);
}

const lid=new T.TorusGeometry(.043,.0028,6,28);lid.rotateX(Math.PI/2);lid.translate(0,.056,0);lid.rotateZ(.74);lid.translate(.09,.89,-.08);append(lid,7);
const d=await draco.createEncoderModule({}),mesh=new d.Mesh(),builder=new d.MeshBuilder(),enc=new d.Encoder();
for(const [attr,dim,arr,bits] of [[d.POSITION,3,positions,15],[d.NORMAL,3,normal,10],[d.TEX_COORD,2,uv,13]]){
 builder.AddFloatAttributeToMesh(mesh,attr,positions.length/3,dim,new Float32Array(arr));enc.SetAttributeQuantization(attr,bits);
}
builder.AddFacesToMesh(mesh,indices.length/3,new Uint32Array(indices));const output=new d.DracoInt8Array();const len=enc.EncodeMeshToDracoBuffer(mesh,output);
fs.writeFileSync('assets/bin.drc',Buffer.from(Array.from({length:len},(_,i)=>output.GetValue(i))));console.log(indices.length/3,len);
