import { masonryFinish } from "./block-finishes.js";
import { rainSurface } from "./rain.js";
import * as T from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export const clockUniform = { value: 0 };
export const sunDirection = new T.Vector3(0.15, 0.21, -1).normalize();
const compressed = new Set(
  "botany botany-n specimens specimens-n loft loft-n asphalt brick concrete cracked ground tenements warehouses houses mural-wall asphalt-n concrete-n brick-n mural-wall-n tenements-n warehouses-n houses-n signs".split(
    " ",
  ),
);
const normalNames = new Set([
  "curb-furniture-n",
  "printing-n",
  "hydrant-n",
  "botany-n",
  "specimens-n",
  "loft-n",
  "slabs-n",
  "tenements-n",
  "warehouses-n",
  "houses-n",
  "mural-wall-n",
  "asphalt-n",
  "brick-n",
  "concrete-n",
  "steel-n",
]);
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function hook(material, key, fn) {
  const old = material.onBeforeCompile;
  material.onBeforeCompile = function (s, r) {
    old.call(this, s, r);
    fn(s);
  };
  const prev = material.customProgramCacheKey();
  material.customProgramCacheKey = () => prev + key;
}
export function wind(material, kind) {
  hook(material, "wind-" + kind, (s) => {
    s.uniforms.streetTime = clockUniform;
    s.vertexShader = "uniform float streetTime;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 origin=instanceMatrix[3].xyz;
        vec3 plantPosition=(instanceMatrix*vec4(transformed,1.)).xyz;
        float gust=.69+.31*sin(streetTime*.41-dot(plantPosition.xz,vec2(.091,.047)));
        float wave=gust*(sin(streetTime*.83-dot(plantPosition.xz,vec2(.33,.16)))+.38*sin(streetTime*1.47+plantPosition.z*.69));
        float bend=pow(max(transformed.y,0.),1.72);
        vec2 sway=vec2(bend*wave*${kind === "grass" ? ".063" : ".0055"},
        bend*sin(streetTime*.67+plantPosition.x*.49)*${kind === "grass" ? ".036" : ".0027"});
        vec2 east=normalize(instanceMatrix[0].xz),north=normalize(instanceMatrix[2].xz);
        transformed.xz+=vec2(dot(sway,east),dot(sway,north));
        ${kind === "leaf" ? "transformed.x+=.007*sin(streetTime*2.4+position.x*3.9+position.y*5.8);" : ""}
      #endif`,
    );
  });
}
export async function createMaterials(renderer, scene, progress) {
  const loader = new T.TextureLoader(),
    basis = new KTX2Loader()
      .setTranscoderPath("assets/codecs/")
      .setWorkerLimit(2)
      .detectSupport(renderer);
  const gl = renderer.getContext();
  const compressedSupported =
    gl.getExtension("WEBGL_compressed_texture_s3tc") ||
    gl.getExtension("WEBGL_compressed_texture_astc") ||
    gl.getExtension("WEBGL_compressed_texture_etc");
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 12),
    cache = new Map();
  let done = 0;
  const names = [
    "sky",
    "cloud-light",
    "masonry-relief",
    "carton",
    "asphalt",
    "asphalt-n",
    "asphalt-arm",
    "asphalt-d",
    "road-weather",
    "loft",
    "loft-n",
    "rain-field",
    "specimens",
    "specimens-n",
    "botany",
    "botany-n",
    "slabs",
    "slabs-n",
    "slabs-arm",
    "understory",
    "cracked",
    "concrete",
    "concrete-n",
    "concrete-arm",
    "brick",
    "brick-n",
    "brick-arm",
    "brick-d",
    "ground",
    "steel",
    "steel-n",
    "mural-wall",
    "mural-wall-n",
    "tenements",
    "warehouses",
    "houses",
    "tenements-n",
    "warehouses-n",
    "houses-n",
    "treebark",
    "leaves",
    "grass",
    "lamp-finish",
    "lamp-arm",
    "hydrant-n",
    "hydrant-arm",
    "hydrant",
    "manhole",
    "bin",
    "bin-arm",
    "curb-furniture",
    "curb-furniture-arm",
    "curb-furniture-n",
    "shopfronts",
    "printing",
    "printing-n",
    "shop-glow",
    "corner-lettering",
    "printers-mark",
    "bag",
    "utility",
    "signs",
    "paint",
    "bike",
  ];
  const wrapping = new Set(
    "masonry-relief carton asphalt asphalt-n asphalt-arm asphalt-d road-weather cracked concrete concrete-n concrete-arm brick brick-n brick-arm brick-d ground steel steel-n".split(
      " ",
    ),
  );
  async function texture(n, preview = false) {
    let t;
    if (preview) {
      t = await loader.loadAsync("assets/previews/" + n + ".webp");
    } else if (
      compressedSupported &&
      (compressed.has(n) || n === "masonry-relief") &&
      !window.streetUncompressed
    ) {
      try {
        t = await basis.loadAsync("assets/" + n + ".ktx2");
      } catch {
        t = await loader.loadAsync("assets/" + n + ".webp");
      }
    } else t = await loader.loadAsync("assets/" + n + ".webp");
    t.colorSpace =
      n === "cloud-light" ||
      n === "masonry-relief" ||
      n === "rain-field" ||
      n === "road-weather" ||
      normalNames.has(n) ||
      n.endsWith("-arm") ||
      n.endsWith("-d")
        ? T.NoColorSpace
        : T.SRGBColorSpace;
    t.anisotropy = anisotropy;
    if (wrapping.has(n)) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  async function get(n) {
    const t = await texture(n, compressed.has(n));
    cache.set(n, t);
    progress(++done / (names.length + 1));
    return t;
  }
  // Load the foreground color maps first. Detail and reflection data stream on separate requests.
  const first = [
    "sky",
    "mural-wall",
    "tenements",
    "warehouses",
    "houses",
    "asphalt",
    "brick",
    "concrete",
  ];
  await Promise.all(first.map(get));
  const envJob = new RGBELoader().loadAsync("assets/light.hdr");
  await Promise.all(names.filter((n) => !first.includes(n)).map(get));
  const env = await envJob;
  env.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const filtered = pmrem.fromEquirectangular(env);
  scene.environment = filtered.texture;
  scene.environmentIntensity = 0.89;
  pmrem.dispose();
  env.dispose();
  progress(1);
  const tx = (n) => cache.get(n);
  const crackUniform = { value: tx("cracked") };
  const std = (args = {}) =>
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.83,
      metalness: 0,
      ...args,
    });
  const stone = (tex, rs = 1) =>
    std({
      map: tx(tex),
      normalMap: tx(tex + "-n"),
      roughnessMap: tx(tex + "-arm"),
      roughness: rs,
    });
  const m = {};
  m.road = stone("asphalt", 1.0);
  m.road.normalScale.set(1.08, 1.08);
  m.sidewalk = stone("concrete", 1);
  m.sidewalk.roughness = 0.89;
  m.sidewalk.roughnessMap = null;
  m.sidewalk.normalScale.set(0.69, 0.69);
  m.sidewalk.color.setRGB(0.8, 0.82, 0.86);
  m.slabs = stone("slabs", 1);
  m.slabs.color.setRGB(0.93, 0.91, 0.88);
  m.slabs.normalScale.set(0.58, 0.58);
  m.slabs.userData.cast = false;
  m.understory = std({
    map: tx("understory"),
    side: T.DoubleSide,
    alphaTest: 0.43,
    alphaToCoverage: true,
    roughness: 0.82,
  });
  m.curb = stone("concrete", 0.98);
  m.curb.side = T.DoubleSide;
  m.curb.normalScale.set(0.72, 0.72);
  m.curb.color.setRGB(1.01, 0.95, 0.85);
  m.brick = stone("brick", 1);
  m.brick.normalScale.set(0.83, 0.83);
  m.roof = std({
    map: tx("asphalt"),
    color: 0xb0a79a,
    roughness: 0.98,
    side: T.DoubleSide,
  });
  m.mural = std({
    color: new T.Color(1.19, 1.21, 1.22),
    map: tx("mural-wall"),
    normalMap: tx("mural-wall-n"),
    normalScale: new T.Vector2(0.51, 0.51),
    roughness: 0.91,
  });
  for (const n of ["tenements", "warehouses", "houses"]) {
    m[n] = std({
      map: tx(n),
      normalMap: tx(n + "-n"),
      normalScale: new T.Vector2(0.48, 0.48),
      side: T.DoubleSide,
      roughness: 0.87,
    });
    m[n + "Glass"] = std({
      map: tx(n),
      metalness: 0.045,
      roughness: 0.32,
      envMapIntensity: 0.58,
      side: T.DoubleSide,
    });
  }
  m.steel = std({
    map: tx("steel"),
    normalMap: tx("steel-n"),
    normalScale: new T.Vector2(0.13, 0.13),
    metalness: 0.51,
    roughness: 0.65,
    side: T.DoubleSide,
  });
  m.steel.color.setRGB(0.98, 1.04, 1.08);
  m.iron = std({
    color: 0x414646,
    metalness: 0.53,
    roughness: 0.51,
    side: T.DoubleSide,
  });
  m.cable = std({ color: 0x3f403e, metalness: 0.59, roughness: 0.56 });
  m.wire = m.cable.clone();
  m.wire.userData.cast = false;
  m.rivet = std({ color: 0x59605e, metalness: 0.74, roughness: 0.44 });
  m.zinc = std({ color: 0x91918b, metalness: 0.68, roughness: 0.56 });
  m.coping = std({ map: tx("concrete"), color: 0xa29486, roughness: 0.82 });
  m.terracotta = std({ map: tx("brick"), color: 0xb78265, roughness: 0.93 });
  m.limestone = std({ map: tx("concrete"), color: 0xd3c6b2, roughness: 0.92 });
  m.vents = std({ color: 0x292e30, roughness: 0.68, metalness: 0.38 });
  m.tank = std({ map: tx("treebark"), color: 0xbeb49b, roughness: 0.79 });
  m.canvas = std({ color: 0x344437, roughness: 0.98, side: T.DoubleSide });
  m.pier = std({
    map: tx("concrete"),
    normalMap: tx("concrete-n"),
    normalScale: new T.Vector2(0.47, 0.47),
    color: 0xc5b9a6,
  });
  m.bridgeRoad = m.roof;
  m.galvanized = std({ color: 0x82817b, metalness: 0.75, roughness: 0.46 });
  m.ceramic = std({ color: 0x87a19a, roughness: 0.24, metalness: 0.22 });
  m.enamel = new T.MeshPhysicalMaterial({
    color: 0x393e3e,
    metalness: 0.47,
    roughness: 0.38,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
    vertexColors: true,
  });
  m.lampFinish = std({
    map: tx("lamp-finish"),
    roughnessMap: tx("lamp-arm"),
    metalnessMap: tx("lamp-arm"),
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.56,
  });
  m.globe = new T.MeshPhysicalMaterial({
    color: 0xcdd5cf,
    metalness: 0.16,
    roughness: 0.105,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.37,
    depthWrite: false,
  });
  m.globe.userData.cast = false;
  m.bulb = std({
    color: 0xf6d2a2,
    emissive: 0xffbb76,
    emissiveIntensity: 2.8,
    roughness: 0.28,
  });
  m.hatch = std({ color: 0x656663, metalness: 0.63, roughness: 0.56 });
  const tread = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = "#777";
    c.fillRect(0, 0, w, h);
    for (let j = -1; j < 9; j++)
      for (let i = -1; i < 9; i++) {
        const x = i * 32,
          y = j * 32,
          dir = (i + j) % 2 === 0 ? 1 : -1;
        c.beginPath();
        c.moveTo(x - 9, y - 9 * dir);
        c.quadraticCurveTo(x - 2, y + 5 * dir, x + 9, y + 9 * dir);
        c.quadraticCurveTo(x + 2, y - 5 * dir, x - 9, y - 9 * dir);
        c.fillStyle = "#ddd";
        c.fill();
      }
  });
  tread.colorSpace = T.NoColorSpace;
  tread.wrapS = tread.wrapT = T.RepeatWrapping;
  tread.repeat.set(3.2, 3.2);
  tread.anisotropy = anisotropy;
  m.hatch.bumpMap = tread;
  m.hatch.bumpScale = 0.0025;
  m.signs = std({
    map: tx("signs"),
    roughness: 0.75,
    side: T.DoubleSide,
    alphaTest: 0.36,
  });
  m.paper = std({
    map: tx("signs"),
    roughness: 0.98,
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  m.seam = std({ color: 0x514c45, side: T.DoubleSide, roughness: 0.95 });
  m.paint = std({
    map: tx("paint"),
    transparent: true,
    opacity: 0.93,
    roughness: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  m.bike = std({
    map: tx("bike"),
    transparent: true,
    opacity: 0.93,
    roughness: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const mat of [m.paint, m.bike]) {
    hook(mat, "striping-wear", (shader) => {
      shader.uniforms.streetWear = { value: tx("road-weather") };
      shader.vertexShader = "varying vec2 paintMeters;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n paintMeters=(modelMatrix*vec4(position,1.)).xz;",
      );
      shader.fragmentShader =
        "uniform sampler2D streetWear;varying vec2 paintMeters;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 grit=texture2D(streetWear,paintMeters*.49).rgb;
        float wheelWear=smoothstep(.25,.85,texture2D(streetWear,paintMeters*vec2(.49,.082)).r);
        diffuseColor.rgb*=.76+.17*grit.b;diffuseColor.a*=(.76+.24*grit.b)*(1.-.46*wheelWear);`,
      );
    });
  }
  m.sealant = std({
    color: 0x373b3d,
    roughness: 0.71,
    metalness: 0.05,
    side: T.DoubleSide,
  });
  m.sealant.userData.cast = false;
  hook(m.sealant, "tar-aggregate", (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+.12*(reflectedLight.directSpecular+reflectedLight.indirectSpecular);\n#include <opaque_fragment>",
    );
  });
  m.edging = std({ color: 0x705445, metalness: 0.52, roughness: 0.64 });
  m.soil = std({ map: tx("ground"), color: 0xac9877, roughness: 0.98 });
  m.yard = std({ map: tx("ground"), color: 0xb4a797, roughness: 0.89 });
  m.planter = std({
    map: tx("slabs"),
    normalMap: tx("slabs-n"),
    normalScale: new T.Vector2(0.54, 0.54),
    roughnessMap: tx("slabs-arm"),
    roughness: 0.95,
    color: 0xc4b6a2,
    side: T.DoubleSide,
  });
  hook(m.planter, "weathered-planter", (shader) => {
    shader.vertexShader = "varying vec3 castPoint;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n castPoint=position;vMapUv=fract(vMapUv*.78)*.465+.012;vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;",
    );
    shader.fragmentShader = "varying vec3 castPoint;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float stain=(1.-smoothstep(.16,.68,castPoint.y))*(.76+.24*sin(dot(castPoint.xz,vec2(12.9,8.3))));
      diffuseColor.rgb*=mix(vec3(1.04,1.02,1.),vec3(.52,.56,.52),stain);`,
    );
  });
  m.distant = std({ map: tx("ground"), color: 0x88867c });
  m.skyline = std({ map: tx("warehouses"), color: 0xbec0c4, roughness: 1 });
  m.horizon = std({ map: tx("brick"), color: 0x988d7d });
  m.water = std({ color: 0x687b80, metalness: 0.34, roughness: 0.23 });
  const chain = canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.lineCap = "round";
    for (const slope of [-1, 1])
      for (let i = -5; i <= 7; i++) {
        const x = i * 64;
        c.strokeStyle = "#444745";
        c.lineWidth = 4.6;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + slope * 256, 256);
        c.stroke();
        c.strokeStyle = "#9b9688";
        c.lineWidth = 1.65;
        c.beginPath();
        c.moveTo(x - 0.6, 0.1);
        c.lineTo(x + slope * 256 - 0.6, 256);
        c.stroke();
      }
  });
  chain.wrapS = chain.wrapT = T.RepeatWrapping;
  chain.anisotropy = anisotropy;
  m.chain = std({
    map: chain,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    alphaTest: 0.005,
    metalness: 0.6,
    roughness: 0.54,
  });
  m.chain.forceSinglePass = true;
  m.chain.userData.cast = false;
  const ao = canvasTexture(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, "rgba(22,17,12,.53)");
    gr.addColorStop(0.3, "rgba(22,17,12,.30)");
    gr.addColorStop(1, "rgba(22,17,12,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
  });
  m.contact = new T.MeshBasicMaterial({
    map: ao,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const tag = canvasTexture(512, 256, (c) => {
    c.translate(25, 144);
    c.transform(1, -0.11, -0.21, 1, 0, 0);
    c.font = "900 140px sans-serif";
    c.lineJoin = "round";
    c.lineWidth = 22;
    c.strokeStyle = "#25272a";
    c.strokeText("REKO", 0, 0);
    c.lineWidth = 3;
    c.strokeStyle = "#b0afaa";
    c.fillStyle = "#a7a4a0";
    c.fillText("REKO", 0, 0);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(18, 21);
    c.quadraticCurveTo(186, 38, 375, 3);
    c.stroke();
  });
  m.tag = std({ map: tag, alphaTest: 0.43, roughness: 0.95 });
  for (const obj of [
    m.seam,
    m.paint,
    m.bike,
    m.contact,
    m.tag,
    m.paper,
    m.water,
    m.distant,
    m.road,
    m.sidewalk,
    m.soil,
    m.yard,
  ])
    obj.userData.cast = false;
  m.treeWood = std({
    map: tx("treebark"),
    vertexColors: false,
    roughness: 0.94,
  });
  m.leaves = std({
    map: tx("leaves"),
    alphaTest: 0.28,
    alphaToCoverage: true,
    color: new T.Color(0.85, 0.87, 0.84),
    roughness: 0.86,
    side: T.DoubleSide,
    metalness: 0,
  });
  wind(m.treeWood, "wood");
  wind(m.leaves, "leaf");
  hook(m.leaves, "foliage-transmission", (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 sunInView=normalize(mat3(viewMatrix)*vec3(.150,.210,-1.));
    float through=(.07+.37*pow(max(0.,dot(-normalize(vViewPosition),sunInView)),3.))*max(0.,-dot(normal,sunInView));
    outgoingLight+=diffuseColor.rgb*vec3(1.0,.72,.35)*through;
    #include <opaque_fragment>`,
    );
  });
  for (const n of ["hydrant", "manhole", "bin", "bag", "utility", "grass"])
    m[n] = std({
      map: tx(n),
      vertexColors: false,
      roughness:
        { manhole: 0.59, hydrant: 0.65, bag: 0.4, utility: 0.65 }[n] ?? 0.8,
      metalness: ["hydrant", "manhole", "bin", "utility"].includes(n) ? 0.4 : 0,
      ...(n === "grass"
        ? { alphaTest: 0.37, side: T.DoubleSide, alphaToCoverage: true }
        : {}),
    });
  Object.assign(m.hydrant, {
    normalMap: tx("hydrant-n"),
    normalScale: new T.Vector2(0.7, 0.7),
    roughnessMap: tx("hydrant-arm"),
    metalnessMap: tx("hydrant-arm"),
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.25,
  });
  Object.assign(m.bin, {
    roughnessMap: tx("bin-arm"),
    metalnessMap: tx("bin-arm"),
    roughness: 1,
    metalness: 1,
    side: T.DoubleSide,
    envMapIntensity: 1.18,
  });
  m.printBrick = std({
    map: tx("printing"),
    normalMap: tx("printing-n"),
    normalScale: new T.Vector2(0.66, 0.66),
    roughness: 0.88,
  });
  m.printGlass = std({
    map: tx("printing"),
    roughness: 0.29,
    metalness: 0.09,
    emissive: 0xa88058,
    emissiveMap: tx("printing"),
    emissiveIntensity: 0.25,
  });
  m.mailbox = std({
    map: tx("curb-furniture"),
    normalMap: tx("curb-furniture-n"),
    normalScale: new T.Vector2(0.65, 0.65),
    roughnessMap: tx("curb-furniture-arm"),
    metalnessMap: tx("curb-furniture-arm"),
    metalness: 1,
    roughness: 1,
  });
  m.bench = m.mailbox;
  m.fireIron = std({
    map: tx("steel"),
    normalMap: tx("steel-n"),
    normalScale: new T.Vector2(0.27, 0.27),
    color: 0x565455,
    roughness: 0.63,
    metalness: 0.54,
  });
  m.facadeMetal = std({ map: tx("steel"), roughness: 0.6, metalness: 0.41 });
  m.facadeMetal.userData.drawDistance = { value: 59 };
  hook(m.facadeMetal, "hardware-distance", (s) => {
    s.uniforms.hardwareDistance = m.facadeMetal.userData.drawDistance;
    s.fragmentShader = "uniform float hardwareDistance;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `#include <alphatest_fragment>
      vec3 rel=(vec4(vViewPosition,0.)*viewMatrix).xyz;
      float fade=smoothstep(hardwareDistance-12.,hardwareDistance,length(rel.xz));
      float dither=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(dither<fade)discard;`,
    );
  });
  m.signalHousing = std({
    color: 0xe1a634,
    map: tx("steel"),
    roughness: 0.54,
    metalness: 0.25,
    side: T.DoubleSide,
  });
  m.signalLens = std({ color: 0x282c29, roughness: 0.27, metalness: 0.16 });
  m.signalGreen = std({
    color: 0x39736b,
    emissive: 0x3fc6a6,
    emissiveIntensity: 0.95,
    roughness: 0.24,
  });
  m.signalRed = std({
    color: 0x8e4031,
    emissive: 0xe4391b,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  m.carton = std({ map: tx("carton"), roughness: 0.94 });
  m.packingTape = std({ color: 0x997c51, roughness: 0.42 });
  m.warningPlate = std({
    color: 0x765146,
    roughness: 0.78,
    metalness: 0.13,
    side: T.DoubleSide,
  });
  m.warningStud = std({ color: 0x8e6856, roughness: 0.62, metalness: 0.22 });
  m.shopPaint = std({
    map: tx("shopfronts"),
    roughness: 0.69,
    metalness: 0.06,
  });
  m.cornerLettering = std({
    map: tx("corner-lettering"),
    roughness: 0.53,
    metalness: 0.14,
  });
  m.shopTrim = std({ color: 0x3f322a, roughness: 0.61, side: T.DoubleSide });
  m.shopGlass = std({
    map: tx("shopfronts"),
    roughness: 0.23,
    metalness: 0.1,
    emissive: 0xffdeb3,
    emissiveMap: tx("shop-glow"),
    emissiveIntensity: 1.06,
  });
  // A dielectric front pane reflects the street above the recessed shop display.
  m.displayPane = std({
    color: 0x96a4a8,
    roughness: 0.135,
    metalness: 0.04,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  m.displayPane.userData.cast = false;
  hook(m.displayPane, "display-fresnel", (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float grazing=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),4.);
      diffuseColor.a=.065+.41*grazing;
      outgoingLight=reflectedLight.indirectSpecular*3.+reflectedLight.directSpecular+diffuseColor.rgb*.07;
      #include <opaque_fragment>`,
    );
  });
  m.crockery = std({ color: 0xc8b59d, roughness: 0.28 });
  m.ghostSign = std({
    map: tx("printers-mark"),
    roughness: 0.96,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  m.ghostSign.userData.cast = false;
  m.plume = std({
    color: new T.Color(0.84, 0.78, 0.67),
    roughness: 0.85,
    side: T.DoubleSide,
  });
  wind(m.plume, "grass");
  m.utility.color.setRGB(0.53, 0.6, 0.59);
  wind(m.grass, "grass");
  hook(m.road, "aggregate", (s) => {
    s.vertexShader = "varying vec2 roadWorld;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n roadWorld=(modelMatrix*vec4(position,1.)).xz;",
    );
    s.uniforms.streetCracks = crackUniform;
    s.uniforms.roadWeather = { value: tx("road-weather") };
    s.fragmentShader =
      `varying vec2 roadWorld; uniform sampler2D roadWeather; uniform sampler2D streetCracks;
      float repairDist(vec2 p,vec2 size){vec2 d=abs(p)-(size-vec2(.16));return length(max(vec2(0.),d))+min(max(d.x,d.y),0.)-.16;}
      ` + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      vec2 broadUv=mat2(.952,.306,-.306,.952)*vMapUv*.307+vec2(.123,.481);
      vec3 cracks=texture2D(streetCracks,broadUv).rgb;
      vec3 wear=texture2D(roadWeather,vMapUv*.54).rgb;
      float wetCoverage=smoothstep(.46,.81,wear.r)*smoothstep(.10,.79,wear.g);
      float tracking=exp(-pow(abs(abs(roadWorld.x+.5)-2.35)/.44,2.));
      float boundary=min(min(repairDist(roadWorld-vec2(-.81,12.2),vec2(1.65,2.8)),repairDist(roadWorld-vec2(-4.57,-22.4),vec2(.735,2.72))),min(repairDist(roadWorld-vec2(1.84,-62.2),vec2(1.4,2.11)),repairDist(roadWorld-vec2(.8,-7.9),vec2(.75,1.3))));
      boundary=min(boundary,min(repairDist(roadWorld-vec2(-1.13,-109.1),vec2(2.65,1.1)),repairDist(roadWorld-vec2(4.9,35.7),vec2(1.06,1.85))));
      boundary=min(boundary,min(repairDist(roadWorld-vec2(23.2,11.1),vec2(4.22,.76)),repairDist(roadWorld-vec2(36.5,16.2),vec2(.91,3.25))));
      boundary=min(boundary,min(repairDist(roadWorld-vec2(-29.,-90.7),vec2(2.4,1.23)),repairDist(roadWorld-vec2(-33.5,14.2),vec2(2.14,.92))));
      boundary+=(texture2D(roadWeather,roadWorld*.137).r-.5)*.19+(wear.b-.5)*.031;
      float repaired=1.-smoothstep(-.052,.077,boundary);
      float tarEdge=1.-smoothstep(.009,.062,abs(boundary));
      vec2 streetWheels = vec2(abs(roadWorld.y-16.),abs(roadWorld.y+90.3));
      float crossTracks=exp(-pow(abs(min(streetWheels.x,streetWheels.y)-2.2)/.52,2.));
      float oil=mix(tracking,crossTracks,smoothstep(8.,12.,abs(roadWorld.x)))*wear.g;
      wetCoverage=clamp(.88*wetCoverage+.24*oil,0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,cracks,.39)*(.63+.61*wear.b)*(1.-.24*wetCoverage-.07*oil);
      vec3 freshMix=texture2D(map,vMapUv*1.61+vec2(.37,.73)).rgb*vec3(.73,.78,.85);
      diffuseColor.rgb=mix(diffuseColor.rgb,freshMix,.54*repaired)*(1.-.18*tarEdge);
      wetCoverage*=1.-.40*repaired;`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      roughnessFactor=mix(.93,.47,wetCoverage)*(.89+.13*wear.b);`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*mix(.26,1.,wetCoverage);
      #include <opaque_fragment>`,
    );
  });
  for (const mat of [m.steel, m.cable, m.rivet]) {
    hook(mat, "altitude-haze", (s) => {
      s.vertexShader = "varying float altitude;\n" + s.vertexShader;
      s.vertexShader = s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n altitude=(modelMatrix*vec4(position,1.)).y;",
      );
      s.fragmentShader = "varying float altitude;\n" + s.fragmentShader;
      s.fragmentShader = s.fragmentShader.replace(
        "#include <fog_fragment>",
        `#ifdef USE_FOG
        float haze=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*mix(.92,.20,smoothstep(7.,67.,altitude)));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);
        #endif`,
      );
    });
  }
  hook(m.brick, "shallow-mortar", (s) => {
    s.uniforms.reliefHeight = { value: tx("brick-d") };
    s.fragmentShader = "uniform sampler2D reliefHeight;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 shift=vec2(dot(normalize(dFdx(vViewPosition)),normalize(vViewPosition)),dot(normalize(dFdy(vViewPosition)),normalize(vViewPosition)));
    vec2 relief=vMapUv+shift*(texture2D(reliefHeight,vMapUv).r-.5)*.0014;
    diffuseColor*=texture2D(map,relief);`,
    );
  });
  m.loft = std({
    map: tx("loft"),
    normalMap: tx("loft-n"),
    normalScale: new T.Vector2(0.6, 0.6),
    roughness: 0.91,
  });
  m.loftGlass = std({
    map: tx("loft"),
    roughness: 0.29,
    metalness: 0.31,
    color: 0xd1d3d0,
  });
  m.reveal = std({
    map: tx("brick"),
    color: 0x9e8e82,
    roughness: 0.91,
    side: T.DoubleSide,
  });
  m.botany = std({
    map: tx("botany"),
    normalMap: tx("botany-n"),
    normalScale: new T.Vector2(0.6, 0.6),
    vertexColors: false,
    roughness: 0.83,
    alphaTest: 0.37,
    side: T.DoubleSide,
  });
  m.specimens = std({
    map: tx("specimens"),
    normalMap: tx("specimens-n"),
    normalScale: new T.Vector2(0.66, 0.66),
    vertexColors: true,
    roughness: 0.8,
    alphaTest: 0.41,
    side: T.DoubleSide,
  });
  for (const n of [
    "brick",
    "mural",
    "tenements",
    "houses",
    "warehouses",
    "loft",
    "printBrick",
    "reveal",
  ]) {
    masonryFinish(m[n], hook, tx("masonry-relief"), n === "mural");
  }
  hook(m.canvas, "woven-canvas", (s) => {
    s.vertexShader = "varying vec3 fabricPosition;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n fabricPosition=position;",
    );
    s.fragmentShader = "varying vec3 fabricPosition;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    float weave=sin(dot(fabricPosition,vec3(213.,221.,217.)))*sin(dot(fabricPosition,vec3(131.,-201.,277.)));
    diffuseColor.rgb*=1.+.045*weave*(1.-smoothstep(2.,6.,length(vViewPosition)));`,
    );
  });
  hook(m.paper, "loose-paper", (s) => {
    s.uniforms.weatherClock = clockUniform;
    s.vertexShader = "uniform float weatherClock;\n" + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    float pinned=fract(uv.x*4.)*.65+.35*fract(uv.y*4.);
    transformed.y+=.009*pinned*pinned*(1.+sin(weatherClock*2.6+position.x*3.+position.z*.8));`,
    );
  });
  for (const mat of [m.road, m.slabs, m.sidewalk, m.curb])
    rainSurface(mat, tx("rain-field"), mat !== m.road);
  const streetRadiance = await new RGBELoader().loadAsync(
    "assets/street-light.hdr",
  );
  streetRadiance.mapping = T.EquirectangularReflectionMapping;
  const streetGenerator = new T.PMREMGenerator(renderer);
  const streetProbe = streetGenerator.fromEquirectangular(streetRadiance);
  for (const mat of [
    m.road,
    m.iron,
    m.loftGlass,
    m.globe,
    m.enamel,
    m.lampFinish,
    m.hydrant,
    m.bin,
    m.mailbox,
    m.shopGlass,
    m.displayPane,
    m.signalLens,
    m.hatch,
    m.slabs,
    m.zinc,
    m.galvanized,
    m.curb,
    m.sidewalk,
    ...["houses", "warehouses", "tenements"].map((n) => m[n + "Glass"]),
  ])
    mat.envMap = streetProbe.texture;
  m.road.envMapIntensity = 0.7;
  m.iron.envMapIntensity = 1.12;
  m.enamel.envMapIntensity = 1.56;
  m.globe.envMapIntensity = 1.9;
  for (const n of ["houses", "warehouses", "tenements"])
    m[n + "Glass"].envMapIntensity = 1.36;
  streetGenerator.dispose();
  streetRadiance.dispose();
  async function streamDetails() {
    const queue = [
      "botany",
      "specimens",
      "loft",
      "botany-n",
      "specimens-n",
      "loft-n",
      "mural-wall",
      "tenements",
      "warehouses",
      "asphalt",
      "brick",
      "concrete",
      "signs",
      "houses",
      "cracked",
      "ground",
      "mural-wall-n",
      "asphalt-n",
      "tenements-n",
      "warehouses-n",
      "houses-n",
      "concrete-n",
      "brick-n",
    ];
    async function next() {
      while (queue.length) {
        const name = queue.shift(),
          old = cache.get(name);
        const full = await texture(name);
        cache.set(name, full);
        for (const material of new Set(Object.values(m)))
          for (const slot of [
            "map",
            "normalMap",
            "roughnessMap",
            "displacementMap",
          ]) {
            if (material[slot] === old) material[slot] = full;
          }
        if (name === "cracked") crackUniform.value = full;
        old.dispose();
      }
    }
    await Promise.all([next(), next()]);
    basis.dispose();
  }
  return {
    m,
    sky: tx("sky"),
    cloudTransmission: tx("cloud-light"),
    streamDetails,
  };
}
