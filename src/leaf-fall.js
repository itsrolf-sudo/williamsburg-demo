import * as T from "three";
import { random } from "./geometry.js";
import { hook } from "./materials.js";
import {
  asphaltY,
  pavementY,
  rampDrop,
  leftEdge,
  rightEdge,
} from "./street.js";

function blade(coarse = false) {
  const rows = coarse ? 1 : 6,
    cols = coarse ? 2 : 4;
  const p = [],
    uv = [],
    idx = [],
    colors = [];
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const u = k / cols,
        v = j / rows,
        ac = u * 2 - 1;
      const arch =
        0.0055 * Math.sin(v * Math.PI) * (1 - Math.abs(ac)) +
        0.009 * ac * ac * (0.3 + 0.7 * v) +
        0.006 * v * v * v;
      p.push(ac * 0.052, arch, (v - 0.5) * 0.141);
      uv.push(u, v);
      const light = 0.85 + 0.15 * v;
      colors.push(light, light, light);
      if (j && k) {
        const i = j * (cols + 1) + k;
        idx.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1);
      }
    }
  if (!coarse) {
    // A curled leaf exposes a thin, darker lower lamina along its silhouette.
    const vertices = p.length / 3,
      faces = idx.slice();
    for (let i = 0; i < vertices; i++) {
      p.push(p[3 * i], p[3 * i + 1] - 0.00042, p[3 * i + 2]);
      uv.push(uv[i * 2], uv[i * 2 + 1]);
      colors.push(
        colors[i * 3] * 0.81,
        colors[i * 3 + 1] * 0.78,
        colors[i * 3 + 2] * 0.73,
      );
    }
    for (let i = 0; i < faces.length; i += 3)
      idx.push(
        vertices + faces[i],
        vertices + faces[i + 2],
        vertices + faces[i + 1],
      );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function fitAtlas(mat, normal) {
  hook(mat, "fallen-specimen" + normal, (s) => {
    s.vertexShader = "attribute float specimenId;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
     vec2 tile=vec2(mod(specimenId,3.),2.-floor(specimenId/3.));vMapUv=(tile+.014+vMapUv*.972)/3.;
     ${normal ? "vNormalMapUv=vMapUv;" : ""}`,
    );
  });
}
function roadHeight(x, z) {
  const y = pavementY(x, z);
  if (rampDrop(x, z) > 0) return y + 0.007;
  if (y > 0.12) return 0.171;
  if (x < -10 || x > 10) return 0.015;
  const x0 = -10 + Math.floor((x + 10) / 1.25) * 1.25,
    z0 = -275 + Math.floor((z + 275) / 3.5) * 3.5;
  const u = (x - x0) / 1.25,
    v = (z - z0) / 3.5;
  const a = asphaltY(x0, z0 + 3.5),
    b = asphaltY(x0 + 1.25, z0 + 3.5),
    c = asphaltY(x0 + 1.25, z0),
    d = asphaltY(x0, z0);
  return u + v >= 1
    ? a * (1 - u) + b * (u + v - 1) + c * (1 - v)
    : a * v + c * u + d * (1 - u - v);
}
export function fallenLeaves(scene, m, w) {
  const rng = random(78013),
    chunks = new Map(),
    temp = new T.Object3D(),
    base = blade(),
    flat = blade(true),
    lods = [];
  const material = m.specimens;
  material.userData.excludeReflection = true;
  fitAtlas(material, true);
  hook(material, "wet-leaf", (s) => {
    s.uniforms.rainField = { value: m.road.userData.rainField };
    s.vertexShader = "varying vec2 leafXZ;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n leafXZ=instanceMatrix[3].xz;",
    );
    s.fragmentShader =
      "varying vec2 leafXZ;uniform sampler2D rainField;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
     vec2 luv=(leafXZ-vec2(-78.,-232.))/vec2(156.,342.);float soak=texture2D(rainField,vec2(luv.x,1.-luv.y)).r;diffuseColor.rgb*=1.-soak*.29;`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.32,soak);",
    );
  });
  const shade = new T.MeshBasicMaterial({
    map: material.map,
    color: 0x110e0a,
    alphaTest: 0.1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  shade.userData.excludeReflection = true;
  fitAtlas(shade, false);
  m.leafContact = shade;
  const pool = [];
  function add(x, z, baseY, drift) {
    const kind = Math.floor(rng() * 6),
      angle = drift + 0.94 * (rng() + rng() - 1),
      scale = (0.53 + rng() * 0.62) * (kind === 5 ? 0.8 : 1),
      width = [1.23, 0.83, 0.71, 1.31, 1.12, 0.85][kind];
    const record = {
      x,
      z,
      y: baseY ?? roadHeight(x, z),
      kind,
      angle,
      scale,
      width,
      curl: 0.3 + rng() * 1.6,
      tone: 0.77 + rng() * 0.29,
    };
    const key = Math.floor(z / 24) + "/" + Math.floor(x / 28);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(record);
  }
  for (let k = 0; k < 5200; k++) {
    const z = rng() * 320 - 222,
      side = rng() < 0.49 ? -1 : 1,
      edge = side < 0 ? leftEdge : rightEdge;
    const r = rng(),
      x =
        r < 0.45
          ? edge - side * (rng() ** 2 * 1.03 + 0.035)
          : r < 0.68
            ? edge + side * (rng() ** 1.5 * 3.03 + 0.2)
            : r < 0.92
              ? (rng() - 0.46) * 14.35
              : side * (6.7 + rng() * 4.7);
    add(x, z, null, Math.sin(z * 0.26) * 2.4 + rng() * 2);
  }
  for (let i = 0; i < 280; i++) {
    const z = 6.7 - rng() * 20,
      x = leftEdge - 0.25 - rng() * 3.2;
    add(x, z, null, rng() * 6.28);
  }
  // Windrows settle against the east–west curbs and spill into parallel wheel tracks.
  for (const [south, north] of [
    [7.35, 24.65],
    [-98, -82.6],
  ]) {
    for (let i = 0; i < 1270; i++) {
      const x = (rng() > 0.5 ? 1 : -1) * (11.5 + rng() * 53);
      const kerb = rng() < 0.5 ? south : north,
        dir = kerb === south ? 1 : -1;
      const offset =
        rng() < 0.75 ? dir * (rng() ** 2 * 2.6 - 0.38) : (rng() - 0.33) * 6;
      add(x, kerb + offset, null, 0.95 + Math.sin(x * 0.32) * 0.8 + rng());
    }
  }
  for (let i = 0; i < 660; i++) {
    add((rng() - 0.47) * 18, 4 + rng() * 21, null, rng() * 5);
  }
  const piles = [
    [-12.98, 7.44, 0.72, 0.25],
    [-9.82, 7.47, 0.81, 0.19],
    [-4.82, 12.58, 0.52, 0.25],
    [21.93, 7.51, 0.63, 0.29],
    [24.18, 7.53, 1.17, 0.29],
    [-19.65, 7.5, 0.92, 0.24],
    [34.1, -97.8, 0.68, 0.36],
    [-32.45, -82.88, 0.74, 0.3],
    [-6.35, 4.3, 0.43, 2.2],
    [-6.47, -4.5, 0.21, 2.1],
    [-8.67, 2.44, 0.52, 0.56],
    [-8.46, -1.2, 0.69, 0.39],
    [-9.74, -5.63, 0.83, 0.42],
    [-6.22, -11.25, 0.27, 1.4],
    [-7.54, 0.38, 0.42, 0.36],
    [7.42, 2.62, 0.33, 1.7],
  ];
  for (const [x, z, rx, rz] of piles)
    for (let i = 0; i < 90; i++)
      add(
        x + (rng() + rng() - 1) * rx,
        z + (rng() + rng() - 1) * rz,
        null,
        0.38 + rng() * 1.77,
      );
  for (let i = 0; i < 940; i++) {
    const x = -22 + rng() * 11.3,
      z = -6.27 + 0.075 + Math.pow(rng(), 2) * 0.5;
    add(x, z, 0.183, 0.5 + rng() * 2);
  }
  for (const b of w.blocks.filter(
    (b) =>
      b.z1 > -150 && b.z0 < 55 && Math.min(Math.abs(b.x0), Math.abs(b.x1)) < 18,
  )) {
    const x = b.x0 > 0 ? b.x0 : b.x1,
      side = b.x0 > 0 ? -1 : 1;
    for (let i = 0; i < 34; i++)
      add(
        x + side * (0.04 + rng() ** 2 * 0.36),
        b.z0 + (b.z1 - b.z0) * rng(),
        0.173,
        rng() * 2.6,
      );
  }
  for (let k = 0; k < 660; k++) {
    const z = -75 + rng() * 82.2,
      side = k % 2 ? 1 : -1;
    const x =
      (side > 0 ? rightEdge : leftEdge) +
      side * (0.24 + 1.57 * (k % 3) + (rng() - 0.5) * 0.13);
    add(x, z, null, 1.4 + rng());
  }
  for (let k = 0; k < 370; k++)
    add(-11 - rng() * 14.7, 3.8 - rng() * 7.7, 0.195, rng() * 6.28);
  function meshFor(records, contact = false) {
    const geo = (contact ? flat : base).clone(),
      ids = new Float32Array(records.length);
    geo.setAttribute("specimenId", new T.InstancedBufferAttribute(ids, 1));
    const mesh = new T.InstancedMesh(
      geo,
      contact ? shade : material,
      records.length,
    );
    mesh.receiveShadow = !contact;
    for (let i = 0; i < records.length; i++) {
      const l = records[i];
      ids[i] = l.kind;
      temp.position.set(
        l.x + (contact ? -0.004 : 0),
        l.y + (contact ? 0.0009 : 0.002),
        l.z + (contact ? 0.007 : 0),
      );
      temp.rotation.set(0, l.angle, 0);
      temp.scale.set(
        l.scale * l.width * (contact ? 1.07 : 1),
        contact ? 0.035 : l.curl,
        l.scale * (contact ? 1.06 : 1),
      );
      temp.updateMatrix();
      mesh.setMatrixAt(i, temp.matrix);
      if (!contact)
        mesh.setColorAt(
          i,
          new T.Color().setRGB(
            l.tone,
            l.tone * (0.92 + 0.07 * Math.sin(i)),
            l.tone * 0.89,
          ),
        );
    }
    mesh.computeBoundingSphere();
    scene.add(mesh);
    if (!contact) {
      const low = flat.clone();
      low.setAttribute("specimenId", geo.getAttribute("specimenId"));
      lods.push({ mesh, high: geo, low });
    }
    return mesh;
  }
  for (const records of chunks.values()) {
    meshFor(records);
    if (Math.abs(records[0].z) < 85) pool.push(meshFor(records, true));
  }
  const movers = Array.from({ length: 42 }, (_, i) => ({
    kind: i % 6,
    tone: 0.89,
    x: 0,
    y: 0,
    z: 0,
    angle: 0,
    scale: 0.87 + 0.24 * rng(),
    width: 1,
    curl: 1,
    phase: rng(),
    start: (rng() - 0.5) * 11,
    z0: 10 - rng() * 118,
    speed: 0.033 + rng() * 0.038,
    seed: rng() * 21,
  }));
  const mobile = meshFor(movers);
  mobile.frustumCulled = false;
  return function animate(t, eye) {
    for (const { mesh, high, low } of lods) {
      const b = mesh.boundingSphere;
      mesh.geometry = eye.distanceTo(b.center) - b.radius < 9 ? high : low;
    }
    for (const obj of pool) {
      const s = obj.boundingSphere;
      obj.visible = eye.distanceTo(s.center) - s.radius < 34;
    }
    movers.forEach((l, i) => {
      const u = (l.phase + t * l.speed) % 1;
      let x, z, y, rx, rz;
      if (i % 3 === 0) {
        const a = w.trees[(i * 7 + 3) % w.trees.length];
        x = a.x + u * 1.85 + Math.sin(u * 6.28 + l.seed) * 0.6;
        z = a.z + Math.sin(t * 0.48 + l.seed) * 0.41;
        y = roadHeight(x, z) + (1 - u) * a.height * 0.61;
        rx = t * 0.89 + l.seed;
        rz = t * 0.55;
      } else {
        const gust = Math.max(0, u - 0.52) / 0.48;
        x = l.start + gust * 3.08;
        z = l.z0 + gust * 0.91 + Math.sin(gust * 7.1) * 0.115;
        y =
          roadHeight(x, z) +
          0.006 +
          Math.abs(Math.sin(gust * Math.PI * 3)) * (1 - gust) * gust * 0.42;
        rx = Math.sin(gust * 19) * 0.74;
        rz = gust * 12.56;
      }
      temp.position.set(x, y, z);
      temp.rotation.set(rx, l.seed + u * 3.61, rz);
      temp.scale.setScalar(l.scale);
      temp.updateMatrix();
      mobile.setMatrixAt(i, temp.matrix);
    });
    mobile.instanceMatrix.needsUpdate = true;
  };
}
