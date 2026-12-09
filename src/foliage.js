import * as T from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { facadeStream } from "./facade-stream.js";
import { plantPasses } from "./plant-lod.js";
import { fallenLeaves } from "./leaf-fall.js";
import { botanicalBeds } from "./botany.js";
import { plantBeds } from "./understory.js";
import { random } from "./geometry.js";
import { hook, wind } from "./materials.js";
import { asphaltY, pavementY, leftEdge, rightEdge } from "./street.js";

function occluded(px, py, pz, r, eye, blocks) {
  const dx = px - eye.x,
    dz = pz - eye.z,
    dy = py - eye.y;
  for (const b of blocks) {
    if (b.x0 + r >= b.x1 - r || b.z0 + r >= b.z1 - r || py - r > b.h + 10)
      continue;
    let t0 = 0,
      t1 = 0.97;
    for (const [o, d, lo, hi] of [
      [eye.x, dx, b.x0 + r, b.x1 - r],
      [eye.z, dz, b.z0 + r, b.z1 - r],
      [eye.y, dy, -2, b.h - r],
    ]) {
      if (Math.abs(d) < 0.0001) {
        if (o < lo || o > hi) {
          t1 = -1;
          break;
        }
      } else {
        let a = (lo - o) / d,
          c = (hi - o) / d;
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, c);
        if (t1 < t0) break;
      }
    }
    if (t0 < t1 && t0 > 0.008) return true;
  }
  return false;
}
function fadeHook(mat) {
  hook(mat, "lod-dither", (s) => {
    s.vertexShader =
      "attribute vec2 fadeBand; varying vec2 band;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n band=fadeBand;",
    );
    s.fragmentShader = "varying vec2 band;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
      float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(dither<band.x||dither>band.y)discard;`,
    );
  });
}
export async function populate(scene, m, w, progress) {
  const draco = new DRACOLoader()
    .setDecoderPath("assets/codecs/")
    .setDecoderConfig({ type: "wasm" })
    .setWorkerLimit(2);
  const names = [
    "bench",
    "mailbox",
    "hydrant",
    "manhole",
    "bin",
    "bag",
    "utility",
    "grass",
    "plume",
    "plume-low",
  ];
  for (let k = 0; k < 2; k++)
    for (let l = 0; l < 3; l++)
      for (const part of l === 2 ? ["wood", "leaf"] : ["wood", "twig", "leaf"])
        names.push("tree" + k + part + l);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++)
      for (let l = 0; l < 2; l++) names.push("botany" + i + "-" + j + "-" + l);
  const geoms = new Map();
  let completed = 0;
  await Promise.all(
    names.map(async (n) => {
      const f = await fetch(
        window.streetAsset
          ? window.streetAsset("assets/" + n + ".drc")
          : "assets/" + n + ".drc",
      );
      if (!f.ok) throw Error("Missing scene mesh " + n);
      const b = await f.arrayBuffer();
      const geom = await new Promise((res, rej) =>
        draco.decodeDracoFile(b, res, null, null, T.LinearSRGBColorSpace, rej),
      );
      geom.computeBoundingSphere();
      geoms.set(n, geom);
      progress(++completed / names.length);
    }),
  );
  const selectFacades = facadeStream(scene, m.facadeMetal, draco);
  const temp = new T.Object3D(),
    rng = random(9827),
    bins = [],
    allTrees = w.trees;
  fadeHook(m.treeWood);
  fadeHook(m.leaves);
  for (let k = 0; k < 2; k++)
    for (let lod = 0; lod < 3; lod++) {
      const elements = [];
      for (const part of lod === 2
        ? ["wood", "leaf"]
        : ["wood", "twig", "leaf"]) {
        const geometry = geoms.get("tree" + k + part + lod);
        const band = new T.InstancedBufferAttribute(
          new Float32Array(allTrees.length * 2),
          2,
        ).setUsage(T.DynamicDrawUsage);
        geometry.setAttribute("fadeBand", band);
        const mesh = new T.InstancedMesh(
          geometry,
          part === "leaf" ? m.leaves : m.treeWood,
          allTrees.length,
        );
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const depth = new T.MeshDepthMaterial({
          depthPacking: T.RGBADepthPacking,
          side: T.DoubleSide,
          ...(part === "leaf" ? { map: m.leaves.map, alphaTest: 0.28 } : {}),
        });
        wind(depth, part);
        fadeHook(depth);
        mesh.customDepthMaterial = depth;
        if (part === "twig") {
          mesh.castShadow = false;
          mesh.userData.skipReflection = true;
        } else if (lod < 2)
          plantPasses(scene, mesh, geoms.get("tree" + k + part + (lod + 1)), {
            fadeBand: band,
          });
        scene.add(mesh);
        elements.push(mesh);
      }
      bins[k * 3 + lod] = elements;
    }
  for (const t of allTrees) {
    const h = t.height / (t.type === 0 ? 4.54 : 3.4);
    temp.position.set(t.x, t.y, t.z);
    temp.rotation.set(0, t.angle, 0);
    temp.scale.set(h * t.width, h, h * (1.02 + (rng() - 0.5) * 0.18));
    temp.updateMatrix();
    t.matrix = temp.matrix.clone();
    const warmth = 0.5 + 0.5 * Math.sin(t.x * 0.63 + t.z * 0.47);
    t.tint = new T.Color().setRGB(
      1.01 + 0.16 * warmth,
      0.81 + 0.51 * (1 - warmth),
      0.67 + 0.24 * (1 - warmth),
    );
  }
  const grouped = new Map();
  let grassIndex = 0;
  for (const p of w.props) {
    if (p.name === "plume" && ++grassIndex % 2 !== 0) continue;
    const id = p.name + "/" + Math.floor(p.z / 36) + "/" + Math.floor(p.x / 45);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(p);
  }
  const propGroups = [];
  for (const arr of grouped.values()) {
    const name = arr[0].name,
      grass = name === "grass" || name === "plume",
      mesh = new T.InstancedMesh(geoms.get(name), m[name], arr.length);
    for (const [i, p] of arr.entries()) {
      temp.position.set(p.x, p.y, p.z);
      temp.rotation.set(0, p.angle, 0);
      temp.scale.setScalar(p.s);
      if (name === "grass") temp.scale.y *= 1.18 + rng() * 0.29;
      if (name === "plume") {
        temp.scale.y *= 0.88 + rng() * 0.25;
        temp.scale.x *= 1.12;
        temp.scale.z *= 1.12;
      }
      temp.updateMatrix();
      mesh.setMatrixAt(i, temp.matrix);
      if (grass)
        mesh.setColorAt(
          i,
          new T.Color().setRGB(
            0.82 + rng() * 0.43,
            0.7 + rng() * 0.3,
            0.52 + rng() * 0.32,
          ),
        );
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    mesh.userData.kind = name;
    propGroups.push(mesh);
    if (name === "plume") plantPasses(scene, mesh, geoms.get("plume-low"));
    if (name === "grass") {
      const depth = new T.MeshDepthMaterial({
        depthPacking: T.RGBADepthPacking,
        map: m.grass.map,
        alphaTest: 0.37,
        side: T.DoubleSide,
      });
      wind(depth, "grass");
      mesh.customDepthMaterial = depth;
    }
  }
  plantBeds(scene, m, w);
  const selectGroundcover = botanicalBeds(scene, m, w, geoms);
  const driftLeaves = fallenLeaves(scene, m, w);
  const dustG = new T.BufferGeometry(),
    positions = [],
    seeds = [];
  for (let i = 0; i < 260; i++) {
    positions.push((rng() - 0.5) * 24, 0.3 + rng() * 7, -rng() * 72);
    seeds.push(rng());
  }
  dustG.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  dustG.setAttribute("seed", new T.Float32BufferAttribute(seeds, 1));
  const dustMat = new T.ShaderMaterial({
    uniforms: { elapsed: { value: 0 }, origin: { value: new T.Vector3() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float seed;uniform float elapsed;uniform vec3 origin;varying float alpha;
    void main(){vec3 p=position; p.x+=1.7*sin(seed*17.+elapsed*.13);p.y+=.35*sin(elapsed*.3+seed*32.);
    p.xz+=origin.xz;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(17./max(3.,-mv.z),.7,1.7);alpha=.21*max(0.,sin(seed*22.+elapsed*.24));}`,
    fragmentShader: `varying float alpha;void main(){float a=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.69,.34,a*alpha);}`,
  });
  const dust = new T.Points(dustG, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  const sphere = new T.Sphere(),
    frustum = new T.Frustum(),
    matrix = new T.Matrix4();
  function select(eye, camera, quality) {
    selectFacades(eye, quality);
    selectGroundcover(eye);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    for (const parts of bins) for (const mesh of parts) mesh.count = 0;
    function inject(t, l, min, max) {
      for (const mesh of bins[t.type * 3 + l]) {
        const i = mesh.count++;
        mesh.setMatrixAt(i, t.matrix);
        if (mesh.material === m.leaves) mesh.setColorAt(i, t.tint);
        mesh.geometry.attributes.fadeBand.setXY(i, min, max);
      }
    }
    const near = quality === 0 ? 20 : quality === 1 ? 30 : 48,
      far = quality === 0 ? 54 : quality === 1 ? 84 : 110;
    for (const t of allTrees) {
      const d = Math.hypot(t.x - eye.x, t.z - eye.z),
        radius = t.height * 0.75;
      sphere.set(new T.Vector3(t.x, t.height * 0.5, t.z), radius + 3);
      // Retain out-of-view trees that can still cast shadows into the shot.
      if (d > 65 && !frustum.intersectsSphere(sphere)) continue;
      if (
        d > 80 &&
        occluded(t.x, t.height * 0.5, t.z, radius * 0.68, eye, w.blocks)
      )
        continue;
      if (d < near - 4) inject(t, 0, 0, 1);
      else if (d < near + 4) {
        const f = (d - near + 4) / 8;
        inject(t, 0, f, 1);
        inject(t, 1, 0, f);
      } else if (d < far - 7) inject(t, 1, 0, 1);
      else if (d < far + 7) {
        const f = (d - far + 7) / 14;
        inject(t, 1, f, 1);
        inject(t, 2, 0, f);
      } else inject(t, 2, 0, 1);
    }
    for (const parts of bins)
      for (const mesh of parts) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.geometry.attributes.fadeBand.needsUpdate = true;
      }
    for (const mesh of propGroups) {
      const s = mesh.boundingSphere;
      if (mesh.userData.kind === "plume")
        mesh.geometry = geoms.get(
          quality === 0 || s.center.distanceTo(eye) > 48
            ? "plume-low"
            : "plume",
        );
      mesh.visible =
        s.center.distanceTo(eye) < 77 ||
        !occluded(s.center.x, s.center.y, s.center.z, s.radius, eye, w.blocks);
    }
  }
  function animate(time, eye) {
    driftLeaves(time, eye);
    dustMat.uniforms.elapsed.value = time;
    dustMat.uniforms.origin.value.copy(eye);
  }
  return { select, animate };
}
