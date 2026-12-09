import * as T from "three";

// The reflection and shadow passes cannot resolve the finest twigs and midribs.
export function plantPasses(scene, mesh, source, attributes = {}) {
  const geometry = new T.BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, a] of Object.entries(source.attributes))
    geometry.setAttribute(name, a);
  for (const [name, a] of Object.entries(attributes))
    geometry.setAttribute(name, a);
  geometry.boundingSphere = source.boundingSphere;
  mesh.userData.reflectionGeometry = geometry;
  const shadow = new T.BufferGeometry();
  shadow.setIndex(geometry.index);
  for (const [name, a] of Object.entries(geometry.attributes))
    shadow.setAttribute(name, a);
  shadow.boundingSphere = geometry.boundingSphere;
  shadow.setDrawRange(0, 0);
  const proxy = new T.InstancedMesh(shadow, mesh.material, 1);
  proxy.instanceMatrix = mesh.instanceMatrix;
  proxy.count = 0;
  proxy.frustumCulled = false;
  proxy.castShadow = true;
  proxy.customDepthMaterial = mesh.customDepthMaterial;
  proxy.matrixAutoUpdate = false;
  proxy.onBeforeShadow = () => {
    proxy.count = mesh.visible ? mesh.count : 0;
    shadow.setDrawRange(0, shadow.index.count);
  };
  proxy.onAfterShadow = () => {
    proxy.count = 0;
    shadow.setDrawRange(0, 0);
  };
  mesh.castShadow = false;
  scene.add(proxy);
}
