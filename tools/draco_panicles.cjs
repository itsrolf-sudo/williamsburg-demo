const fs=require('node:fs');
const draco=require('draco3dgltf');
(async()=>{
 const {MeshoptSimplifier:simplifier}=await import('meshoptimizer');
 const dc=await draco.createEncoderModule({});await simplifier.ready;
 const jobs=JSON.parse(fs.readFileSync('raw/meshes/panicles.json'));
 for(const [name,target] of Object.entries(jobs)){
  const dir='raw/meshes/'+name+'/';
  const read=(n,Type)=>{const b=fs.readFileSync(dir+n+'.bin');return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
  const pos=read('position',Float32Array);let idx=read('index',Uint32Array);
  if(target&&idx.length>target*3){[idx]=simplifier.simplify(idx,pos,3,target*3,.06,['Permissive','Prune']);}
  if(target&&idx.length>target*3.3){[idx]=simplifier.simplifySloppy(idx,pos,3,null,target*3,.2);}
  const [remap,count]=simplifier.compactMesh(idx);
  const mesh=new dc.Mesh(),b=new dc.MeshBuilder(),enc=new dc.Encoder();
  for(const [key,size,attr,bits] of [['position',3,dc.POSITION,14],['normal',3,dc.NORMAL,8],['uv',2,dc.TEX_COORD,12],['color',3,dc.COLOR,8]]){
   if(!fs.existsSync(dir+key+'.bin'))continue;
   const src=key==='position'?pos:read(key,Float32Array),out=new Float32Array(count*size);
   for(let i=0;i<remap.length;i++)if(remap[i]!==0xffffffff){for(let c=0;c<size;c++)out[remap[i]*size+c]=src[i*size+c];}
   b.AddFloatAttributeToMesh(mesh,attr,count,size,out);enc.SetAttributeQuantization(attr,bits);
  }
  b.AddFacesToMesh(mesh,idx.length/3,idx);enc.SetSpeedOptions(6,6);
  const arr=new dc.DracoInt8Array();const len=enc.EncodeMeshToDracoBuffer(mesh,arr);const data=Buffer.alloc(len);for(let i=0;i<len;i++)data[i]=arr.GetValue(i);
  fs.writeFileSync('assets/'+name+'.drc',data);console.log(name,idx.length/3,len);
  for(const x of [arr,enc,b,mesh])dc.destroy(x);
 }
})();
