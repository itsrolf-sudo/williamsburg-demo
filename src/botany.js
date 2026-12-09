import { plantPasses } from "./plant-lod.js";
import * as T from "three";
import { random } from "./geometry.js";
import { wind, hook, sunDirection } from "./materials.js";

// Ground-cover heights are in metres. Preserve the different spreading habits of the source plants.
export function botanicalBeds(scene, m, w, geoms) {
  const rand = random(60781),
    batches = new Map(),
    matrix = new T.Object3D();
  function place(type, x, y, z, height, splay = 1) {
    if (type === 2) height *= 0.39;
    const variant = Math.floor(rand() * 2),
      key = [type, variant, Math.floor(x / 12), Math.floor(z / 16)].join("/");
    if (!batches.has(key)) batches.set(key, { type, variant, items: [] });
    batches.get(key).items.push({
      x,
      y,
      z,
      height,
      splay,
      angle: rand() * 6.283,
      warm: rand(),
    });
  }
  for (const [cx, cz, rx, rz, n] of [
    [-13.8, 0.26, 2.48, 1.53, 19],
    [-18.3, 1.12, 2.8, 1.26, 21],
    [-24, -2.55, 3.1, 2.9, 19],
    [-11.87, -3.52, 1.14, 1.2, 7],
  ]) {
    for (let k = 0; k < n; k++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand());
      place(
        0,
        cx + Math.cos(a) * r * rx,
        0.183,
        cz + Math.sin(a) * r * rz,
        0.79 + rand() * 0.94,
        1.0 + rand() * 0.31,
      );
    }
  }
  for (const p of w.props) {
    if (p.name !== "plume") continue;
    const planter = p.y > 0.6;
    if (rand() < (planter ? 0.52 : 0.62))
      place(
        3,
        p.x,
        p.y,
        p.z,
        p.s * (0.25 + rand() * 0.15),
        1.02 + rand() * 0.5,
      );
    else if (rand() < 0.58)
      place(
        rand() < 0.55 ? 1 : 2,
        p.x,
        p.y,
        p.z,
        0.25 + rand() * (planter ? 0.35 : 0.53),
        0.97,
      );
  }
  for (let k = 0; k < 156; k++) {
    const z = 3.65 - rand() * 9,
      x = -11.2 - rand() * 15.5;
    if (z < -4.1 && x > -20) continue;
    place(
      k % 3 === 0 ? 1 : 2,
      x,
      0.183,
      z,
      0.16 + rand() * 0.52,
      1.1 + rand() * 0.44,
    );
  }
  for (const t of w.trees.filter(
    (t) => t.z > -135 && t.z < 65 && Math.abs(t.x) < 25,
  )) {
    for (let k = 0; k < 5; k++) {
      const a = rand() * 6.28;
      place(
        k % 3 === 0 ? 2 : 3,
        t.x + Math.cos(a) * 0.48,
        t.y + 0.019,
        t.z + Math.sin(a) * 0.7,
        0.14 + rand() * 0.34,
        1.17,
      );
    }
  }
  for (const [x, z] of [
    [-10.81, -5.48],
    [-19.9, -6.12],
    [-8.78, 2.45],
    [-12.15, 3.1],
    [10.26, -21],
    [-9.48, -53],
  ]) {
    for (let i = 0; i < 7; i++)
      place(
        i % 2 ? 1 : 2,
        x + (rand() - 0.5) * 0.8,
        0.182,
        z + (rand() - 0.5) * 0.53,
        0.12 + rand() * 0.27,
        1,
      );
  }
  const material = m.botany;
  wind(material, "grass");
  hook(material, "foliar-transmission", (s) => {
    s.uniforms.solarVector = { value: sunDirection };
    s.fragmentShader = "uniform vec3 solarVector;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 lLeaf=normalize(mat3(viewMatrix)*solarVector);
      float transmission=.10+.45*pow(max(0.,dot(-normalize(vViewPosition),lLeaf)),4.);
      float backLight=max(0.,-dot(normal,lLeaf));outgoingLight+=diffuseColor.rgb*vec3(.91,.62,.24)*backLight*transmission;
      #include <opaque_fragment>`,
    );
  });
  // Screen-door transition intervals are complementary and use the same pattern in both LODs.
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: material.map,
    alphaTest: 0.37,
    side: T.DoubleSide,
  });
  wind(depth, "grass");
  m.scannedPlantDepth = depth;
  const uniform = { value: new T.Vector3() },
    blend = (mat) =>
      hook(mat, "botanical-lod", (s) => {
        s.uniforms.eyeForPlants = uniform;
        s.vertexShader =
          "attribute float lodSide;uniform vec3 eyeForPlants;varying float keepPlant;varying float plantLevel;\n" +
          s.vertexShader;
        s.vertexShader = s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n plantLevel=lodSide;keepPlant=smoothstep(30.,42.,distance(instanceMatrix[3].xyz,eyeForPlants));",
        );
        s.fragmentShader =
          "varying float keepPlant;varying float plantLevel;\n" +
          s.fragmentShader;
        s.fragmentShader = s.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\n float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(plantLevel<.5?threshold<keepPlant:threshold>=keepPlant)discard;",
        );
      });
  blend(material);
  blend(depth);
  const levels = [];
  for (const batch of batches.values()) {
    for (let lv = 0; lv < 2; lv++) {
      const geometry = geoms.get(
        "botany" + batch.type + "-" + batch.variant + "-" + lv,
      );
      if (!geometry.getAttribute("lodSide"))
        geometry.setAttribute(
          "lodSide",
          new T.Float32BufferAttribute(
            new Float32Array(geometry.attributes.position.count).fill(lv),
            1,
          ),
        );
      const mesh = new T.InstancedMesh(geometry, material, batch.items.length);
      batch.items.forEach((p, i) => {
        matrix.position.set(p.x, p.y, p.z);
        matrix.rotation.set(
          0.08 * Math.sin(p.angle),
          p.angle,
          0.093 * Math.cos(p.angle * 2),
        );
        matrix.scale.set(p.height * p.splay, p.height, p.height * p.splay);
        matrix.updateMatrix();
        mesh.setMatrixAt(i, matrix.matrix);
        mesh.setColorAt(
          i,
          new T.Color().setRGB(
            0.8 + 0.24 * p.warm,
            0.79 + 0.16 * (1 - p.warm),
            0.67 + 0.19 * (1 - p.warm),
          ),
        );
      });
      mesh.computeBoundingSphere();
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (lv === 0) {
        const low = geoms.get(
          "botany" + batch.type + "-" + batch.variant + "-1",
        );
        const side = new T.Float32BufferAttribute(
          new Float32Array(low.attributes.position.count),
          1,
        );
        plantPasses(scene, mesh, low, { lodSide: side });
      }
      scene.add(mesh);
      levels.push({ mesh, lv });
    }
  }
  return (eye) => {
    uniform.value.copy(eye);
    for (const { mesh, lv } of levels) {
      const s = mesh.boundingSphere,
        d = eye.distanceTo(s.center);
      mesh.visible =
        lv === 0 ? d - s.radius < 42 : d + s.radius > 30 && d - s.radius < 139;
    }
  };
}
