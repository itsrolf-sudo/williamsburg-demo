import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import {build} from 'esbuild';
import draco from 'draco3dgltf';

// Read the same measured window runs used by the base architecture.
const code=fs.readFileSync('src/buildings.js','utf8').replace('    body(P, w, h, depth, tint, hero);',
 '    globalThis.recordElevation({x,z,nx,nz,P,w,h,s,serial,hero});return;');
const bundled=await build({stdin:{contents:code+'\nexport {GeometryBatches} from "./geometry.js";',resolveDir:path.resolve('src')},bundle:true,format:'esm',platform:'node',write:false});
const {addBuildings,GeometryBatches}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
const blank=new Proxy({},{get:()=>()=>{}}),m={id:0}, cells=new Map();
globalThis.recordElevation=({x,z,nx,nz,P,w,h,s,serial,hero})=>{
  const key=Math.floor(x/28)+'_'+Math.floor(z/34);
  let cell=cells.get(key);if(!cell){cell=new GeometryBatches(null);cells.set(key,cell);}
  const beam=(a,b,width,depth,tint)=>cell.beam(m,P(...a),P(...b),width,depth,tint);
  const zinc=[.75,.78,.76],oxide=[.43,.31,.245],iron=[.31,.32,.32];
  // Small pressed drip edges turn down across the masonry sills. Perimeter corner straps
  // and collared leaders pick up the low sun at a grazing angle.
  for(const [left,right] of s.xs)for(const [top,bottom] of s.ys){
    const l=(left-.5)*w,r=(right-.5)*w,y=.165+(1-bottom)*h;
    beam([l-.07,y-.028,.165],[r+.07,y-.028,.165],.033,.071,zinc);
    if(serial%3!==1){
      const up=.165+(1-top)*h;
      for(const a of [l+.031,r-.031])beam([a,y+.035,-.069],[a,up-.03,-.069],.043,.047,iron);
      beam([l+.028,(up+y)*.5,-.058],[r-.028,(up+y)*.5,-.058],.037,.047,iron);
    }
  }
  if(serial%4!==1){
    const u=(serial%2?-.47:.47)*w;
    const a=P(u,.41,.11),b=P(u,h-.14,.11);
    cell.rod(m,a,b,.064,.059,10,oxide);
    for(let yy=.7;yy<h-.2;yy+=2.07){
      cell.rod(m,P(u,yy,.11),P(u,yy+.058,.11),.076,.075,10,zinc);
      beam([u-.15,yy+.015,.035],[u+.15,yy+.015,.035],.057,.026,iron);
    }
    cell.rod(m,P(u,.41,.11),P(u,.31,.23),.067,.064,10,oxide);
  }
  for(let u=-w*.48;u<w*.48;u+=.47+(serial%3)*.031){
    beam([u,h-.295,.095],[u,h-.083,.19],.095,.116,oxide);
  }
};
addBuildings(blank,blank,{blocks:[],poles:[]});
const enc=await draco.createEncoderModule(),manifest=[];
fs.mkdirSync('assets/details',{recursive:true});
for(const [key,c] of cells){
 const pos=[],nor=[],uv=[],color=[],idx=[];
 for(const b of c.buffers.values()){
   const offset=pos.length/3;
   for(const [out,arr] of [[pos,b.pos],[nor,b.nor],[uv,b.uv],[color,b.col]])for(const v of arr)out.push(v);
   for(const index of b.idx)idx.push(index+offset);
 }
 const box=new T.Box3().setFromArray(pos),center=box.getCenter(new T.Vector3()),extent=box.getSize(new T.Vector3());
 for(let i=0;i<pos.length;i+=3){pos[i]-=center.x;pos[i+1]-=center.y;pos[i+2]-=center.z;}
 const mesh=new enc.Mesh(),builder=new enc.MeshBuilder(),encoder=new enc.Encoder(),out=new enc.DracoInt8Array();
 for(const [type,arr,n,bits] of [[enc.POSITION,pos,3,16],[enc.NORMAL,nor,3,9],[enc.TEX_COORD,uv,2,12],[enc.COLOR,color,3,8]]){
  builder.AddFloatAttributeToMesh(mesh,type,pos.length/3,n,new Float32Array(arr));encoder.SetAttributeQuantization(type,bits);
 }
 builder.AddFacesToMesh(mesh,idx.length/3,new Uint32Array(idx));
 const bytes=encoder.EncodeMeshToDracoBuffer(mesh,out);
 fs.writeFileSync('assets/details/'+key+'.drc',Buffer.from(Array.from({length:bytes},(_,i)=>out.GetValue(i))));
 manifest.push({key,center:center.toArray().map(v=>+v.toFixed(4)),radius:+(Math.hypot(extent.x,extent.z)/2).toFixed(2)});
 for(const v of [out,encoder,builder,mesh])enc.destroy(v);
}
fs.writeFileSync('src/detail-tiles.json',JSON.stringify(manifest));
console.log(manifest.length+' measured facade tiles');
