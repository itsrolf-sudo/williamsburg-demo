import * as T from "three";
import { hook, clockUniform } from "./materials.js";

// Heel and toe world positions are updated from the original animated skeletons.
const shoes = {
  value: Array.from({ length: 8 }, () => new T.Vector3(0, -100, 0)),
};
export function soleContact(model, start) {
  const bones = ["LeftFoot", "LeftToeBase", "RightFoot", "RightToeBase"].map(
    (n) => model.getObjectByName(n),
  );
  return () => {
    for (let i = 0; i < bones.length; i++) {
      const v = shoes.value[start + i];
      if (model.visible && bones[i]) bones[i].getWorldPosition(v);
      else v.set(0, -100, 0);
    }
  };
}
const waterHeight = 0.032;
const waterView = { value: new T.Matrix4() },
  reflected = { value: null },
  reflectionSize = { value: new T.Vector2(1, 1) },
  valid = { value: 0 };
export function rainSurface(mat, field, stone) {
  mat.userData.rainSurface = true;
  mat.userData.rainField = field;
  hook(mat, "rain-film-" + stone, (s) => {
    Object.assign(s.uniforms, {
      rainField: { value: field },
      footBones: shoes,
      rainView: waterView,
      mirrorHeight: { value: waterHeight },
      reflectedCity: reflected,
      reflectionSize,
      rainTime: clockUniform,
      rainReady: valid,
    });
    s.vertexShader = "varying vec3 rainPoint;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n rainPoint=(modelMatrix*vec4(position,1.)).xyz;",
    );
    s.fragmentShader =
      `varying vec3 rainPoint;uniform vec3 footBones[8];
      float shoeContact(vec3 p,vec3 heel,vec3 toe){
        vec2 axis=toe.xz-heel.xz;
        float t=clamp(dot(p.xz-heel.xz,axis)/max(.00001,dot(axis,axis)),-.16,1.18);
        vec2 off=p.xz-(heel.xz+t*axis);
        float h=max(0.,mix(heel.y,toe.y,clamp(t,0.,1.))-p.y-.055);
        return float(heel.y>-20.)*exp(-dot(off,off)/(.006+.032*h)-h*5.8);
      }
      uniform sampler2D rainField;uniform sampler2D reflectedCity;uniform mat4 rainView;uniform float mirrorHeight;uniform vec2 reflectionSize;uniform float rainTime;uniform float rainReady;\n` +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec2 qRain=(rainPoint.xz-vec2(-78.,-232.))/vec2(156.,342.);
      vec3 rain=texture2D(rainField,vec2(qRain.x,1.-qRain.y)).rgb;
      float bounds=step(0.,min(qRain.x,qRain.y))*step(max(qRain.x,qRain.y),1.);
      float levelGround=clamp(normalize(cross(dFdx(rainPoint),dFdy(rainPoint))).y,0.,1.);
      float wet=bounds*smoothstep(.22,.86,rain.g);
      float pool=smoothstep(.055,.88,rain.r)*bounds*levelGround;
      float stoneTips=smoothstep(.60,.86,rain.b)*(1.-smoothstep(.50,.98,rain.r));
      pool*=1.-.48*stoneTips;
      vec2 waveP=rainPoint.xz;
      vec2 filmSlope=vec2(.0022*cos(dot(waveP,vec2(5.8,2.6))+rainTime*.66)+.0014*sin(waveP.y*10.4+rainTime*.38),
                          .0016*sin(dot(waveP,vec2(-2.9,8.1))+rainTime*.51)+.0008*cos(waveP.x*13.2-rainTime*.49));
      filmSlope*=1.-smoothstep(18.,56.,length(vViewPosition));
      float mainKerb=min(abs(rainPoint.x+6.78),abs(rainPoint.x-7.71));
      float crossKerb=min(min(abs(rainPoint.z-7.35),abs(rainPoint.z-24.65)),min(abs(rainPoint.z+98.),abs(rainPoint.z+82.6)));
      float edgeDistance=abs(rainPoint.x)>10.?crossKerb:mainKerb;
      float sediment=exp(-2.9*edgeDistance)*smoothstep(.24,.8,rain.b*.78+rain.g*.22);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.73,.61,.49)+vec3(.014,.008,.003),sediment*.86);
      pool*=1.-sediment*.34;
      diffuseColor.rgb*=1.-wet*${stone ? ".29" : ".33"}-pool*.12;`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      `#include <metalnessmap_fragment>
      roughnessFactor=mix(roughnessFactor, ${stone ? ".43" : ".38"},wet*.81);
      roughnessFactor=mix(roughnessFactor,.078+rain.b*.067+stoneTips*.19,pool);`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(-filmSlope.x,1.,-filmSlope.y)),pool*(.87+.115*rain.r)));`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float viewDist=length(vViewPosition);
      float brickFill=exp(-abs(min(abs(rainPoint.x+11.),abs(rainPoint.x-12.)))*.29);
      outgoingLight+=reflectedLight.indirectDiffuse*vec3(.14,.069,.028)*brickFill;
      if(pool>.014&&rainReady>.5&&viewDist<138.){
        // Project the receiver as seen from its own water level. Raised flags
        // and sunken asphalt share a street-level reflection camera.
        vec3 receiver=vec3(rainPoint.x,2.*mirrorHeight-rainPoint.y,rainPoint.z);
        vec2 perturb=filmSlope*min(15.,viewDist*.61);
        vec4 coordR=rainView*vec4(receiver+vec3(perturb.x,0.,perturb.y),1.);
        vec2 uvR=coordR.xy/max(.0001,coordR.w)*.5+.5;
        float border=min(min(uvR.x,uvR.y),min(1.-uvR.x,1.-uvR.y));
        float edge=smoothstep(.002,.035,border)*step(.001,coordR.w);
        float noV=clamp(dot(normalize(vViewPosition),normal),0.,1.);
        float fresnel=.0204+.9796*pow(1.-noV,5.);
        // Filter in HDR before tone mapping. A narrow footprint preserves
        // window mullions in still water; the ragged fringe spreads highlights.
        float spread=(.18+2.6*pow(1.-pool,2.)+1.65*stoneTips)*reflectionSize.x/1080.;
        float lod=max(0.,log2(max(1.,spread)));
        vec3 mirror=textureLod(reflectedCity,uvR,lod).rgb;
        float rim=1.-pool;
        if(rim>.08){
          vec2 stride=vec2(.41,1.)*spread/reflectionSize;
          mirror=.55*mirror+.225*(textureLod(reflectedCity,uvR+stride,lod).rgb+textureLod(reflectedCity,uvR-stride,lod).rgb);
        }
        vec3 baseLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
        vec3 water=baseLight*vec3(.64,.69,.72)*(1.-fresnel)+mirror*fresnel;
        // Retain the finite-width glint from the sun on broken aggregate.
        water+=reflectedLight.directSpecular*(.27+.26*stoneTips);
        outgoingLight=mix(outgoingLight,water,pool*edge*(1.-smoothstep(100.,138.,viewDist)));
      }
      float soles=0.;
      for(int f=0;f<8;f+=2){
        if(abs(rainPoint.x-footBones[f].x)<.8 && abs(rainPoint.z-footBones[f].z)<.8)
          soles=max(soles,shoeContact(rainPoint,footBones[f],footBones[f+1]));
      }
      outgoingLight*=1.-.52*soles;
      #include <opaque_fragment>`,
    );
  });
}

