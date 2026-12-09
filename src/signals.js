import * as T from "three";
import {facadeFrame, rectUV} from "./geometry.js";
import signs from "./signs.json";

// Each direction has 24 seconds of green, 3 of amber and 2 of clearance.
export function phase(seconds, axis) {
  const t = (seconds + axis * 29) % 58;
  return {
    lamp: t < 24 ? 0 : t < 27 ? 1 : 2,
    crossing: t < 10 ? "walk" : t < 24 && t % 1 >= .5 ? "dark" : "hand",
  };
}

function ledFace(symbol, color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineWidth = 12;
  ctx.lineCap = ctx.lineJoin = "round";
  function stroke(points) {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const pt of points.slice(1)) ctx.lineTo(...pt);
    ctx.stroke();
  }
  if (symbol === "walk") {
    ctx.beginPath(); ctx.arc(69,22,10,0,2*Math.PI); ctx.fill();
    stroke([[60,42],[50,70],[34,106]]); stroke([[52,69],[73,83],[85,107]]);
    stroke([[60,42],[45,48],[32,66]]); stroke([[62,42],[72,58],[89,67]]);
  } else if (symbol === "hand") {
    ctx.beginPath(); ctx.ellipse(65,77,24,30,0,0,Math.PI*2); ctx.fill();
    [28,19,23,34].forEach((y,i)=>stroke([[45+12*i,72],[45+12*i,y]]));
    stroke([[49,89],[29,60]]);
  } else {ctx.beginPath(); ctx.arc(64,64,62,0,2*Math.PI); ctx.fill();}
  const mask=ctx.getImageData(0,0,128,128).data;
  ctx.fillStyle="#171917";ctx.fillRect(0,0,128,128);
  ctx.fillStyle=color;
  for(let y=2;y<128;y+=4) for(let x=2;x<128;x+=4) {
    if(mask[(y*128+x)*4+3]<100)continue;
    ctx.beginPath();ctx.arc(x,y,1.65,0,2*Math.PI);ctx.fill();
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// Fine zinc crystals and lengthwise water marks share one repeating finish.
function galvanized(base) {
  const n = 256, data = new Uint8Array(n*n*4);
  const hash = (x,y) => {
    const v = Math.sin(x*127.1+y*311.7)*43758.5453;
    return v-Math.floor(v);
  };
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const sx=x/8, sy=y/8;
    let closest=Infinity, grain=0;
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
      const i=Math.floor(sx)+dx,j=Math.floor(sy)+dy;
      const u=(i+32)%32,v=(j+32)%32;
      const d=(sx-i-hash(u,v))**2+(sy-j-hash(v,u+7))**2;
      if(d<closest){closest=d;grain=hash(u+18,v);}
    }
    const c=178+27*grain+12*hash(x,y)+6*Math.sin(2*Math.PI*x/n*13);
    data.set([c,c+1,c+2,255],(x+n*y)*4);
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const metal=base.clone();metal.color.setHex(0xd5d6d3);metal.map=map;
  metal.roughness=.48;
  return metal;
}

