import { StreetReflection } from "./rain.js";
import * as T from "three";
import { CSM } from "three/examples/jsm/csm/CSM.js";
import { sunDirection, clockUniform } from "./materials.js";

const vertex = `varying vec2 coord;void main(){coord=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const cloudField = `uniform sampler2D cloudTransmission;
float solarTransmission(vec2 footprint){
  vec2 uv=.5+footprint*vec2(1.,-1.)/2304.;
  return texture2D(cloudTransmission,clamp(uv,.001,.999)).r;
}`;
const cloudLight =
  cloudField +
  `
float solarOpenings(vec3 p,vec3 lightDir){float h=max(p.y,0.);
    vec2 footprint=p.xz-h*lightDir.xz/lightDir.y;
    vec2 a=(footprint-vec2(-1.1,-38.))/vec2(1.26+.044*h,6.4);
    vec2 b=(footprint-vec2(-.55,-103.))/vec2(2.08+.050*h,11.5);
    vec2 c=(footprint-vec2(-6.32,-68.))/vec2(1.12+.017*h,7.2);
    vec2 crossA=(footprint-vec2(32.,14.8))/vec2(5.2+.04*h,3.9);
    vec2 crossB=(footprint-vec2(-28.,-89.))/vec2(3.1,5.7);
    vec2 nearGap=(footprint-vec2(2.75,-16.8))/vec2(1.59+.038*h,5.8);
    vec2 leftGap=(footprint-vec2(-6.3,-33.))/vec2(2.15+.025*h,4.9);
    vec2 middleGap=(footprint-vec2(-2.2,-59.))/vec2(1.42+.024*h,7.1);
    float broad=.62*exp(-dot(nearGap,nearGap))+.91*exp(-dot(a,a))+.85*exp(-dot(b,b))+
      .67*exp(-dot(c,c))+.65*exp(-dot(crossA,crossA))+.58*exp(-dot(crossB,crossB))+
      .85*exp(-dot(leftGap,leftGap))+.63*exp(-dot(middleGap,middleGap));
    // Substructure in the cloud openings is anchored to the solar projection.
    float cloud=.79+.13*sin(footprint.x*.69+footprint.y*.18)+.08*sin(footprint.x*1.43-footprint.y*.25);
    return broad*cloud*(.58+.51*solarTransmission(footprint));
}`;
const volume = `
#include <packing>
varying vec2 coord;uniform sampler2D depthTex;uniform sampler2D shadowNear;uniform sampler2D shadowFar;
uniform mat4 lightNear;uniform mat4 lightFar;uniform mat4 invP;uniform mat4 world;uniform vec3 eye;uniform vec3 sun;
uniform vec2 sunUV;uniform float sunOn;uniform float nSamples;uniform vec2 vSize;uniform float airTime;
${cloudLight}
float shadowAt(sampler2D depthMap,vec3 q,float bias){
  vec2 size=vec2(textureSize(depthMap,0));
  vec2 cell=q.xy*size-.5,f=fract(cell),base=(floor(cell)+.5)/size;
  vec2 texel=1./size;
  float z=q.z-bias;
  float a=step(z,unpackRGBAToDepth(texture2D(depthMap,base)));
  float b=step(z,unpackRGBAToDepth(texture2D(depthMap,base+vec2(texel.x,0.))));
  float c=step(z,unpackRGBAToDepth(texture2D(depthMap,base+vec2(0.,texel.y))));
  float d=step(z,unpackRGBAToDepth(texture2D(depthMap,base+texel)));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float visibility(vec3 point){
  vec3 q=(lightNear*vec4(point,1.)).xyz;
  float margin=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
  if(margin>.037&&q.z>.001&&q.z<.999)return shadowAt(shadowNear,q,.00019);
  vec3 f=(lightFar*vec4(point,1.)).xyz;
  float farLight=.84;
  if(all(greaterThan(f,vec3(.001)))&&all(lessThan(f,vec3(.999))))farLight=shadowAt(shadowFar,f,.00032);
  if(margin>.001&&q.z>.001&&q.z<.999)
    return mix(farLight,shadowAt(shadowNear,q,.00019),smoothstep(.001,.037,margin));
  return farLight;
}
// Clip each warm drain plume against the opaque hit. March only where this ray
// intersects the local plume, so distant air receives no additional noise lookups.
float cellHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vaporNoise(vec3 p){
  vec3 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(cellHash(c),cellHash(c+vec3(1,0,0)),f.x),
    mix(cellHash(c+vec3(0,1,0)),cellHash(c+vec3(1,1,0)),f.x),f.y),
    mix(mix(cellHash(c+vec3(0,0,1)),cellHash(c+vec3(1,0,1)),f.x),
    mix(cellHash(c+vec3(0,1,1)),cellHash(c+vec3(1,1,1)),f.x),f.y),f.z);
}
vec2 steam(vec3 ray,float limit,vec2 source,float height,float seed){
  vec3 center=vec3(source.x+.22*height,.08+height*.5,source.y);
  vec3 axes=height*vec3(.64,.53,.37),o=(eye-center)/axes,d=ray/axes;
  float aa=dot(d,d),bb=dot(o,d),disc=bb*bb-aa*(dot(o,o)-1.);
  if(disc<=0.)return vec2(0.);
  float root=sqrt(disc),lo=max(0.,(-bb-root)/aa),hi=min(limit,(-bb+root)/aa);
  if(hi<=lo)return vec2(0.);
  float amount=0.;vec3 p;
  for(int k=0;k<7;k++){
    p=eye+ray*mix(lo,hi,(float(k)+.5)/7.);
    float y=(p.y-.04)/height;
    vec2 trail=vec2(y*height*.38+.081*sin(y*7.-airTime*.69+seed),.065*sin(y*9.+seed+airTime*.47));
    vec2 q=(p.xz-source-trail)/(.095+height*.22*y);
    vec3 v=vec3((p.xz-source)*4.,y*3.3-airTime*.69+seed);
    float curls=.68*vaporNoise(v)+.32*vaporNoise(v*2.21+1.92);
    amount+=exp(-dot(q,q)*1.3)*smoothstep(.18,.7,curls)*smoothstep(.0,.1,y)*(1.-smoothstep(.33,1.,y));
  }
  float od=.64*amount*(hi-lo)/7.;
  return vec2(od,od*(.28+.73*visibility(eye+ray*((lo+hi)*.5))));
}
void main(){
  float depth=texture2D(depthTex,coord).x;
  vec4 vp=invP*vec4(coord*2.-1.,depth*2.-1.,1.);vp/=vp.w;
  vec3 endpoint=(world*vp).xyz;vec3 ray=endpoint-eye;float distanceToSurface=length(ray);ray/=max(.001,distanceToSurface);
  float limit=min(distanceToSurface,238.);
  float localSamples=clamp(ceil(limit/max(.78,61./nSamples)),6.,nSamples);
  float invCount=1./localSamples;
  float seed=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  float mu=clamp(dot(ray,sun),-1.,1.);
  float phase=.10+.90*pow(.1225/max(.1225,1.4225-1.3*mu),.92);
  float scattering=0., trans=1.;
  for(int i=0;i<76;i++){
    if(float(i)>=localSamples)break;
    float t0=float(i)*invCount,t1=t0+invCount;
    float begin=limit*t0*(.48+.52*t0),end=limit*t1*(.48+.52*t1);
    float stepSize=end-begin;
    vec3 p=eye+ray*mix(begin,end,.24+.52*seed);
    float h=max(0.,p.y);
    float ground=exp(-h*.112);
    vec2 cell=p.xz*vec2(.030,.010)+vec2(0.,1.);
    float valley=exp(-dot(cell,cell));
    // Project cloud openings down the incident solar direction into the street canyon.
    float openings=solarOpenings(p,sun);
    float air=.92+.12*sin(p.z*.065+p.x*.12)*sin(h*.18-p.x*.13);
    float suspended=exp(-pow(abs(h-4.2)*.195,2.))*(.65+.35*sin(p.z*.079+p.x*.11));
    air*=.90+.30*suspended;
    float sigma=air*(.00020+.00215*ground+.0029*valley*exp(-h*.060));
    float extinction=exp(-sigma*stepSize);
    float vis=visibility(p);

    scattering+=trans*(1.-extinction)*vis*(.41+16.3*openings*exp(-h*.022))*phase;
    trans*=extinction;
  }
  vec2 vapor=steam(ray,limit,vec2(-2.65,15.6),1.32,4.)+steam(ray,limit,vec2(21.9,7.61),1.07,9.)
             +steam(ray,limit,vec2(1.3,-32.2),1.68,13.)+steam(ray,limit,vec2(-21.5,-97.7),1.35,23.);
  scattering+=vapor.y*(.43+.38*phase);
  trans*=exp(-vapor.x);
  gl_FragColor=vec4(scattering,log2(1.+max(0.,-vp.z))/11.,trans,1.);
}`;
const compose = `
varying vec2 coord;uniform sampler2D sceneTex;uniform sampler2D depthTex;uniform sampler2D volumeTex;uniform sampler2D glareTex;
uniform vec2 texel;uniform vec2 volTexel;uniform float nearClip;uniform float farClip;uniform float exposure;uniform sampler2D meterTex;uniform vec2 sunUV;uniform float film;
float zDistance(float d){return nearClip*farClip/(farClip-d*(farClip-nearClip));}
vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float sceneLuma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
vec3 gammaSRGB(vec3 x){return mix(12.92*x,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(vec3(.0031308),x));}
void main(){
  vec3 col=texture2D(sceneTex,coord).rgb;float d=texture2D(depthTex,coord).r;float z=zDistance(d);
  // Subpixel edges use a directional reconstruction. Flat texture detail stays intact.
  vec3 n=texture2D(sceneTex,coord+vec2(0.,texel.y)).rgb,s=texture2D(sceneTex,coord-vec2(0.,texel.y)).rgb;
  vec3 e=texture2D(sceneTex,coord+vec2(texel.x,0.)).rgb,w=texture2D(sceneTex,coord-vec2(texel.x,0.)).rgb;
  float a=sceneLuma(n),b=sceneLuma(s),c=sceneLuma(e),f=sceneLuma(w),y=sceneLuma(col);
  float v=max(max(a,b),max(c,f))-min(min(a,b),min(c,f));
  if(v>max(.016,.23*y)){vec2 dir=normalize(vec2(a-b,f-c)+.000001)*texel*.37;
    col=mix(col,(texture2D(sceneTex,coord-dir).rgb+texture2D(sceneTex,coord+dir).rgb)*.5,.51);}
  if(d<.9999 && v<max(.010,.16*y)){
    vec3 micro=col-(n+s+e+w)*.25;
    col+=clamp(micro,-.038*col,.038*col)*.46;
  }
  float ao=0.;
  for(int k=0;k<6;k++){
    float ang=float(k)*1.047198+.32;vec2 stepUV=vec2(cos(ang),sin(ang))*texel*clamp(48./max(z,1.),1.8,9.);
    float other=zDistance(texture2D(depthTex,coord+stepUV).r);
    float diff=z-other;ao+=smoothstep(.018,.17,diff)*(1.-smoothstep(.26,1.15,diff));
  }
  col*=1.-.20*ao/6.;
  float target=log2(1.+z)/11.,scat=0.,total=0.,trans=0.;
  vec2 grid=coord/volTexel-.5, fgrid=fract(grid);
  for(int i=0;i<4;i++){
    vec2 corner=vec2(float(i-2*(i/2)),float(i/2));
    vec3 tap=texture2D(volumeTex,(floor(grid)+corner+.5)*volTexel).rgb;
    vec2 wxy=mix(1.-fgrid,fgrid,corner);
    float weight=wxy.x*wxy.y*(.0004+exp(-90.*abs(target-tap.g)));
    scat+=tap.r*weight;trans+=tap.b*weight;total+=weight;
  }
  scat/=max(.00001,total);
  col*=mix(1.,trans/max(.00001,total),d<.99999?.59:.09);
  col+=vec3(1.45,.85,.39)*scat;
  col*=mix(vec3(.975,.987,1.03),vec3(1.015,1.,.985),smoothstep(.035,.42,sceneLuma(col)));
  vec3 glare=textureLod(glareTex,coord,1.25).rgb*.50+textureLod(glareTex,coord,2.65).rgb*.35+textureLod(glareTex,coord,4.15).rgb*.15;
  col+=.048*(glare-min(max(col-.95,0.),vec3(5.)));
  float gain=2.*texture2D(meterTex,vec2(.5)).r;
  vec3 exposed=max(col,0.)*exposure*gain;
  float peak=max(max(exposed.r,exposed.g),exposed.b);
  float warmShoulder=smoothstep(.21,.70,(col.r-col.b)/max(.1,col.r))*smoothstep(.64,3.,sceneLuma(col));
  vec3 mapped=tone(exposed);
  vec3 chroma=exposed/max(peak,.001);
  vec3 shoulder=tone(vec3(peak))*mix(chroma,vec3(1.),.27);
  col=mix(mapped,shoulder,.26*warmShoulder);
  float vignette=dot(coord-.5,coord-.5);col*=1.-.112*vignette;
  col=gammaSRGB(col);float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(clamp(col+grain*.0032,0.,1.),1.);
}`;

export function makeSky(scene, tex, transmission) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      skyMap: { value: tex },
      sun: { value: sunDirection },
      cloudTransmission: { value: transmission },
    },
    vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}`,
    fragmentShader: `varying vec3 dir;uniform sampler2D skyMap;uniform vec3 sun;
      ${cloudField}
      vec3 untone(vec3 y){y=clamp(y,0.,.998);vec3 a=2.51-2.43*y,b=.03-.59*y;return (-b+sqrt(max(vec3(0.),b*b+4.*a*.14*y)))/(2.*a);}
      void main(){vec3 d=normalize(dir);vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(d.y)*.31830989+.5);
      vec3 c=untone(texture2D(skyMap,uv).rgb);
      c*=mix(vec3(1.),vec3(.94,.98,1.02),smoothstep(.045,.63,d.y));
      float t=dot(d,sun);
      float lum=dot(c,vec3(.213,.715,.072));
      float west=exp(-max(0.,1.-t)*16.);
      c*=mix(.77,1.055,smoothstep(.12,.78,lum));
      float rim=smoothstep(.22,.85,lum)*west;
      c*=mix(vec3(.91,.945,1.),vec3(1.12,1.06,1.),rim);
      c+=vec3(.33,.20,.084)*rim;
      c+=vec3(1.,.76,.41)*(.62*exp(-max(0.,1.-t)*390.)+4.9*smoothstep(.99997,.999994,t));
      // Integrate light beneath the mapped cloud deck. The same incoming light
      // is visible in the reflected sky when the planar camera looks upward.
      if(d.y>.008 && t>.67){
        float nearAir=clamp((29.-cameraPosition.y)/d.y,0.,1450.);
        float farAir=clamp((247.-cameraPosition.y)/d.y,nearAir,1450.);
        float stepLen=(farAir-nearAir)/28.;
        float opticalDepth=0.,inscatter=0.;
        for(int k=0;k<28;k++){
          vec3 p=cameraPosition+d*(nearAir+(float(k)+.5)*stepLen);
          float sigma=.00056*exp(-max(0.,p.y-30.)/130.);
          float tau=sigma*stepLen;
          vec2 fp=p.xz-p.y*sun.xz/sun.y;
          float light=texture2D(cloudTransmission,clamp(.5+fp*vec2(1.,-1.)/2304.,.001,.999)).g;
          inscatter+=exp(-opticalDepth)*(1.-exp(-tau))*light;
          opticalDepth+=tau;
        }
        float phase=.145+.855*pow(.058/max(.058,1.5776-1.52*t),1.22);
        c=c*exp(-opticalDepth*.37)+vec3(4.85,3.52,1.96)*inscatter*phase;
      }
      gl_FragColor=vec4(c,1.);}`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(1, 64, 32), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);
}
export function setupLight(scene, camera, materials, software, transmission) {
  // For the orthographic sun maps, blocker-to-receiver separation determines the solar penumbra.
  const softStart = "#elif defined( SHADOWMAP_TYPE_PCF_SOFT )",
    softEnd = "#elif defined( SHADOWMAP_TYPE_VSM )";
  const text = T.ShaderChunk.shadowmap_pars_fragment,
    begin = text.indexOf(softStart),
    end = text.indexOf(softEnd, begin);
  if (begin >= 0 && end > begin)
    T.ShaderChunk.shadowmap_pars_fragment =
      text.slice(0, begin) +
      softStart +
      `
    vec2 texel=1./shadowMapSize;
    float depthSum=0.,blockers=0.;
    for(int k=0;k<10;k++){
      float a=float(k)*2.399963;
      vec2 off=vec2(cos(a),sin(a))*sqrt(float(k)/9.)*5.7*texel;
      float depth=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+off));
      float blocked=step(depth+.00009,shadowCoord.z);
      depthSum+=depth*blocked;
      blockers+=blocked;
    }
    float separation=max(0.,shadowCoord.z-depthSum/max(1.,blockers));
    float radius=blockers>.0?clamp(separation*shadowRadius,texel.x*.65,texel.x*19.):texel.x*.65;
    if(radius<texel.x*1.17){
      // Subtexel PCF keeps shoe, handrail and cable contacts attached as the camera moves.
      vec2 grid=shadowCoord.xy*shadowMapSize-.5, f=fract(grid), p=(floor(grid)+.5)*texel;
      shadow=mix(mix(texture2DCompare(shadowMap,p,shadowCoord.z),
                     texture2DCompare(shadowMap,p+vec2(texel.x,0.),shadowCoord.z),f.x),
                 mix(texture2DCompare(shadowMap,p+vec2(0.,texel.y),shadowCoord.z),
                     texture2DCompare(shadowMap,p+texel,shadowCoord.z),f.x),f.y);
    }else{
      shadow=0.;int samples=shadowMapSize.x>=2048.?24:12;
      for(int k=0;k<24;k++){
        if(k>=samples)break;
        float a=float(k)*2.399963+.37;
        vec2 off=vec2(cos(a),sin(a))*sqrt((float(k)+.5)/float(samples))*radius;
        shadow+=texture2DCompare(shadowMap,shadowCoord.xy+off,shadowCoord.z);
      }
      shadow/=float(samples);
    }
  ` +
      text.slice(end);
  const csm = new CSM({
    camera,
    parent: scene,
    cascades: 2,
    maxFar: 292,
    mode: "custom",
    customSplitsCallback: (n, near, far, arr) => arr.push(55 / far, 1),
    shadowMapSize: software ? 1536 : 3072,
    lightDirection: sunDirection.clone().negate(),
    lightIntensity: 5.0,
    shadowBias: -0.00014,
    lightNear: 1,
    lightFar: 620,
    lightMargin: 160,
  });
  csm.fade = true;
  csm.updateFrustums();
  csm.lights.forEach((light, i) => {
    light.color.set(0xffca96);
    light.shadow.normalBias = i === 0 ? 0.014 : 0.048;
    light.shadow.radius =
      (Math.tan(0.0052) *
        (light.shadow.camera.far - light.shadow.camera.near)) /
      (light.shadow.camera.right - light.shadow.camera.left);
    const dim = (software ? 1024 : 2048) * (i === 0 ? 1.5 : 1);
    light.shadow.mapSize.set(dim, dim);
  });
  const seen = new Set();
  for (const material of Object.values(materials)) {
    if (!material.isMeshStandardMaterial || seen.has(material)) continue;
    seen.add(material);
    const previous = material.onBeforeCompile;
    csm.setupMaterial(material);
    const setup = material.onBeforeCompile;
    material.onBeforeCompile = function (s, r) {
      setup.call(this, s, r);
      previous.call(this, s, r);
      s.uniforms.cloudTransmission = { value: transmission };
      s.uniforms.sunForClouds = { value: sunDirection };
      s.vertexShader = "varying vec3 sunReceiver;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 receiver=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          receiver=instanceMatrix*receiver;
        #endif
        sunReceiver=(modelMatrix*receiver).xyz;`,
      );
      s.fragmentShader =
        "varying vec3 sunReceiver;uniform vec3 sunForClouds;\n" +
        cloudLight +
        "\n" +
        s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        float opening=solarOpenings(sunReceiver,sunForClouds);
        float incident=solarTransmission(sunReceiver.xz-sunReceiver.y*sunForClouds.xz/sunForClouds.y);
        float cover=.55+.49*incident;
        float directSky=mix(cover,1.33,min(opening,1.));
        float wallBounce=exp(-.11*max(0.,sunReceiver.y))*exp(-.15*abs(abs(sunReceiver.x)-9.));
        reflectedLight.indirectDiffuse*=vec3(1.+.19*wallBounce,1.+.095*wallBounce,1.+.034*wallBounce);
        reflectedLight.directDiffuse*=directSky;reflectedLight.directSpecular*=directSky;`,
      );
    };
  }
  scene.add(new T.HemisphereLight(0xd5dce3, 0xe2b292, 1.56));
  scene.fog = new T.FogExp2(0xb7babf, 0.00166);
  return csm;
}
export class Cinema {
  constructor(renderer, camera, lights, software, scene, transmission) {
    this.renderer = renderer;
    this.camera = camera;
    this.lights = lights;
    this.software = software;
    this.water = new StreetReflection(renderer, scene);
    const gl = renderer.getContext(),
      float = !!gl.getExtension("EXT_color_buffer_float");
    const type = float ? T.HalfFloatType : T.UnsignedByteType;
    this.color = new T.WebGLRenderTarget(16, 9, {
      type,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: true,
      samples: software ? 0 : Math.min(4, renderer.capabilities.maxSamples),
    });
    this.color.depthTexture = new T.DepthTexture(16, 9, T.UnsignedIntType);
    this.vol = new T.WebGLRenderTarget(8, 4, {
      type,
      depthBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    });
    this.glare = new T.WebGLRenderTarget(4, 4, {
      type,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
    });
    this.postScene = new T.Scene();
    this.postCam = new T.Camera();
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    const U = (v) => ({ value: v });
    this.vUniforms = {
      depthTex: U(this.color.depthTexture),
      shadowNear: U(null),
      shadowFar: U(null),
      lightNear: U(new T.Matrix4()),
      lightFar: U(new T.Matrix4()),
      invP: U(camera.projectionMatrixInverse),
      world: U(camera.matrixWorld),
      eye: U(camera.position),
      sun: U(sunDirection),
      sunUV: U(new T.Vector2()),
      sunOn: U(1),
      nSamples: U(20),
      airTime: clockUniform,
      cloudTransmission: U(transmission),
      vSize: U(new T.Vector2()),
    };
    this.fUniforms = {
      sceneTex: U(this.color.texture),
      glareTex: U(this.glare.texture),
      volumeTex: U(this.vol.texture),
      depthTex: U(this.color.depthTexture),
      texel: U(new T.Vector2()),
      volTexel: U(new T.Vector2()),
      nearClip: U(camera.near),
      farClip: U(camera.far),
      exposure: U(1.075),
      meterTex: U(null),
      sunUV: this.vUniforms.sunUV,
      film: U(0),
    };
    this.volumeMat = new T.ShaderMaterial({
      uniforms: this.vUniforms,
      vertexShader: vertex,
      fragmentShader: volume,
      depthTest: false,
      depthWrite: false,
    });
    this.composeMat = new T.ShaderMaterial({
      uniforms: this.fUniforms,
      vertexShader: vertex,
      fragmentShader: compose,
      depthTest: false,
      depthWrite: false,
    });
    this.glareMat = new T.ShaderMaterial({
      uniforms: {
        image: { value: this.color.texture },
        stepUV: { value: new T.Vector2() },
      },
      vertexShader: vertex,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `varying vec2 coord;uniform sampler2D image;uniform vec2 stepUV;
      vec3 bright(vec2 uv){
        vec3 c=texture2D(image,uv).rgb;
        float lum=dot(c,vec3(.2126,.7152,.0722));
        return c*min(1.,5./max(.001,lum))*smoothstep(.7,2.0,lum);
      }
      void main(){
        vec2 a=stepUV*.27;
        vec3 filtered=bright(coord)*.20;
        filtered+=.20*(bright(coord+a)+bright(coord-a)+bright(coord+vec2(a.x,-a.y))+bright(coord+vec2(-a.x,a.y)));
        gl_FragColor=vec4(filtered,1.);
      }`,
    });
    this.meters = [0, 1].map(
      () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false }),
    );
    this.meterIndex = 0;
    this.meterTime = -1;
    this.meterMat = new T.ShaderMaterial({
      uniforms: {
        sceneTex: U(this.color.texture),
        previous: U(this.meters[0].texture),
        adapt: U(1),
      },
      vertexShader: vertex,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `uniform sampler2D sceneTex;uniform sampler2D previous;uniform float adapt;
      void main(){
        float sum=0.,weight=0.;
        for(int j=0;j<4;j++)for(int i=0;i<5;i++){
          vec2 uv=(vec2(float(i),float(j))+.5)/vec2(5.,4.);
          vec3 c=texture2D(sceneTex,uv).rgb;
          float w=1.-.7*length(uv-.5);
          sum+=w*log(clamp(dot(c,vec3(.2126,.7152,.0722)),.018,2.8));weight+=w;
        }
        float target=clamp(pow(.122/exp(sum/weight),.28),.9,1.19);
        float old=2.*texture2D(previous,vec2(.5)).r;
        gl_FragColor=vec4(.5*mix(old,target,adapt),0.,0.,1.);
      }`,
    });
    this.triangle = new T.Mesh(geo, this.volumeMat);
    this.triangle.frustumCulled = false;
    this.postScene.add(this.triangle);
  }
  resize(width, height, scale, quality) {
    const w = Math.max(8, Math.floor(width * scale)),
      h = Math.max(5, Math.floor(height * scale));
    this.renderer.setSize(w, h, false);
    this.color.setSize(w, h);
    this.water.resize(w, h, quality);
    const divisor = quality === 0 ? 6 : 4;
    this.glare.setSize(
      Math.max(4, Math.round(w / divisor)),
      Math.max(4, Math.round(h / divisor)),
    );
    this.glareMat.uniforms.stepUV.value.set(
      1 / this.glare.width,
      1 / this.glare.height,
    );
    const fraction = quality === 0 ? 0.27 : quality === 1 ? 0.38 : 0.5;
    this.vol.setSize(
      Math.max(4, Math.floor(w * fraction)),
      Math.max(3, Math.floor(h * fraction)),
    );
    this.vUniforms.nSamples.value =
      quality === 0 ? 24 : quality === 1 ? 41 : 72;
    this.fUniforms.texel.value.set(1 / w, 1 / h);
    this.fUniforms.volTexel.value.set(1 / this.vol.width, 1 / this.vol.height);
  }
  render(scene) {
    const r = this.renderer,
      cam = this.camera;
    r.info.reset();
    for (const light of this.lights) {
      const ortho = light.shadow.camera;
      light.shadow.radius =
        (Math.tan(0.0052) * (ortho.far - ortho.near)) /
        (ortho.right - ortho.left);
    }
    this.water.update(cam);
    r.setRenderTarget(this.color);
    r.render(scene, cam);
    const u = this.vUniforms;
    u.shadowNear.value = this.lights[0].shadow.map.texture;
    u.shadowFar.value = this.lights[1].shadow.map.texture;
    u.lightNear.value.copy(this.lights[0].shadow.matrix);
    u.lightFar.value.copy(this.lights[1].shadow.matrix);
    const sunPoint = sunDirection
      .clone()
      .multiplyScalar(600)
      .add(cam.position)
      .project(cam);
    u.sunUV.value.set(sunPoint.x * 0.5 + 0.5, sunPoint.y * 0.5 + 0.5);
    u.sunOn.value =
      sunDirection.dot(cam.getWorldDirection(new T.Vector3())) > 0.3 ? 1 : 0;
    r.setRenderTarget(this.vol);
    this.triangle.material = this.volumeMat;
    r.render(this.postScene, this.postCam);
    r.setRenderTarget(this.glare);
    this.triangle.material = this.glareMat;
    r.render(this.postScene, this.postCam);
    const now = performance.now() * 0.001;
    if (this.meterTime < 0 || now - this.meterTime > 0.22) {
      const next = 1 - this.meterIndex;
      this.meterMat.uniforms.previous.value =
        this.meters[this.meterIndex].texture;
      this.meterMat.uniforms.adapt.value =
        this.meterTime < 0
          ? 1
          : 1 - Math.exp(-Math.min(1, now - this.meterTime) * 0.85);
      r.setRenderTarget(this.meters[next]);
      this.triangle.material = this.meterMat;
      r.render(this.postScene, this.postCam);
      this.meterIndex = next;
      this.meterTime = now;
    }
    this.fUniforms.meterTex.value = this.meters[this.meterIndex].texture;
    r.setRenderTarget(null);
    this.triangle.material = this.composeMat;
    r.render(this.postScene, this.postCam);
  }
}
