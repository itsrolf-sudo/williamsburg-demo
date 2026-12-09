import * as T from "three";
import { random } from "./geometry.js";

export function constructionBarrel(g,m,w,x,y,z) {
  const rng=random(3204);
  const face=document.createElement("canvas");
  face.width=1024;face.height=512;
  const ctx=face.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,1024,512);
  for(let i=0;i<12000;i++){
    ctx.fillStyle="rgba(61,44,31,"+(rng()*.46)+")";
    ctx.fillRect(rng()*1024,rng()*512,1+rng()*3,1+rng()*2);
  }
  for(let i=0;i<130;i++){
    const u=rng()*1024,v=rng()*512;
    ctx.strokeStyle="rgba(67,54,39,.4)";ctx.beginPath();ctx.moveTo(u,v);
    ctx.quadraticCurveTo(u+3,v-1,u+4+rng()*19,v-rng()*7);ctx.stroke();
  }
  const map=new T.CanvasTexture(face);map.colorSpace=T.SRGBColorSpace;
  const mat=(name,color,roughness,metalness=0)=>m[name]=new T.MeshStandardMaterial({color,map,roughness,metalness});
  const orange=mat("drumPolymer",0xff681b,.53), silver=mat("drumTape",0xe8e6d8,.28,.33);
  const rubber=mat("drumFoot",0x302d28,.89), amber=mat("drumBeacon",0xffae19,.2);
  amber.emissive.setHex(0xe97d08);amber.emissiveIntensity=.62;
  const ring=(material,profile)=>g.lathe(material,x,z,profile.map(([h,r])=>[h+y,r]),64);
  ring(rubber,[[0,.345],[.01,.36],[.054,.36],[.075,.335],[.083,.254]]);
  let prev=[.073,.265];
  for(const [h,r,material] of [[.095,.273,orange],[.265,.27,orange],[.273,.273,orange],[.28,.268,orange],[.438,.262,silver],[.445,.266,orange],[.452,.262,orange],[.62,.256,orange],[.627,.26,orange],[.634,.255,orange],[.791,.249,silver],[.798,.253,orange],[.805,.249,orange],[.965,.245,orange],[.993,.224,orange],[1.011,.17,orange],[1.013,.001,orange]]){
    ring(material,[prev,[h,r]]);prev=[h,r];
  }
  const P=(u,h,d)=>[x+u,y+h,z+d];
  g.cable(orange,[P(-.17,1,0),P(-.15,1.068,0),P(-.124,1.079,0),P(.124,1.079,0),P(.15,1.068,0),P(.17,1,0)],.021,16);
  g.box(m.signalHousing,x,y+1.079,z,.125,.103,.084);
  const center=1.216;
  g.rod(m.signalHousing,P(0,center,-.025),P(0,center,.025),.093,.093,48);
  for(const side of [-1,1]){
    for(let i=0;i<48;i++){
      const point=k=>P(.086*Math.cos(k*Math.PI/24),center+.086*Math.sin(k*Math.PI/24),side*.027);
      g.tri(amber,P(0,center,side*.038),point(i*side),point((i+1)*side));
    }
    for(const r of [.03,.052,.076]){
      const ridge=Array.from({length:49},(_,i)=>P(r*Math.cos(i*Math.PI/24),center+r*Math.sin(i*Math.PI/24),side*(.038-.011*r/.086)));
      g.cable(amber,ridge,.0018,5);
    }
  }
  w.poles.push([x,z,.36]);w.contacts.push([x,z,.40,.38,.5]);
}
