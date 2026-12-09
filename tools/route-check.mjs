import {build} from 'esbuild';import fs from 'node:fs';
const source=fs.readFileSync('src/main.js','utf8');const collision=source.slice(source.indexOf('function openSpace('),source.indexOf('function go('));
await build({stdin:{contents:`
  import {addBuildings} from './buildings.js';import {addStreet} from './street.js';import {buildBridge} from './bridge.js';
  const world={blocks:[],poles:[],contacts:[],props:[],trees:[]};const g=new Proxy({},{get:()=>()=>{}});const m={};
  addBuildings(g,m,world);addStreet(g,m,world);buildBridge(g,m,world);
  ${collision}
  let x=-7.18,z=-.4;const yaw=Math.atan2(6.88,11.2);
  for(let i=0;i<36;i++){const dx=-Math.sin(yaw)*.475,dz=-Math.cos(yaw)*.475;if(openSpace(x+dx,z))x+=dx;if(openSpace(x,z+dz))z+=dz;if(i%4===0)console.log(i,x,z);}
  `,resolveDir:process.cwd()+'/src',loader:'js'},bundle:true,platform:'node',format:'cjs',outfile:'checks/route-check.cjs',logLevel:'silent'});
