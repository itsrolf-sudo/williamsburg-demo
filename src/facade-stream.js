import * as T from "three";
import tiles from "./detail-tiles.json";

// Base elevations always draw. Small hardware streams ahead of the camera and
// drops out of GPU memory only after the player has left the entire block.
export function facadeStream(scene, material, decoder) {
  const cells = tiles.map((tile) => ({
    ...tile,
    mesh: null,
    pending: null,
    distance: Infinity,
    retry: 0,
  }));
  let active = 0;
  function schedule() {
    const now = performance.now();
    const next = cells
      .filter(
        (c) =>
          !c.mesh && !c.pending && c.distance < c.prefetch && c.retry <= now,
      )
      .sort((a, b) => a.distance - b.distance);
    for (const c of next) {
      if (active === 2) break;
      const path = "assets/details/" + c.key + ".drc";
      active++;
      c.pending = decoder
        .loadAsync(window.streetAsset?.(path) ?? path)
        .then((geometry) => {
          if (c.distance > 120) {
            geometry.dispose();
            return;
          }
          const mesh = new T.Mesh(geometry, material);
          mesh.position.fromArray(c.center);
          mesh.updateMatrix();
          mesh.matrixAutoUpdate = false;
          mesh.castShadow = false;
          mesh.receiveShadow = true;
          mesh.visible = c.distance < c.drawDistance;
          c.mesh = mesh;
          scene.add(mesh);
        })
        .catch((e) => {
          c.retry = performance.now() + 20000;
          console.warn("Facade detail", c.key, e);
        })
        .finally(() => {
          c.pending = null;
          active--;
          schedule();
        });
    }
  }
  return (eye, quality) => {
    material.userData.drawDistance.value = [41, 59, 78][quality];
    for (const c of cells) {
      c.distance = Math.max(
        0,
        Math.hypot(eye.x - c.center[0], eye.z - c.center[2]) - c.radius,
      );
      c.drawDistance = material.userData.drawDistance.value;
      c.prefetch = c.drawDistance + 24;
      if (c.mesh) {
        c.mesh.visible = c.distance < c.drawDistance;
        if (c.distance > c.prefetch + 43) {
          scene.remove(c.mesh);
          c.mesh.geometry.dispose();
          c.mesh = null;
        }
      }
    }
    schedule();
  };
}
