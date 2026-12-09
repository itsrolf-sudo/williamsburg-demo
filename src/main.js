import * as T from "three";
import { soleContact } from "./rain.js";
import { GeometryBatches } from "./geometry.js";
import { createMaterials, clockUniform } from "./materials.js";
import { addBuildings } from "./buildings.js";
import { buildBridge } from "./bridge.js";
import { addStreet, pavementY } from "./street.js";
import { populate } from "./foliage.js";
import { makeSky, setupLight, Cinema } from "./render.js";

const el = (id) => document.getElementById(id);
const stage = el("stage"),
  canvas = el("view"),
  status = el("loadStatus"),
  guide = el("guide"),
  hud = el("hud");
import { loadPlayer, loadCharacter } from "./player.js";
let pedestrianMixer, playerContact, pedestrianContact;
const anchor = new T.Vector3();
let player,
  thirdPerson = true,
  walkWeight = 0;
function follow() {
  if (!player) return;
  player.model.visible = thirdPerson;
  player.model.position.set(anchor.x, anchor.y - eyeHeight, anchor.z);
  cam.position.copy(anchor);
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  if (thirdPerson) {
    const tilt = T.MathUtils.clamp(pitch + 0.028, -0.95, 0.2);
    cam.rotation.x = tilt;
    cam.position.y -= 0.37;
    const x = Math.sin(yaw) * Math.cos(tilt),
      z = Math.cos(yaw) * Math.cos(tilt);
    for (let d = 0.12; d <= 3.96; d += 0.12) {
      const px = anchor.x + x * d,
        pz = anchor.z + z * d;
      if (!openSpace(px, pz)) break;
      cam.position.set(
        px,
        Math.max(
          anchor.y - 0.37 - Math.sin(tilt) * d,
          pavementY(px, pz) + 0.24,
        ),
        pz,
      );
    }
  }
  cam.updateMatrixWorld();
}
const eyeHeight = 1.795;
const world = { blocks: [], poles: [], contacts: [], props: [], trees: [] };
const keys = new Set();
const joy = { x: 0, y: 0 };
let yaw = 0,
  pitch = 0,
  shiftX = -0.187,
  shiftY = 0.354;
let pointer = null,
  locked = false,
  ready = false,
  mode = "auto",
  quality = 1,
  scale = 1,
  moved = false,
  clock = 0,
  animateAt = 0,
  lastInteraction = performance.now();
let renderer,
  cam,
  scene,
  cinema,
  csm,
  plants,
  geometry,
  software = false;
const lastSelection = new T.Vector3(Infinity, 0, 0),
  lastShadow = new T.Vector3(Infinity, 0, 0);
let selYaw = 5,
  selPitch = 5,
  shadowYaw = 5,
  shadowPitch = 5,
  lastShadowTime = -10,
  frames = 0,
  ewma = 0.0166,
  windowTime = 0,
  lastResize = -10;