export function installSignals(g,m,w) {
  const mast=m.signalGalvanized=galvanized(m.zinc);
  const colors=["#24ffac","#ffb421","#ff2920"];
  const textures=colors.map(c=>ledFace("lens",c));
  const icons=["walk","hand"].map((s,i)=>ledFace(s,i?"#ff8224":"#fff8df"));
  const updates=[];
  for(const [j,low,high] of [[0,5.97,26.1],[1,-99.4,-81.1]]) {
    const controls=[0,1].map(axis=>{
      const mats=[...textures,...icons].map((tex,i)=>{
        const material=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,roughness:.34,metalness:.12,polygonOffset:true,polygonOffsetFactor:-1});
        m['junction'+j+'axis'+axis+'face'+i]=material;
        return material;
      });
      let last="";
      updates.push(time=>{
        const {lamp,crossing}=phase(time+11*j,axis);
        const key=lamp+crossing;
        if(key===last)return;
        last=key;
        mats.forEach((mat,i)=>{
          const on=i===lamp || (i===3 && crossing==="walk") || (i===4 && crossing==="hand");
          mat.emissiveIntensity=on?3.2:0;
          mat.color.setScalar(on?.75:.055);
        });
      });
      return mats;
    });
    for(const [x,z,nx,nz] of [[-8.6,low,0,1],[9.55,high,0,-1],[9.55,low,-1,0],[-8.6,high,1,0]]) {
      const P=facadeFrame(x,z,nx,nz), axis=nx?1:0;
      const arm=Math.sign(nx ? (z===low? -nx:nx) : -x*nz);
      const u=arm*3.7;
      g.lathe(mast,x,z,[[.16,.235],[.22,.235],[.31,.198],[.73,.16],[.86,.12],[6.66,.088],[6.74,.105],[6.81,.046]],24);
      for(const y of [.29,.8,1.8,2.85,3.55,4.84,6.52])
        g.lathe(mast,x,z,[[y,y<1?.2:.13],[y+.035,y<1?.2:.13]],20);
      const armPoint=t=>P(u*t,4.83+1.62*t-.55*t*t,0);
      for(let i=0;i<8;i++)g.rod(mast,armPoint(i/8),armPoint((i+1)/8),.108-i*.005,.103-i*.005,16);
      for(const t of [.10,.47,.82,.97]){
        const radius=.123-.042*t;
        g.rod(mast,armPoint(t-.009),armPoint(t+.009),radius,radius,20);
      }
      g.rod(mast,P(0,6.79,0),P(0,6.99,0),.016,.011,10);
      // Upper service cabinet, rolled door seam, clamps and drooping conduit.
      const side=-arm;
      g.beam(mast,P(side*.208,4.90,0),P(side*.208,5.56,0),.28,.23);
      g.beam(mast,P(side*.208,4.93,.145),P(side*.208,5.54,.145),.256,.025);
      g.panel(m.signs,P,side*.208-.072,5.00,side*.208+.072,5.09,.163,rectUV(...signs.electric));
      g.cable(m.fireIron,[P(side*.23,4.91,0),P(side*.235,4.73,.01),P(side*.20,4.62,.025),P(side*.14,4.61,.03),P(side*.10,4.71,.03)],.016,10);
      g.rod(mast,P(side*.108,.9,.044),P(side*.091,6.52,.044),.013,.013,10);
      for(const y of [1.04,2.85,3.55,4.84,5.55,6.52]){
        g.rod(mast,P(-.045,y,.114),P(-.045,y,.15),.023,.023,6);
      }
      for(const h of [-.14,.14])for(const d of [-.14,.14])
        g.rod(mast,P(h,.2,d),P(h,.255,d),.029,.029,6);
      g.curved(m.fireIron,P(0,6.52,0),armPoint(.83),.045,.014);
      g.rod(mast,armPoint(1),P(u,5.59,0),.063,.063,14);
      for(let i=0;i<3;i++){
        const y=4.78+i*.33;
        g.beam(m.signalHousing,P(u-.18,y,0),P(u+.18,y,0),.3,.33);
        g.rod(m.fireIron,P(u,y,.15),P(u,y,.178),.15,.148,32);
        for(const edge of [-1,1]){
          g.rod(m.signalHousing,P(u+edge*.173,y-.103,.122),P(u+edge*.173,y+.092,.122),.022,.022,12);
          g.rod(mast,P(u+edge*.158,y+.125,.15),P(u+edge*.158,y+.125,.161),.012,.012,6);
        }
        const Q=(a,b,d)=>P(u+a,y+b,d);
        for(let k=0;k<32;k++){
          const a=2*Math.PI*k/32,b=2*Math.PI*(k+1)/32;
          const pt=t=>[Math.cos(t),Math.sin(t)];
          const [ax,ay]=pt(a),[bx,by]=pt(b);
          g.tri(controls[axis][i],Q(0,0,.19),Q(ax*.139,ay*.139,.18),Q(bx*.139,by*.139,.18),[[.5,.5],[.5+ax*.5,.5+ay*.5],[.5+bx*.5,.5+by*.5]]);
        }
        for(let k=0;k<20;k++){
          const hood=(k,front)=>{const a=-.56+k*(Math.PI+1.12)/20;return Q(.155*Math.cos(a),.155*Math.sin(a),front?.31+.12*Math.sin(a):.15)};
          g.quad(m.signalHousing,hood(k,0),hood(k+1,0),hood(k+1,1),hood(k,1));
        }
      }
      for(const [a,b,direction] of [[0,z===low?1:-1,0],[x<0?1:-1,0,1]]) {
        const F=facadeFrame(x,z,a,b);
        for(const h of [2.37,2.93]){
          g.rod(m.signalHousing,F(0,h,.07),F(0,h,.32),.032,.032,12);
          g.rod(m.signalHousing,F(0,h,.32),F(0,2.65,.32),.033,.033,12);
        }
        g.beam(m.signalHousing,F(-.26,2.65,.32),F(.26,2.65,.32),.20,.51);
        g.panel(m.fireIron,F,-.237,2.43,.237,2.87,.426);
        g.panel(controls[direction][3],F,-.216,2.51,-.004,2.79,.429);
        g.panel(controls[direction][4],F,.004,2.51,.216,2.79,.429);
      }
      for(const [y,key,width] of [[3.77,axis?"south":"kent",1.01],[3.42,"oneway",.73]]){
        g.beam(mast,P(-width*.5,y,.13),P(width*.5,y,.13),.025,.22);
        g.panel(m.signs,P,-width*.5,y-.11,width*.5,y+.11,.151,rectUV(...signs[key]));
      }
      g.beam(mast,P(0,1.12,.13),P(0,1.64,.13),.23,.15);
      for(let n=0;n<5;n++)g.panel(m.fireIron,P,-.07,1.2+n*.035,.07,1.211+n*.035,.208);
      w.poles.push([x,z,.235]);
    }
  }
  const update=t=>updates.forEach(fn=>fn(t));
  update(0); return update;
}
