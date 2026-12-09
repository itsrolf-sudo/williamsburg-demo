import * as T from "three";
import { random } from "./geometry.js";
import { wind, hook } from "./materials.js";

// Fold each budded shoot or plume along an outward-growing branch. Tips respond to wind in world space.
function shrubGeometry(kind, seed) {
  const rng = random(seed),
    positions = [],
    uvs = [],
    colors = [],
    indices = [],
    normals = [];
  const shoots = kind === 0 ? 6 : kind === 1 ? 4 : 5;
  for (let k = 0; k < shoots; k++) {
    const az = k * 2.39996 + rng() * 0.53,
      radius = Math.sqrt((k + 0.3) / shoots);
    const species = kind === 0 ? 0 : kind === 1 ? 1 : rng() > 0.42 ? 2 : 3;
    const root = 0.008 + rng() * 0.05,
      lean =
        (0.09 + (kind === 0 ? 0.55 : 0.65) * radius) * (0.8 + 0.47 * rng());
    const width =
      (species === 0
        ? 0.62
        : species === 1
          ? 0.4
          : species === 2
            ? 0.28
            : 0.29) *
      (0.79 + 0.42 * rng());
    const h =
      (0.48 + 0.52 * (1 - radius * 0.64) + rng() * 0.27) *
      (kind === 1 ? 1.17 : 1);
    const c = Math.cos(az),
      s = Math.sin(az),
      twist = (rng() - 0.5) * 0.8;
    const first = positions.length / 3;
    for (let j = 0; j <= 4; j++) {
      const t = j / 4,
        bend = root + lean * (0.32 * t + 0.68 * t * t);
      const cy = h * t - (kind === 0 ? 0.09 : 0.27) * t * t * radius,
        widthAngle = az + Math.PI / 2 + twist * (t - 0.5);
      for (let col = 0; col < 3; col++) {
        const kx = (col - 1) * width * 0.62,
          fold = (1 - Math.abs(col - 1)) * 0.052 * Math.sin(Math.PI * t);
        positions.push(
          c * (bend + fold) + Math.cos(widthAngle) * kx,
          cy - Math.abs(kx) * 0.08,
          s * (bend + fold) + Math.sin(widthAngle) * kx,
        );
        // Midrib folds and bent radial normals approximate the curved surfaces of individual leaves.
        const n = new T.Vector3(
          c + Math.cos(widthAngle) * (col - 1) * 0.38,
          0.54 + t * 0.42,
          s + Math.sin(widthAngle) * (col - 1) * 0.38,
        ).normalize();
        normals.push(n.x, n.y, n.z);
        const tone = (0.37 + 0.54 * t + 0.1 * radius) * (0.96 + 0.04 * rng());
        colors.push(tone, tone * (species === 0 ? 0.95 : 1), tone * 0.9);
        uvs.push(
          ((species % 2) + 0.011 + col * 0.489) / 2,
          1 - (Math.floor(species / 2) + 0.989 - 0.978 * t) / 2,
        );
        if (j > 0 && col < 2) {
          const b = first + j * 3 + col;
          indices.push(b - 3, b, b + 1, b - 3, b + 1, b - 2);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, array, count] of [
    ["position", positions, 3],
    ["normal", normals, 3],
    ["uv", uvs, 2],
    ["color", colors, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(array, count));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function plantBeds(scene, m, world) {
  const rng = random(34776),
    plants = [[], [], []],
    add = (kind, x, y, z, size) => plants[kind].push({ x, y, z, size });
  // The loading yard is planted in drifts, with taller berry shrubs behind the dry seed heads.
  for (const [x, z, r, count] of [
    [-13.6, 0.6, 2.2, 13],
    [-18.3, 1.1, 2.8, 17],
    [-24.3, -2.5, 3.1, 18],
    [-11.5, -4, 1.1, 5],
  ]) {
    for (let k = 0; k < Math.ceil(count * 0.38); k++) {
      const a = rng() * 6.283,
        dist = r * Math.sqrt(rng());
      add(
        0,
        x + Math.cos(a) * dist,
        0.179,
        z + Math.sin(a) * dist * 0.61,
        0.75 + rng() * 0.69,
      );
    }
  }
  for (const [x, z, r] of [
    [-10.53, 2.25, 1.21],
    [-13.38, 3.17, 1.2],
    [-18.52, 3.2, 1.45],
    [-10.58, -3.34, 1.0],
    [-22, 0.4, 1.85],
  ]) {
    for (let k = 0; k < 7; k++) {
      const a = rng() * 6.283,
        dist = r * Math.sqrt(rng());
      add(
        k % 4 === 0 ? 1 : 2,
        x + Math.cos(a) * dist,
        0.178,
        z + Math.sin(a) * dist * 0.7,
        0.68 + rng() * 0.68,
      );
    }
  }
  for (const [x, z] of [
    [-7.63, 1.08],
    [-11.1, -6.2],
    [10.37, -12.2],
    [-8.49, -19.1],
    [10.71, -34],
    [-8.6, -53.4],
  ]) {
    add(0, x - 0.15, 0.783, z - 0.1, 0.62 + rng() * 0.15);
    add(1, x + 0.22, 0.783, z + 0.12, 0.63);
    add(2, x + 0.17, 0.783, z - 0.22, 0.7);
  }
  for (const t of world.trees.filter(
    (t) => t.z > -83 && t.z < 60 && Math.abs(t.x) < 16,
  )) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + rng() * 0.4;
      add(
        k % 3 === 0 ? 1 : 2,
        t.x + 0.42 * Math.cos(a),
        t.y + 0.024,
        t.z + 0.63 * Math.sin(a),
        0.29 + rng() * 0.3,
      );
    }
  }
  const material = m.understory;
  wind(material, "grass");
  hook(material, "thin-plant-tissue", (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float back=pow(max(0.,dot(normalize(-vViewPosition),normalize((viewMatrix*vec4(.150,.210,-1.,0.)).xyz))),3.);
    outgoingLight+=diffuseColor.rgb*vec3(.12,.075,.027)*back;
    #include <opaque_fragment>`,
    );
  });
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: material.map,
    alphaTest: 0.43,
    side: T.DoubleSide,
  });
  wind(depth, "grass");
  const transform = new T.Object3D();
  plants.forEach((arr, kind) => {
    const geometry = shrubGeometry(kind, 2181 + kind);
    for (let sector = -3; sector <= 2; sector++) {
      const items = arr.filter((p) => Math.floor(p.z / 30) === sector);
      if (!items.length) continue;
      const mesh = new T.InstancedMesh(geometry, material, items.length);
      items.forEach((p, i) => {
        transform.position.set(p.x, p.y, p.z);
        transform.rotation.set(
          (rng() - 0.5) * 0.17,
          rng() * 6.283,
          (rng() - 0.5) * 0.13,
        );
        transform.scale.set(
          p.size * (0.79 + 0.24 * rng()),
          p.size,
          p.size * (0.82 + 0.28 * rng()),
        );
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
        mesh.setColorAt(
          i,
          new T.Color().setRGB(
            0.84 + rng() * 0.31,
            0.79 + rng() * 0.31,
            0.7 + rng() * 0.25,
          ),
        );
      });
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  });
}
