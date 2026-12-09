import {build} from 'esbuild';import fs from 'node:fs';
const source=fs.readFileSync('src/main.js','utf8').replace('window.streetReady = true;',`window.streetReady = true;
window.sunSurvey=()=>{
 const W=72,H=230,target=new T.WebGLRenderTarget(W,H),q=new T.Scene(),cam2=new T.Camera();
 const fragment=cinema.volumeMat.fragmentShader.split("void main()")[0]+
 "void main(){vec3 ground=vec3(mix(-10.,10.,coord.x),.48,mix(-190.,20.,coord.y));float vis=visibility(ground);gl_FragColor=vec4(vis,vis,vis,1.);}";
 const sh=new T.ShaderMaterial({vertexShader:cinema.volumeMat.vertexShader,fragmentShader:fragment,uniforms:cinema.vUniforms});
 const screen=new T.Mesh(cinema.triangle.geometry,sh);screen.frustumCulled=false;q.add(screen);renderer.setRenderTarget(target);renderer.render(q,cam2);const pixels=new Uint8Array(W*H*4);renderer.readRenderTargetPixels(target,0,0,W,H,pixels);renderer.setRenderTarget(null);return Array.from(pixels.filter((v,i)=>i%4===0));
};`);
await build({stdin:{contents:source,resolveDir:process.cwd()+'/src'},bundle:true,minify:true,outfile:'build/survey.js'});fs.writeFileSync('build/survey.html',fs.readFileSync('index.html','utf8').replace('src="app.js"','src="survey.js"'));
