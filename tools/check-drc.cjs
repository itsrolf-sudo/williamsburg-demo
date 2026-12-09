const fs=require('fs'),draco=require('draco3dgltf');
(async()=>{const d=await draco.createDecoderModule({}),dec=new d.Decoder();
for(const n of ['tree0wood0','tree0wood1','tree0wood2','tree1wood0','tree0leaf0','grass','hydrant']){
 const buf=new d.DecoderBuffer(),data=new Int8Array(fs.readFileSync('assets/'+n+'.drc'));buf.Init(data,data.length);const mesh=new d.Mesh();dec.DecodeBufferToMesh(buf,mesh);
 const a=dec.GetAttribute(mesh,dec.GetAttributeId(mesh,d.POSITION)),pos=new d.DracoFloat32Array();dec.GetAttributeFloatForAllPoints(mesh,a,pos);
 let edges=[],maxY=-100,minY=100;const fa=new d.DracoInt32Array();
 for(let i=0;i<mesh.num_faces();i++){dec.GetFaceFromMesh(mesh,i,fa);let p=[];for(let j=0;j<3;j++){let id=fa.GetValue(j);p.push([0,1,2].map(k=>pos.GetValue(id*3+k)));minY=Math.min(minY,p[j][1]);maxY=Math.max(maxY,p[j][1]);}let e=0;for(let j=0;j<3;j++)e=Math.max(e,Math.hypot(...p[j].map((v,k)=>v-p[(j+1)%3][k])));edges.push(e);}
 edges.sort((a,b)=>a-b);console.log(n,mesh.num_faces(),[.5,.90,.99,.999,1].map(t=>edges[Math.floor(t*(edges.length-1))].toFixed(2)),minY,maxY);
}})()
