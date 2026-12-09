import fs from 'node:fs';
import {build} from 'esbuild';
let s=fs.readFileSync('src/main.js','utf8');s=fs.readFileSync('tools/probe.js','utf8')+'\n'+s.replace('window.streetReady = true;','window.bake=()=>bakeProbe(renderer,scene);window.streetReady = true;');
await build({stdin:{contents:s,resolveDir:process.cwd()+'/src',loader:'js'},bundle:true,format:'iife',minify:true,target:'es2020',outfile:'build/bake.js'});
fs.writeFileSync('build/bake.html',fs.readFileSync('index.html','utf8').replace('src="app.js"','src="bake.js"'));
