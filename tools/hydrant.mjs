// Castings and separately interlocked chain links, merged into the existing instanced prop.
import * as T from 'three';
import draco from 'draco3dgltf';
import fs from 'node:fs';
const position=[], normal=[], uv=[], faces=[];
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const up=vec(0,1,0);
function append(g, cell, matrix=new T.Matrix4()){
  g.applyMatrix4(matrix);
  const base=position.length/3;
  position.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array);
  for(let i=0;i<g.attributes.uv.count;i++){
    const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i);
    uv.push((cell%2+.004+.992*u)/2,(Math.floor(cell/2)+.004+.992*v)/2);
  }
  for(const idx of g.index.array)faces.push(base+idx);
}
function transform(origin,axis){
  return new T.Matrix4().compose(origin,new T.Quaternion().setFromUnitVectors(up,axis),vec(1,1,1));
}
function casting(profile,cell,origin=vec(0,0,0),axis=up,flutes=0,segments=96){
  const g=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r,h)),segments);
  const p=g.attributes.position, rows=profile.length;
  const dist=[0];
  for(let k=1;k<rows;k++)dist[k]=dist[k-1]+Math.hypot(profile[k][0]-profile[k-1][0],profile[k][1]-profile[k-1][1]);
  for(let i=0;i<p.count;i++){
    const row=i%rows, t=Math.floor(i/rows)/segments, groove=(profile[row][2]||0)*Math.pow(.5+.5*Math.cos(2*Math.PI*flutes*t),2);
    const r=profile[row][1]+groove, a=t*2*Math.PI;
    p.setXYZ(i,r*Math.sin(a),profile[row][0],r*Math.cos(a));
    g.attributes.uv.setXY(i,t,dist[row]/dist.at(-1));
  }
  g.computeVertexNormals();
  const n=g.attributes.normal;
  for(let k=0;k<rows;k++){
    const k2=segments*rows+k,v=new T.Vector3().fromBufferAttribute(n,k).add(new T.Vector3().fromBufferAttribute(n,k2)).normalize();
    n.setXYZ(k,v.x,v.y,v.z);n.setXYZ(k2,v.x,v.y,v.z);
  }
  append(g,cell,transform(origin,axis));
}
function bolt(origin,axis,r,h,sides=6){
  const g=new T.CylinderGeometry(r,r,h,sides);
  append(g,3,transform(origin,axis));
}
casting([[0,.175],[.062,.176],[.067,.19],[.073,.193],[.102,.193],[.109,.186],[.111,.15],[.134,.145],[.147,.141,.004],[.178,.137,.008],[.724,.136,.009],[.755,.14,.005],[.774,.144],[.788,.145]],0,undefined,up,16);
casting([[.765,.14],[.766,.191],[.771,.2],[.79,.202],[.795,.211],[.805,.214],[.815,.209],[.822,.199],[.831,.196],[.837,.159],[.852,.158],[.858,.151,.002],[.879,.145,.006],[.911,.132,.008],[.946,.111,.008],[.978,.084,.006],[.996,.068,.002],[1.003,.068],[1.011,.067],[1.018,.055],[1.019,.001]],1,undefined,up,18,144);
bolt(vec(0,1.044,0),up,.033,.056,5);
for (let i=0;i<8;i++){
 const a=(i+.5)*Math.PI/4;
 for(const [r,h] of [[.174,.84],[.174,.113],[.176,.765]])bolt(vec(r*Math.sin(a),h,r*Math.cos(a)),up,.013,.016);
}
for(const [x,z,s] of [[0,1,1],[1,0,.79],[-1,0,.79]]){
 const axis=vec(x,0,z), foot=vec(x*.095,.555,z*.095);
 const profile=[[0,.097],[.03,.101],[.067,.092],[.077,.098],[.087,.099],[.09,.093],[.096,.099],[.103,.102,.002],[.128,.101,.004],[.142,.096,.003],[.151,.09],[.164,.071],[.173,.034],[.176,.024],[.177,.001]];
 casting(profile.map(([h,r,f])=>[h*s,r*s,(f||0)*s]),2,foot,axis,16);
 bolt(foot.clone().addScaledVector(axis,.191*s),axis,.025*s,.036*s,5);
}
function chain(points){
 const curve=new T.CatmullRomCurve3(points);
 const count=Math.ceil(curve.getLength()/.019);
 for(let i=0;i<=count;i++){
   const t=i/count, center=curve.getPointAt(t), tangent=curve.getTangentAt(t);
   const across=new T.Vector3().crossVectors(tangent,vec(.42,.05,1)).normalize().applyAxisAngle(tangent,i%2?1.38:.08);
   const basis=new T.Matrix4().makeBasis(across,tangent,new T.Vector3().crossVectors(across,tangent)).setPosition(center);
   const link=new T.TorusGeometry(.009,.00255,6,16);link.scale(1,1.52,1);append(link,3,basis);
 }
}
chain([vec(0,.544,.275),vec(.037,.395,.258),vec(.141,.321,.167),vec(.218,.383,.091),vec(.241,.55,0)]);
chain([vec(-.241,.548,0),vec(-.228,.412,-.017),vec(-.177,.367,-.047),vec(-.133,.411,-.054)]);
const d=await draco.createEncoderModule({}),mesh=new d.Mesh(),builder=new d.MeshBuilder(),encoder=new d.Encoder();
for(const [attr,values,dim,bits] of [[d.POSITION,position,3,15],[d.NORMAL,normal,3,10],[d.TEX_COORD,uv,2,13]]){
 builder.AddFloatAttributeToMesh(mesh,attr,position.length/3,dim,new Float32Array(values));encoder.SetAttributeQuantization(attr,bits);
}
builder.AddFacesToMesh(mesh,faces.length/3,new Uint32Array(faces));
const output=new d.DracoInt8Array(),size=encoder.EncodeMeshToDracoBuffer(mesh,output);
fs.writeFileSync('assets/hydrant.drc',Buffer.from(Array.from({length:size},(_,i)=>output.GetValue(i))));
console.log(faces.length/3,'triangles',size,'bytes');
