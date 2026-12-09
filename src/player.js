import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export function loadCharacter(path) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return loader.loadAsync(window.streetAsset?.(path) ?? path);
}

export async function loadPlayer() {
  const { scene: model, animations } = await loadCharacter("assets/player.glb");
  const [idleClip, walkClip] = animations;
  // Remove forward root travel only. Keep lateral balance and vertical hip motion.
  const hips = walkClip.tracks.find((track) => track.name === "Hips.position");
  const values = hips.values;
  const stride = values[values.length - 1] - values[2];
  for (let i = 0; i < hips.times.length; i++) {
    values[i * 3 + 2] -= (stride * hips.times[i]) / walkClip.duration;
  }
  const mixer = new T.AnimationMixer(model);
  const idle = mixer.clipAction(idleClip).play();
  const walk = mixer.clipAction(walkClip).play();
  walk.setEffectiveWeight(0);
  let weight = 0;
  return {
    model,
    update(dt, dx, dz) {
      const speed = Math.hypot(dx, dz) / dt;
      weight = T.MathUtils.damp(weight, speed > 0.03 ? 1 : 0, 13, dt);
      if (speed > 0.03) {
        const turn = Math.atan2(dx, dz) - model.rotation.y;
        model.rotation.y +=
          Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt));
      }
      walk.timeScale = Math.max(0.45, (speed * walkClip.duration) / stride);
      walk.setEffectiveWeight(weight);
      idle.setEffectiveWeight(1 - weight);
      mixer.update(dt);
      return weight;
    },
  };
}