const params = new URLSearchParams(location.search);
const viewPoints = {
  intersection: {
    position: [0.4, 20.0],
    yaw: 0,
    pitch: 0,
    shift: [-0.187, 0.354],
  },
  rain: {
    position: [-3.65, 8.85],
    target: [-13.07, 1.36, -9.2],
    shift: [0, 0.1],
    fov: 32,
  },
  seating: {
    position: [21.29, 10.85],
    target: [23.6, 0.8, 6.54],
    shift: [0, 0],
    fov: 39,
  },
  side: {
    position: [8.4, 12.35],
    facing: 2.85,
    yaw: -1.68,
    pitch: -0.006,
    shift: [0, 0.08],
  },
  west: {
    position: [-25.4, -88.8],
    yaw: 1.62,
    pitch: 0,
    shift: [0, 0.08],
  },
  basket: {
    position: [-23.24, 8.90],
    target: [-24.64, 0.72, 6.54],
    shift: [0, 0],
    fov: 31,
  },
  hydrant: {
    position: [-5.45, -4.75],
    target: [-7.67, 0.72, -5.55],
    shift: [0, 0],
    fov: 32,
  },
  lamp: {
    position: [-7.94, -1.35],
    target: [-9.21, 1.48, -2.95],
    shift: [0, 0],
    fov: 62,
  },
  garden: {
    position: [-6.4, 3.9],
    target: [-14.6, 1.02, 1.2],
    shift: [0, 0.015],
  },
  mural: {
    position: [-7.18, -0.4],
    target: [-14.06, 6.98, -11.6],
    shift: [0, 0.1],
  },
  bridge: {
    position: [-2.3, -132.0],
    target: [22.3, 29.0, -182.0],
    shift: [0, 0.08],
  },
};
function note(msg, pct) {
  status.textContent = msg;
  el("progress").style.transform = "scaleX(" + pct + ")";
  el("progressText").textContent = Math.round(pct * 100) + "%";
}
function showControls() {
  document.exitPointerLock?.();
  keys.clear();
  joy.x = joy.y = 0;
  guide.showModal();
  el("closeGuide").focus();
}
function closeControls() {
  guide.close();
  canvas.focus({ preventScroll: true });
  lastInteraction = performance.now();
}
el("guideButton").onclick = showControls;
el("closeGuide").onclick = closeControls;
guide.addEventListener("click", (e) => {
  if (e.target === guide) closeControls();
});
async function full() {
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    stage.classList.toggle("local-full");
  }
}
el("fullButton").onclick = full;
function captureWalk() {
  canvas.focus({ preventScroll: true });
  lastInteraction = performance.now();
  if (matchMedia("(pointer:coarse)").matches) {
    stage.classList.add("touch-walk");
    return;
  }
  const hint = el("inputHint");
  hint.textContent = "WASD to walk · Drag to look";
  hint.classList.add("shown");
  setTimeout(() => hint.classList.remove("shown"), 4500);
  try {
    const job = canvas.requestPointerLock?.();
    job?.catch(() => {
      stage.classList.add("drag-mode");
    });
  } catch {
    stage.classList.add("drag-mode");
  }
}
el("walkButton").onclick = captureWalk;
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  if (locked)
    el("inputHint").textContent = "WASD to walk · Esc to release the mouse";
  stage.classList.toggle("walking", locked);
  el("walkText").textContent = locked ? "Walking" : "Walk";
});
function touch() {
  lastInteraction = performance.now();
  stage.classList.remove("resting");
}
function look(dx, dy) {
  yaw -= dx * 0.0025;
  pitch = T.MathUtils.clamp(pitch - dy * 0.00235, -1.22, 1.27);
  touch();
}
canvas.addEventListener("pointerdown", (e) => {
  if (!ready || e.button !== 0) return;
  canvas.focus({ preventScroll: true });
  touch();
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add("drag");
});
canvas.addEventListener("pointermove", (e) => {
  if (!locked && pointer?.id === e.pointerId) {
    look(e.clientX - pointer.x, e.clientY - pointer.y);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(ev, (e) => {
    if (pointer?.id === e.pointerId) {
      pointer = null;
      canvas.classList.remove("drag");
    }
  });
document.addEventListener("mousemove", (e) => {
  if (locked) look(e.movementX, e.movementY);
});
document.addEventListener("keydown", (e) => {
  if (!ready || e.metaKey || e.ctrlKey || e.altKey) return;
  if (guide.open) return;
  if (
    [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "ShiftLeft",
      "ShiftRight",
    ].includes(e.code)
  ) {
    e.preventDefault();
    keys.add(e.code);
    touch();
  }
  if (e.repeat) return;
  if (e.code === "KeyR") {
    e.preventDefault();
    go("intersection");
  }
  if (e.code === "KeyH") stage.classList.toggle("clean");
  if (e.code === "KeyF") full();
  if (e.code === "Slash" || e.code === "KeyI") {
    e.preventDefault();
    showControls();
  }
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  joy.x = joy.y = 0;
  pointer = null;
});
const pad = el("joystick"),
  knob = el("stick");
function steer(e) {
  const r = pad.getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    dist = Math.max(1, Math.hypot(dx, dy) / 27);
  joy.x = dx / dist / 27;
  joy.y = -dy / dist / 27;
  knob.style.transform = "translate(" + dx / dist + "px," + dy / dist + "px)";
  touch();
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  steer(e);
};
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) steer(e);
};
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  pad.addEventListener(type, () => {
    joy.x = joy.y = 0;
    knob.style.transform = "translate(0,0)";
  });
function openSpace(x, z) {
  if (x < -54 || x > 54 || z < -216.9 || z > 76.1) return false;
  const r = 0.24;
  for (const b of world.blocks)
    if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)
      return false;
  for (const [X, Z, rad] of world.poles)
    if ((x - X) ** 2 + (z - Z) ** 2 < (rad + r) ** 2) return false;
  if (x > -22.68 && x < -10.57 && Math.abs(z + 6.27) < r) return false;
  if (z > -11.72 && z < -6.08 && Math.abs(x + 10.76) < r) return false;
  return true;
}
function go(name) {
  if (!cam || !viewPoints[name]) return;
  const v = viewPoints[name];
  if (
    name === "lamp" ||
    name === "hydrant" ||
    name === "basket" ||
    name === "seating"
  ) {
    thirdPerson = false;
    el("perspective").value = "first";
  }
  cam.position.set(
    v.position[0],
    eyeHeight + pavementY(...v.position),
    v.position[1],
  );
  if (v.target) {
    const [x, y, z] = v.target;
    const dx = x - cam.position.x,
      dy = y - cam.position.y,
      dz = z - cam.position.z;
    yaw = Math.atan2(-dx, -dz);
    pitch = Math.atan2(dy, Math.hypot(dx, dz));
  } else {
    yaw = v.yaw;
    pitch = v.pitch;
  }
  anchor.copy(cam.position);
  if (player) player.model.rotation.y = v.facing ?? yaw + Math.PI;
  [shiftX, shiftY] = v.shift;
  cam.fov = v.fov ?? 40.3;
  cam.updateProjectionMatrix();
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  cam.updateMatrixWorld();
  follow();
  moved = false;
  keys.clear();
  lastSelection.x = Infinity;
  lastShadow.x = Infinity;
  csm?.updateFrustums();
  el("viewpoint").value = name;
  touch();
}
el("viewpoint").onchange = (e) => {
  go(e.target.value);
  closeControls();
};
el("resetButton").onclick = () => {
  go("intersection");
  closeControls();
};
el("quality").onchange = (e) => {
  mode = e.target.value;
  quality = mode === "high" ? 2 : mode === "balanced" ? 1 : software ? 0 : 1;
  scale = initialScale();
  resize();
  lastSelection.x = Infinity;
};
function initialScale() {
  const width = stage.clientWidth;
  const target =
    mode === "high"
      ? software
        ? 1920
        : 2880
      : mode === "balanced"
        ? software
          ? 980
          : 1680
        : software
          ? 960
          : 2048;
  return Math.min(devicePixelRatio || 1.0, target / width, 1.65);
}
function shadowResolution() {
  if (!csm) return;
  const sizes =
    mode === "high"
      ? [4096, 2048]
      : software
        ? [1024, 768]
        : quality === 0
          ? [2048, 1024]
          : [3072, 2048];
  csm.lights.forEach((light, i) => {
    const s = light.shadow,
      dim = Math.min(renderer.capabilities.maxTextureSize, sizes[i]);
    if (s.mapSize.width === dim) return;
    s.mapSize.set(dim, dim);
    if (s.map) {
      s.map.dispose();
      s.map = null;
    }
    s.needsUpdate = true;
  });
}
function resize() {
  if (!cinema) return;
  shadowResolution();
  const w = stage.clientWidth,
    h = stage.clientHeight;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  csm.updateFrustums();
  cinema.resize(w, h, scale, quality);
  lastShadow.x = Infinity;
}
new ResizeObserver(() => {
  if (cinema) {
    scale = initialScale();
    resize();
  }
}).observe(stage);
function move(dt) {
  const oldX = anchor.x,
    oldZ = anchor.z;
  let f =
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) +
    joy.y;
  let side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0) + joy.x;
  yaw +=
    ((keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0)) *
    dt *
    1.48;
  const length = Math.hypot(f, side);
  if (length > 0.018) {
    const distance =
      (dt * (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 3.0 : 1.78)) /
      Math.max(1, length);
    const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * side) * distance,
      dz = (-Math.cos(yaw) * f - Math.sin(yaw) * side) * distance;
    if (openSpace(anchor.x + dx, anchor.z)) anchor.x += dx;
    if (openSpace(anchor.x, anchor.z + dz)) anchor.z += dz;
    moved = true;
    touch();
  }
  anchor.y = T.MathUtils.damp(
    anchor.y,
    eyeHeight + pavementY(anchor.x, anchor.z),
    12,
    dt,
  );
  walkWeight = player.update(dt, anchor.x - oldX, anchor.z - oldZ);
  follow();
}
function loop(ms) {
  requestAnimationFrame(loop);
  if (!ready || document.hidden) return;
  const realDt = (ms - animateAt) / 1000;
  animateAt = ms;
  const dt = Math.min(0.1, Math.max(0.001, realDt));
  clock += dt;
  world.updateSignals(ms / 1000);
  pedestrianMixer?.update(dt);
  frames++;
  if (frames > 8 && !guide.open) {
    ewma = 0.925 * ewma + 0.075 * Math.min(0.5, realDt);
    windowTime += realDt;
  }
  move(dt);
  playerContact?.();
  pedestrianContact?.();
  clockUniform.value = clock;
  plants.animate(clock, cam.position);
  if (
    lastSelection.distanceToSquared(cam.position) > 0.36 ||
    Math.abs(yaw - selYaw) > 0.091 ||
    Math.abs(pitch - selPitch) > 0.1
  ) {
    plants.select(cam.position, cam, quality);
    lastSelection.copy(cam.position);
    selYaw = yaw;
    selPitch = pitch;
  }
  const shadows =
    lastShadow.distanceToSquared(cam.position) > 0.012 ||
    Math.abs(yaw - shadowYaw) > 0.011 ||
    Math.abs(pitch - shadowPitch) > 0.018 ||
    clock - lastShadowTime > (software ? 1.4 : 0.24);
  if (shadows) {
    csm.update();
    renderer.shadowMap.needsUpdate = true;
    lastShadow.copy(cam.position);
    shadowYaw = yaw;
    shadowPitch = pitch;
    lastShadowTime = clock;
  }
  if (
    mode === "auto" &&
    frames > 42 &&
    windowTime > 1.7 &&
    clock - lastResize > 1.5
  ) {
    const min = Math.min(
        initialScale(),
        (software ? 730 : 790) / stage.clientWidth,
      ),
      max = initialScale();
    let next = scale;
    if (ewma > 0.019)
      next = Math.max(min, scale * Math.max(0.85, Math.sqrt(0.0167 / ewma)));
    else if (ewma < 0.0148) next = Math.min(max, scale * 1.035);
    if (Math.abs(next - scale) > 0.021) {
      scale = next;
      quality = software ? 0 : scale < max * 0.79 ? 0 : 1;
      resize();
      lastSelection.x = Infinity;
      lastResize = clock;
    }
    windowTime = 0;
  }
  stage.classList.toggle("resting", performance.now() - lastInteraction > 7300);
  cinema.render(scene);
}
async function start() {
  if (window.streetAsset)
    T.DefaultLoadingManager.setURLModifier((u) => window.streetAsset(u));
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
  } catch (e) {
    throw Error(
      "This scene needs WebGL 2. Enable hardware acceleration in your browser, then reload.",
    );
  }
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NoToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  software = info
    ? /swiftshader|llvmpipe|software/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    : false;
  quality = software ? 0 : 1;
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(40.3, 16 / 9, 0.12, 1150);
  const original = cam.updateProjectionMatrix.bind(cam);
  cam.updateProjectionMatrix = () => {
    const authoredFov = cam.fov;
    if (thirdPerson) cam.fov = 51;
    original();
    cam.fov = authoredFov;
    cam.projectionMatrix.elements[8] += thirdPerson ? 0 : shiftX;
    cam.projectionMatrix.elements[9] += thirdPerson ? 0.045 : shiftY;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  };
  const entry = params.get("view");
  const arrival = Object.hasOwn(viewPoints, entry) ? entry : "intersection";
  go(arrival);
  note("Loading materials", 0.024);
  const { m, sky, cloudTransmission, streamDetails } = await createMaterials(
    renderer,
    scene,
    (n) => note("Loading materials", 0.025 + n * 0.48),
  );
  makeSky(scene, sky, cloudTransmission);
  note("Building the block", 0.52);
  await new Promise((r) => setTimeout(r, 16));
  geometry = new GeometryBatches(scene);
  addBuildings(geometry, m, world);
  addStreet(geometry, m, world);
  buildBridge(geometry, m, world);
  geometry.finish();
  [player, plants] = await Promise.all([
    loadPlayer(),
    populate(scene, m, world, (n) =>
      note("Loading trees and street details", 0.59 + n * 0.29),
    ),
  ]);
  scene.add(player.model);
  playerContact = soleContact(player.model, 0);
  csm = setupLight(scene, cam, m, software, cloudTransmission);
  player.model.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    csm.setupMaterial(mesh.material);
  });
  el("perspective").onchange = (e) => {
    thirdPerson = e.target.value === "third";
    follow();
    resize();
  };
  cinema = new Cinema(
    renderer,
    cam,
    csm.lights,
    software,
    scene,
    cloudTransmission,
  );
  scale = initialScale();
  resize();
  go(arrival);
  if (params.get("quality") === "high") {
    mode = "high";
    quality = 2;
    scale = initialScale();
    el("quality").value = "high";
    resize();
  }
  if (params.has("view") && viewPoints[params.get("view")])
    go(params.get("view"));
  plants.select(cam.position, cam, quality);
  plants.animate(0, cam.position);
  csm.update();
  renderer.shadowMap.needsUpdate = true;
  note("Lighting the street", 0.96);
  await new Promise((r) => setTimeout(r, 30));
  cinema.render(scene);
  ready = true;
  window.streetReady = true;
  const pedestrianReady = loadCharacter("assets/pedestrian.glb").then(
    ({ scene: pedestrian, animations }) => {
      const x = -8.35,
        z = 1.65;
      pedestrian.position.set(x, pavementY(x, z), z);
      pedestrian.rotation.y = 0.7;
      pedestrian.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        csm.setupMaterial(mesh.material);
      });
      pedestrianMixer = new T.AnimationMixer(pedestrian);
      pedestrianMixer.clipAction(animations[0]).play();
      pedestrianMixer.update(0);
      scene.add(pedestrian);
      pedestrianContact = soleContact(pedestrian, 4);
      world.poles.push([x, z, 0.27]);
      lastShadow.x = Infinity;
    },
  );
  Promise.all([streamDetails(), pedestrianReady])
    .then(() => {
      window.streetDetailReady = true;
      lastShadow.x = Infinity;
    })
    .catch((e) => {
      console.warn("Detailed material streaming", e);
      window.streetDetailError = String(e);
    });
  window.streetView = {
    view: go,
    details: () => ({
      position: anchor.toArray(),
      cameraPosition: cam.position.toArray(),
      pedestrianIdleTime: pedestrianMixer?.time,
      walkWeight,
      thirdPerson,
      yaw,
      pitch,
      scale,
      quality,
      width: cinema.color.width,
      height: cinema.color.height,
      frameMs: Math.round(ewma * 1000),
      software,
      meshes: geometry.objects.length,
      trees: world.trees.length,
      buildings: world.blocks.length,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      frame: frames,
    }),
    capture: () => {
      cinema.render(scene);
      return canvas.toDataURL("image/png");
    },
  };
  stage.classList.add("ready");
  if (params.has("clean")) stage.classList.add("clean");
  el("loading").setAttribute("aria-hidden", "true");
  hud.inert = false;
  animateAt = performance.now();
  lastInteraction = performance.now();
  requestAnimationFrame(loop);
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  ready = false;
  stage.classList.remove("ready");
  note("Restoring the graphics context", 0);
});
canvas.addEventListener("webglcontextrestored", () => location.reload());
start().catch((err) => {
  console.error(err);
  status.textContent = err.message;
  stage.classList.add("error");
  el("retry").hidden = false;
  el("retry").onclick = () => location.reload();
});
