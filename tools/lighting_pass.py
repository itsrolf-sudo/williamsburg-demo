from pathlib import Path
p=Path('src/render.js');s=p.read_text().replace('vec2(uv.x+.0034,uv.y-.0086)','uv').replace('vec3(.78,.88,1.025)','vec3(.94,.98,1.02)').replace('0xb1b4b8, 0.00195','0xb7babf, 0.00166').replace('0xc2d5ed, 0xb79274, 1.09','0xb8d2fa, 0xb68e71, 1.04').replace('0xffcf98','0xffcd93').replace('lightIntensity: 4.05','lightIntensity: 4.3')
a=s.index('  float limit=');b=s.index('\n}',a)
s=s[:a]+'''  float limit=min(distanceToSurface,238.);float stepSize=limit/nSamples;
  float seed=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  float phase=.055+.945*pow(max(0.,dot(ray,sun)),13.);
  float scattering=0., trans=1.;
  for(int i=0;i<56;i++){
    if(float(i)>=nSamples)break;
    vec3 p=eye+ray*((float(i)+.35+.30*seed)*stepSize);
    float h=max(0.,p.y);
    float ground=exp(-h*.112);
    vec2 cell=p.xz*vec2(.030,.010)+vec2(0.,1.);
    float valley=exp(-dot(cell,cell));
    // Project cloud openings down the incident solar direction into the street canyon.
    vec2 footprint=p.xz-h*sun.xz/sun.y;
    vec2 a=(footprint-vec2(-2.,-74.))/vec2(1.75+.028*h,11.0);
    vec2 b=(footprint-vec2(3.4,-119.))/vec2(2.7+.027*h,14.0);
    vec2 c=(footprint-vec2(-4.8,-35.))/vec2(.98+.024*h,6.2);
    float openings=exp(-dot(a,a))+.70*exp(-dot(b,b))+.39*exp(-dot(c,c));
    float air=.89+.11*sin(p.z*.082+p.x*.23)*sin(h*.17-p.x*.12);
    float sigma=air*(.00020+.00215*ground+.0029*valley*exp(-h*.060));
    float extinction=exp(-sigma*stepSize);
    float vis=visibility(p);
    if(nSamples>23.&&h<33.)vis=.54*vis+.23*visibility(p+vec3(.21,.04,.13))+.23*visibility(p-vec3(.21,.04,.13));
    scattering+=trans*(1.-extinction)*vis*(.31+4.9*openings*exp(-h*.039))*phase;
    trans*=extinction;
  }
  gl_FragColor=vec4(scattering,log2(1.+distanceToSurface)/11.,trans,1.);'''+s[b:]
s=s.replace('float target=log2(1.+z)/11.,scat=0.,total=0.;','float target=log2(1.+z)/11.,scat=0.,total=0.,trans=0.;').replace('vec2 v=texture2D(volumeTex,coord+off).rg;','vec3 v=texture2D(volumeTex,coord+off).rgb;').replace('scat+=v.r*weight;total+=weight;','scat+=v.r*weight;trans+=v.b*weight;total+=weight;').replace('col+=vec3(1.13,.75,.39)*scat;','''col*=mix(1.,trans/max(.001,total),d<.99999?.59:.09);
  col+=vec3(1.43,.82,.37)*scat;
  col*=mix(vec3(.94,.982,1.068),vec3(1.015,1.,.985),smoothstep(.035,.42,sceneLuma(col)));''').replace('quality === 0 ? 12 : quality === 1 ? 20 : 30','quality === 0 ? 18 : quality === 1 ? 32 : 52')
p.write_text(s)