// Reproject a shared reflection at both ground elevations. Geometry entirely below the water is clipped.
export class StreetReflection {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.target = new T.WebGLRenderTarget(4, 4, {
      type: renderer.extensions.has("EXT_color_buffer_float")
        ? T.HalfFloatType
        : T.UnsignedByteType,
      depthBuffer: true,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
    });
    this.camera = new T.PerspectiveCamera();
    this.up = new T.Vector3(0, 1, 0);
    this.look = new T.Vector3();
    this.clip = new T.Plane();
    this.c = new T.Vector4();
    this.q = new T.Vector4();
    this.eye = new T.Vector3(Infinity, 0, 0);
    this.rotation = new T.Quaternion();
    this.previousProjection = new T.Matrix4();
    this.ground = [];
    this.simplified = [];
    scene.traverse((o) => {
      if (o.userData.reflectionGeometry) this.simplified.push(o);
      if (
        o.material?.userData?.rainSurface ||
        o.material?.userData?.excludeReflection ||
        o.userData.skipReflection
      )
        this.ground.push(o);
    });
    this.last = -Infinity;
    reflected.value = this.target.texture;
  }
  resize(w, h, quality) {
    const rw = Math.min(
        [480, 850, 1600][quality],
        Math.round(w * [0.51, 0.68, 0.83][quality]),
      ),
      rh = Math.max(4, Math.round((rw * h) / w));
    this.target.setSize(rw, rh);
    reflectionSize.value.set(rw, rh);
    this.last = -Infinity;
    this.quality = quality;
  }
  update(cam) {
    const t = performance.now() * 0.001,
      moved =
        this.eye.distanceToSquared(cam.position) > 0.0016 ||
        this.rotation.angleTo(cam.quaternion) > 0.003 ||
        !this.previousProjection.equals(cam.projectionMatrix);
    if (
      t - this.last <
      (moved
        ? [0.085, 0.041, 0.021][this.quality]
        : [0.36, 0.23, 0.13][this.quality])
    )
      return;
    const v = this.camera,
      p = this.clip;
    v.position.copy(cam.position);
    v.position.y = 2 * waterHeight - v.position.y;
    cam.getWorldDirection(this.look).reflect(this.up).add(v.position);
    v.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(this.up);
    v.lookAt(this.look);
    v.updateMatrixWorld();
    v.projectionMatrix.copy(cam.projectionMatrix);
    const e = v.projectionMatrix.elements;
    // Guard band keeps the old capture usable along the screen edge while
    // walking or orbiting between reflection updates.
    e[0] /= 1.075;
    e[5] /= 1.075;
    e[8] /= -1.075;
    e[9] /= 1.075;
    waterView.value.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
    p.set(this.up, -0.008).applyMatrix4(v.matrixWorldInverse);
    this.c.set(p.normal.x, p.normal.y, p.normal.z, p.constant);
    this.q.set(
      (Math.sign(this.c.x) + e[8]) / e[0],
      (Math.sign(this.c.y) + e[9]) / e[5],
      -1,
      (1 + e[10]) / e[14],
    );
    this.c.multiplyScalar(2 / this.c.dot(this.q));
    e[2] = this.c.x;
    e[6] = this.c.y;
    e[10] = this.c.z + 1;
    e[14] = this.c.w;
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const r = this.renderer,
      prev = r.getRenderTarget(),
      shadow = r.shadowMap.needsUpdate;
    const shown = this.ground.filter((o) => o.visible);
    for (const o of shown) o.visible = false;
    const detail = this.simplified.filter((m) => m.visible);
    for (const o of detail) {
      o.userData.savedGeometry = o.geometry;
      o.geometry = o.userData.reflectionGeometry;
    }
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.target);
    r.render(this.scene, v);
    r.setRenderTarget(prev);
    r.shadowMap.needsUpdate = shadow;
    for (const o of shown) o.visible = true;
    for (const o of detail) o.geometry = o.userData.savedGeometry;
    this.eye.copy(cam.position);
    this.rotation.copy(cam.quaternion);
    this.previousProjection.copy(cam.projectionMatrix);
    this.last = t;
    valid.value = 1;
  }
}
