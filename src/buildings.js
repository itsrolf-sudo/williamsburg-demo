import { storefront, printingHouse } from "./storefronts.js";
import { mill } from "./lofts.js";
import { facadeFrame, random, rectUV, lerp } from "./geometry.js";
import signUV from "./signs.json";

const styles = {
  books: {
    sheet: "tenements",
    crop: [0, 0.331],
    xs: [
      [0.125, 0.271],
      [0.438, 0.587],
      [0.748, 0.901],
    ],
    ys: [
      [0.14, 0.253],
      [0.317, 0.44],
      [0.51, 0.638],
    ],
    entry: [0.438, 0.605],
    shops: [
      [0.069, 0.392],
      [0.642, 0.928],
    ],
    shopY: 0.743,
  },
  klein: {
    sheet: "tenements",
    crop: [0.331, 0.665],
    xs: [
      [0.122, 0.276],
      [0.427, 0.586],
      [0.736, 0.891],
    ],
    ys: [
      [0.139, 0.254],
      [0.312, 0.438],
      [0.505, 0.64],
    ],
    entry: [0.407, 0.591],
    shops: [
      [0.061, 0.345],
      [0.64, 0.945],
    ],
    shopY: 0.743,
  },
  morrow: {
    sheet: "tenements",
    crop: [0.665, 1],
    xs: [
      [0.134, 0.275],
      [0.443, 0.579],
      [0.752, 0.888],
    ],
    ys: [
      [0.14, 0.253],
      [0.321, 0.439],
      [0.51, 0.642],
    ],
    entry: [0.726, 0.907],
    shops: [
      [0.091, 0.389],
      [0.412, 0.689],
    ],
    shopY: 0.742,
  },
  iron: {
    sheet: "warehouses",
    crop: [0, 0.512],
    xs: [
      [0.095, 0.338],
      [0.409, 0.645],
      [0.714, 0.955],
    ],
    ys: [
      [0.11, 0.278],
      [0.329, 0.491],
      [0.54, 0.678],
    ],
    entry: [0.794, 0.948],
    shops: [],
    shopY: 0.758,
    wide: true,
  },
  supply: {
    sheet: "warehouses",
    crop: [0.512, 1],
    xs: [
      [0.1, 0.328],
      [0.404, 0.636],
      [0.711, 0.938],
    ],
    ys: [
      [0.121, 0.251],
      [0.331, 0.464],
      [0.535, 0.676],
    ],
    entry: [0.44, 0.62],
    shops: [
      [0.082, 0.414],
      [0.646, 0.937],
    ],
    shopY: 0.76,
    wide: true,
  },
  brown: {
    sheet: "houses",
    crop: [0, 0.494],
    xs: [
      [0.164, 0.291],
      [0.458, 0.579],
      [0.743, 0.868],
    ],
    ys: [
      [0.127, 0.262],
      [0.326, 0.475],
      [0.544, 0.695],
    ],
    entry: [0.34, 0.696],
    shops: [],
    shopY: 0.784,
  },
  print: {
    sheet: "houses",
    crop: [0.494, 1],
    xs: [
      [0.1, 0.325],
      [0.393, 0.612],
      [0.692, 0.913],
    ],
    ys: [
      [0.15, 0.339],
      [0.423, 0.613],
    ],
    entry: [0.415, 0.583],
    shops: [
      [0.05, 0.375],
      [0.641, 0.937],
    ],
    shopY: 0.738,
    wide: true,
  },
};
const skin = (s, u, v) => [lerp(s.crop[0], s.crop[1], u), v];
const uvrect = (s, l, b, r, t) => [
  skin(s, l, b),
  skin(s, r, b),
  skin(s, r, t),
  skin(s, l, t),
];
const floorY = 0.165;

function reliefFace(g, m, P, width, height, s, hue) {
  const holes = [];
  for (const xr of s.xs)
    for (const yr of s.ys)
      holes.push({
        l: xr[0],
        r: xr[1],
        b: 1 - yr[1],
        t: 1 - yr[0],
        d: -0.172,
        glass: true,
        upper: true,
      });
  holes.push({
    l: s.entry[0],
    r: s.entry[1],
    b: 0,
    t: 1 - s.shopY,
    d: -0.37,
    glass: false,
  });
  for (const xr of s.shops)
    holes.push({
      l: xr[0],
      r: xr[1],
      b: 0.076,
      t: 1 - s.shopY,
      d: -0.1,
      glass: true,
    });
  const xs = [...new Set([0, 1, ...holes.flatMap((w) => [w.l, w.r])])].sort(
    (a, b) => a - b,
  );
  const ys = [
    ...new Set([
      0,
      1,
      0.982,
      0.966,
      0.948,
      ...holes.flatMap((w) => [w.b, w.t]),
    ]),
  ].sort((a, b) => a - b);
  const patch = (u, v) =>
    holes.find((w) => u > w.l && u < w.r && v > w.b && v < w.t);
  const heightAt = (u, v, h) =>
    h?.d ?? (v > 0.982 ? 0.22 : v > 0.966 ? 0.145 : v > 0.948 ? 0.07 : 0);
  const grid = xs.slice(1).map(() => []);
  const point = (u, v, d) => P((u - 0.5) * width, floorY + v * height, d);
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < ys.length - 1; j++) {
      const l = xs[i],
        r = xs[i + 1],
        b = ys[j],
        t = ys[j + 1],
        u = (l + r) * 0.5,
        v = (b + t) * 0.5,
        win = patch(u, v),
        d = heightAt(u, v, win);
      grid[i][j] = d;
      g.quad(
        win?.glass ? m[s.sheet + "Glass"] : m[s.sheet],
        point(l, b, d),
        point(r, b, d),
        point(r, t, d),
        point(l, t, d),
        uvrect(s, l, b, r, t),
        hue,
      );
    }
  const shade = hue.map((a) => a * 0.79);
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < ys.length - 1; j++) {
      const l = xs[i],
        r = xs[i + 1],
        b = ys[j],
        t = ys[j + 1],
        z = grid[i][j],
        zr = grid[i + 1]?.[j] ?? z,
        zt = grid[i][j + 1] ?? z;
      if (z !== zr) {
        const p = [
          point(r, b, z),
          point(r, b, zr),
          point(r, t, zr),
          point(r, t, z),
        ];
        g.quad(m[s.sheet], ...p, uvrect(s, r - 0.007, b, r, t), shade);
      }
      if (z !== zt)
        g.quad(
          m[s.sheet],
          point(l, t, z),
          point(r, t, z),
          point(r, t, zt),
          point(l, t, zt),
          uvrect(s, l, t - 0.006, r, t),
          shade,
        );
    }
  for (const h of holes.filter((v) => v.upper)) {
    const l = h.l - 0.009,
      r = h.r + 0.009,
      b = h.b - 0.008,
      t = h.b + 0.001;
    g.quad(
      m[s.sheet],
      point(l, b, 0.105),
      point(r, b, 0.105),
      point(r, t, 0.105),
      point(l, t, 0.105),
      uvrect(s, l, b, r, t),
      hue,
    );
    g.quad(
      m[s.sheet],
      point(l, t, 0.105),
      point(r, t, 0.105),
      point(r, t, -0.174),
      point(l, t, -0.174),
      uvrect(s, l, b, r, t),
      hue,
    );
    g.quad(
      m[s.sheet],
      point(l, b, 0),
      point(l, b, 0.105),
      point(l, t, 0.105),
      point(l, t, 0),
      uvrect(s, l, b, l + 0.008, t),
      shade,
    );
    g.quad(
      m[s.sheet],
      point(r, b, 0.105),
      point(r, b, 0),
      point(r, t, 0),
      point(r, t, 0.105),
      uvrect(s, r - 0.008, b, r, t),
      shade,
    );
    const rail = h.b + (h.t - h.b) * 0.47;
    g.panel(
      m[s.sheet],
      P,
      (h.l - 0.5) * width,
      floorY + (rail - 0.0015) * height,
      (h.r - 0.5) * width,
      floorY + (rail + 0.0015) * height,
      -0.125,
      uvrect(s, h.l, rail - 0.002, h.r, rail + 0.002),
      hue,
    );
  }
}

function localBox(g, m, P, u, y, d, w, h, depth, tint) {
  const q = P(u, y, d),
    zside = P(1, 0, 0)[0] - P(0, 0, 0)[0];
  g.box(
    m,
    ...q,
    Math.abs(zside) > 0.5 ? w : depth,
    h,
    Math.abs(zside) > 0.5 ? depth : w,
    1,
    tint,
  );
}
function stairs(g, m, P, u, floors, width = 3.36) {
  const edge = 0.96,
    inner = 0.075;
  const beam = (a, b, w, d) => g.beam(m.fireIron, P(...a), P(...b), w, d);
  for (let k = 0; k < floors.length; k++) {
    const y = floors[k],
      l = u - width * 0.5,
      r = u + width * 0.5;
    localBox(g, m.fireIron, P, u, y, edge, width, 0.105, 0.085);
    localBox(g, m.fireIron, P, u, y, inner, width, 0.1, 0.065);
    for (let x = l; x < r + 0.001; x += 0.116)
      beam([x, y - 0.005, inner], [x, y - 0.005, edge], 0.025, 0.064);
    for (const x of [l, r]) {
      localBox(g, m.fireIron, P, x, y - 0.68, 0.048, 0.17, 0.25, 0.06);
      for (const yy of [y - 0.77, y - 0.6])
        g.rod(m.zinc, P(x, yy, 0.077), P(x, yy, 0.092), 0.019, 0.017, 6);

      beam([x, y, edge], [x, y + 1.01, edge], 0.038, 0.038);
      beam([x, y + 1.01, inner], [x, y + 1.01, edge], 0.035, 0.038);
      beam([x, y - 0.75, 0], [x, y - 0.055, edge], 0.055, 0.055);
    }
    beam([l, y + 1.01, edge], [r, y + 1.01, edge], 0.046, 0.042);
    beam([l, y + 0.14, edge], [r, y + 0.14, edge], 0.025, 0.035);
    for (let x = l + 0.13; x < r; x += 0.145)
      beam([x, y + 0.11, edge], [x, y + 1.0, edge], 0.017, 0.022);
    if (k + 1 === floors.length) continue;
    const up = floors[k + 1],
      left = l + 0.25,
      right = r - 0.24,
      begin = k % 2 ? right : left,
      end = k % 2 ? left : right;
    for (const d of [0.18, 0.79]) {
      beam([begin, y + 0.04, d], [end, up + 0.04, d], 0.065, 0.106);
      beam([begin, y + 0.84, d], [end, up + 0.84, d], 0.029, 0.036);
    }
    const steps = Math.round((up - y) / 0.215);
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps,
        x = lerp(begin, end, t),
        yy = lerp(y, up, t);
      localBox(g, m.fireIron, P, x, yy, 0.486, 0.227, 0.037, 0.632);
      if (i % 3 === 0) beam([x, yy, 0.79], [x, yy + 0.78, 0.79], 0.024, 0.027);
    }
  }
  const x = u - width * 0.38,
    y = floors[0];
  for (const v of [x, x + 0.4])
    beam([v, 1.82, edge], [v, y + 0.7, edge], 0.037, 0.04);
  for (let yy = 2; yy < y + 0.4; yy += 0.29)
    beam([x, yy, edge], [x + 0.4, yy, edge], 0.03, 0.033);
}
function aircon(g, m, P, u, y, s = 0.75) {
  localBox(g, m.zinc, P, u, y, 0.18, s, 0.4, 0.49);
  localBox(g, m.vents, P, u, y, 0.429, s * 0.91, 0.309, 0.022);
  for (let i = 0; i < 7; i++)
    localBox(
      g,
      m.zinc,
      P,
      u,
      y - 0.135 + i * 0.043,
      0.446,
      s * 0.85,
      0.013,
      0.027,
    );
  for (const dx of [-0.28, 0.28])
    g.beam(
      m.iron,
      P(u + dx, y - 0.46, 0),
      P(u + dx, y - 0.202, 0.39),
      0.033,
      0.033,
    );
}
function roofTank(g, m, x, y, z, r) {
  const stand = 1.85,
    base = y + stand,
    top = base + r * 2.15;
  for (const a of [-0.65, 0.65])
    for (const b of [-0.65, 0.65]) {
      g.beam(
        m.iron,
        [x + a * r, y, z + b * r],
        [x + a * r, base, z + b * r],
        0.11,
        0.11,
      );
      g.beam(
        m.iron,
        [x + a * r, y, z + b * r],
        [x - a * r, base, z + b * r],
        0.055,
        0.055,
      );
    }
  g.lathe(
    m.tank,
    x,
    z,
    [
      [base - 0.06, 0.02],
      [base, r],
      [top, r],
      [top + 0.01, 0.03],
    ],
    26,
  );
  // Standpipes, access ladder and hoop hardware break the tank silhouette.
  const postX = x + r + 0.16;
  for (const dz of [-0.19, 0.19])
    g.rod(
      m.iron,
      [postX, y + 0.2, z + dz],
      [postX, top + 0.24, z + dz],
      0.023,
      0.023,
      7,
    );
  for (let yy = y + 0.34; yy < top + 0.19; yy += 0.31)
    g.beam(m.zinc, [postX, yy, z - 0.19], [postX, yy, z + 0.19], 0.026, 0.026);
  g.rod(
    m.iron,
    [x + r * 0.81, y + 0.03, z + r * 0.48],
    [x + r * 0.81, base + 0.26, z + r * 0.48],
    0.077,
    0.077,
    12,
  );
  for (let yy = base + 0.16; yy < top; yy += 0.54)
    g.lathe(
      m.iron,
      x,
      z,
      [
        [yy, r + 0.014],
        [yy + 0.043, r + 0.014],
      ],
      26,
    );
  g.lathe(
    m.zinc,
    x,
    z,
    [
      [top - 0.04, r + 0.12],
      [top + 0.59, 0.025],
    ],
    26,
  );
}

export function addBuildings(g, m, world) {
  const rng = random(27391);
  const solid = (x0, z0, x1, z1, h) =>
    world.blocks.push({
      x0: Math.min(x0, x1),
      x1: Math.max(x0, x1),
      z0: Math.min(z0, z1),
      z1: Math.max(z0, z1),
      h,
    });
  function body(P, w, h, depth, tint, hero) {
    const base = 0.155;
    for (const u of [-w / 2, w / 2]) {
      const a = P(u, base, 0),
        b = P(u, base, -depth),
        c = P(u, h + base, -depth),
        d = P(u, h + base, 0);
      if (hero && a[2] > -12 && a[2] < -11) continue;
      g.quad(
        m.brick,
        ...(u < 0 ? [b, a, d, c] : [a, b, c, d]),
        rectUV(0, 0, depth / 2.8, h / 2.8),
        tint,
      );
    }
    g.quad(
      m.brick,
      P(w / 2, base, -depth),
      P(-w / 2, base, -depth),
      P(-w / 2, h + base, -depth),
      P(w / 2, h + base, -depth),
      rectUV(0, 0, w / 2.8, h / 2.8),
      tint,
    );
    g.quad(
      m.roof,
      P(-w / 2, h + base, 0),
      P(w / 2, h + base, 0),
      P(w / 2, h + base, -depth),
      P(-w / 2, h + base, -depth),
      rectUV(0, 0, w / 4, depth / 4),
    );
    const a = P(-w / 2, 0, 0),
      b = P(w / 2, 0, -depth);
    solid(a[0], a[2], b[0], b[2], h);
  }
  function building(x, z, nx, nz, w, h, depth, style, flags = "", serial = 0) {
    const P = facadeFrame(x, z, nx, nz),
      s = styles[style],
      hero = flags.includes("M"),
      heat = rng() * 0.1;
    const tint = [0.91 + heat, 0.92 + heat * 0.65, 0.91 + heat * 0.66];
    body(P, w, h, depth, tint, hero);
    reliefFace(g, m, P, w, h, s, tint);
    // Stone coping, roofing and the cast-iron cornice return all have their own silhouettes.
    localBox(
      g,
      m.coping,
      P,
      0,
      h + 0.205,
      -depth / 2,
      w + 0.063,
      0.12,
      depth + 0.085,
    );
    localBox(g, m.limestone, P, 0, 0.205, 0.018, w, 0.088, 0.12);
    if (hero) {
      const endZ = -11.55,
        endP = facadeFrame(x - depth * 0.5, endZ, 0, 1);
      g.panel(m.mural, endP, -depth / 2, 0.161, depth / 2, h + 0.161, 0.001);
      localBox(
        g,
        m.coping,
        endP,
        0,
        h + 0.23,
        -0.05,
        depth + 0.17,
        0.115,
        0.23,
      );
      const stackX = x - depth * 0.53;
      g.box(
        m.brick,
        stackX,
        h + 2.7,
        endZ - 2.85,
        2.48,
        5.22,
        1.57,
        2.25,
        [1.22, 0.82, 0.65],
      );
      g.box(m.coping, stackX, h + 5.33, endZ - 2.85, 2.66, 0.16, 1.75);
      g.panel(
        m.tag,
        facadeFrame(stackX, endZ - 2.061, 0, 1),
        -1.11,
        h + 0.62,
        1.12,
        h + 1.8,
        0.002,
      );
      for (const d of [1.2, 3.65, 6.1]) {
        const p = P(-w / 2 + 0.61 + d * 0.22, h + 1.0, -d * 1.08);
        g.lathe(
          m.zinc,
          p[0],
          p[2],
          [
            [h + 0.24, 0.26],
            [h + 1.19 + d * 0.09, 0.26],
            [h + 1.27 + d * 0.09, 0.33],
            [h + 1.39 + d * 0.09, 0.1],
          ],
          12,
        );
      }
      stairs(
        g,
        m,
        facadeFrame(x - depth, endZ - 2.8, -1, 0),
        0,
        [3.75, 7.3, 10.9],
        2.87,
      );
      for (let f = 0; f < 8; f++)
        g.rod(
          m.iron,
          endP(-depth / 2 + f * 1.2, h + 0.25, -0.42),
          endP(-depth / 2 + f * 1.2, h + 0.89, -0.42),
          0.019,
          0.019,
          5,
        );
      g.beam(
        m.iron,
        endP(-depth / 2, h + 0.88, -0.42),
        endP(depth / 2, h + 0.88, -0.42),
        0.048,
        0.04,
      );
    }
    if (flags.includes("F")) {
      const floors = s.ys.map((y) => floorY + h * (1 - y[1]) - 0.045).reverse();
      stairs(g, m, P, -w * 0.14, floors, Math.min(3.65, w * 0.49));
    }
    if (flags.includes("T")) {
      const p = P(w * 0.14, h, -depth * 0.51);
      roofTank(g, m, p[0], h + 0.28, p[2], 1.36);
    }
    const chimneys = 1 + (serial % 3);
    for (let i = 0; i < chimneys; i++) {
      const u = (rng() - 0.5) * w * 0.81,
        dd = -depth * (0.14 + 0.68 * rng()),
        ht = 0.65 + 1.35 * rng(),
        p = P(u, h + 0.24 + ht / 2, dd);
      g.box(m.brick, ...p, 0.55, ht, 0.65, 1.8);
      g.box(m.coping, p[0], h + 0.24 + ht, p[2], 0.66, 0.1, 0.76);
      g.rod(
        m.terracotta,
        [p[0], h + ht + 0.24, p[2]],
        [p[0], h + ht + 0.59, p[2]],
        0.13,
        0.14,
        8,
      );
    }
    if (serial % 3 === 0) {
      const p = P(w * 0.26, h + 0.58, -depth * 0.52);
      g.box(m.zinc, ...p, 1.45, 0.64, 0.95);
      for (let i = 0; i < 4; i++)
        g.box(
          m.vents,
          p[0] - 0.47 + i * 0.31,
          p[1] + 0.333,
          p[2],
          0.19,
          0.02,
          0.61,
        );
    }
    for (let i = 0; i < (flags.includes("A") ? 3 : 1); i++) {
      const c = s.xs[(serial + i) % s.xs.length],
        r = s.ys[(serial + i * 2) % s.ys.length];
      aircon(
        g,
        m,
        P,
        ((c[0] + c[1]) * 0.5 - 0.5) * w,
        0.2 + (1 - r[1]) * h + 0.19,
        0.55 + rng() * 0.32,
      );
    }
    if (flags.includes("C")) {
      const u = w * 0.12,
        y = floorY + h * 0.266,
        extent = Math.min(4.9, w * 0.58);
      g.quad(
        m.canvas,
        P(u - extent / 2, y - 0.36, 1.09),
        P(u + extent / 2, y - 0.36, 1.09),
        P(u + extent / 2, y, 0.03),
        P(u - extent / 2, y, 0.03),
        rectUV(0, 0, extent, 1),
      );
      g.panel(
        m.canvas,
        P,
        u - extent / 2,
        y - 0.55,
        u + extent / 2,
        y - 0.36,
        1.09,
      );
      for (const d of [-extent / 2, extent / 2])
        g.beam(
          m.iron,
          P(u + d, y - 0.8, 0),
          P(u + d, y - 0.36, 1.09),
          0.025,
          0.029,
        );
    }
    if (flags.includes("S")) {
      const y = floorY + h * 0.253,
        u = w * 0.35;
      g.beam(m.iron, P(u, y + 0.51, 0.02), P(u, y + 0.51, 1.06), 0.046, 0.06);
      const p = P(u, y, 0.69),
        sideP = facadeFrame(p[0], p[2], nz, -nx),
        r = signUV[style === "morrow" ? "cafe" : "iron"];
      localBox(g, m.iron, sideP, 0, y, 0, 0.74, 0.77, 0.067);
      g.panel(
        m.signs,
        sideP,
        -0.36,
        y - 0.37,
        0.36,
        y + 0.37,
        0.036,
        rectUV(...r),
      );
      g.panel(
        m.signs,
        sideP,
        0.36,
        y - 0.37,
        -0.36,
        y + 0.37,
        -0.036,
        rectUV(...r),
      );
    }
    if (serial % 2 === 0)
      g.rod(
        m.zinc,
        P(-w * 0.48, 0.25, 0.13),
        P(-w * 0.48, h - 0.32, 0.13),
        0.051,
        0.06,
        8,
      );
    if (serial % 3 !== 0)
      for (let i = 0; i < 2 + (serial % 3); i++) {
        const u = -w * 0.462 + (i % 2) * 0.29,
          y = 0.68 + Math.floor(i / 2) * 0.52 + rng() * 0.12;
        g.panel(
          m.signs,
          P,
          u,
          y,
          u + 0.26,
          y + 0.39,
          0.016,
          rectUV(...signUV["post" + (1 + ((serial + i) % 4))]),
        );
      }
  }
  const left = [
    ["iron", 14.0, 15.13, 9.26, "MFSA"],
    ["klein", 8.1, 16.9, 10.1, "F"],
    ["books", 10.6, 15.35, 11.9, "FT"],
    ["brown", 7.3, 13.6, 12.1, ""],
    ["supply", 13.7, 13.15, 14.3, "AC"],
    ["morrow", 8.2, 15.8, 10.2, "FS"],
    ["print", 8.6, 11.5, 13.5, "C"],
  ];
  const right = [
    ["morrow", 11.7, 18.4, 11.7, "FSC"],
    ["brown", 7.85, 16.3, 12.3, "A"],
    ["books", 9.4, 17.65, 12.6, "F"],
    ["print", 10.3, 10.3, 13.8, "SC"],
    ["klein", 8.25, 12.6, 11.1, "F"],
    ["supply", 13.75, 9.9, 14.3, "AT"],
    ["iron", 12.3, 8.1, 14.7, "S"],
  ];
  let id = 0;
  function row(side, start, items, xline) {
    let near = start;
    for (const [s, w, h, d, f] of items) {
      const mid = near - w / 2;
      building(
        xline +
          (side > 0 && mid < -34 && mid > -79
            ? Math.min(7, (-mid - 34) * 0.26)
            : 0) +
          (id % 3 === 0 && !f.includes("M") ? side * 0.17 : 0),
        mid,
        -side,
        0,
        w,
        h,
        d,
        s,
        f,
        id++,
      );
      near -= w + 0.038;
    }
    return near;
  }
  row(-1, -11.55, left, -9.45);
  row(1, 4.55, right, 11.18);
  row(
    -1,
    -98.9,
    [
      ["print", 12.4, 11.9, 12, "C"],
      ["morrow", 9.1, 14.2, 11, "F"],
      ["supply", 14.7, 11.95, 15, "S"],
      ["brown", 7.9, 14, 11, ""],
      ["iron", 14.6, 9.3, 15, "T"],
      ["books", 8.3, 12.9, 11, "F"],
    ],
    -10.62,
  );
  row(
    1,
    -97.8,
    [
      ["iron", 17.3, 9.0, 15, ""],
      ["klein", 8.5, 14.0, 12, "F"],
      ["print", 11.25, 9.8, 13, "C"],
      ["brown", 7.3, 12.8, 13, ""],
      ["supply", 13.4, 10.5, 12, "A"],
    ],
    12.1,
  );
  // The cross streets and the block behind the arrival camera are modeled as well.
  for (const side of [-1, 1]) {
    row(
      side,
      77,
      side < 0
        ? [
            ["supply", 13, 14, 13, "A"],
            ["brown", 8, 15.2, 11, ""],
            ["books", 9, 14.8, 12, "F"],
            ["print", 11, 11, 13, "C"],
            ["klein", 9, 16.5, 11, "F"],
          ]
        : [
            ["morrow", 9, 15.4, 11, "FS"],
            ["iron", 14, 12.8, 14, "T"],
            ["books", 9, 16.1, 13, "F"],
            ["brown", 8.1, 13.9, 12, ""],
            ["supply", 12.6, 14.3, 13, "A"],
          ],
      side < 0 ? -10.1 : 11.1,
    );
    for (const frontZ of [4.6, 28.2, -79.6, -101.5]) {
      const nz = frontZ === 28.2 || frontZ === -79.6 ? -1 : 1;
      let length = 0;
      const offset = side < 0 && frontZ === 4.6 ? 33.0 : 25.8;
      for (let i = 0; i < 3; i++) {
        const w = [11.1, 8.4, 12.55][i],
          s = ["klein", "print", "iron", "morrow", "books", "brown", "supply"][
            (i + id) % 7
          ];
        // A low loading bay and its open delivery lane admit late sun from the north.
        if (nz === 1 && i === 1) {
          const cx = side * (offset + length + w * 0.5);
          const f = facadeFrame(cx, frontZ, 0, nz);
          body(f, w, 3.42, 7, [0.93, 0.87, 0.81], false);
          storefront(g, m, f, w - 0.15, 3.42, 2);
          localBox(g, m.coping, f, 0, 3.65, -3.48, w + 0.12, 0.16, 7.23);
          length += w + 3.85;
          id++;
          continue;
        }
        building(
          side * (offset + length + w * 0.5),
          frontZ,
          0,
          nz,
          w,
          10.5 + (id % 4) * 1.47,
          10,
          s,
          i === 1 ? "FST" : i === 0 ? "FA" : "S",
          id++,
        );
        if (i === 0 || (i === 2 && frontZ < 0)) {
          const face = facadeFrame(
            side * (offset + length + w * 0.5),
            frontZ,
            0,
            nz,
          );
          const tile =
            frontZ > 0
              ? side > 0
                ? nz > 0
                  ? 3
                  : 2
                : nz > 0
                  ? 2
                  : 1
              : i === 2
                ? 2
                : side > 0
                  ? 0
                  : 3;
          storefront(g, m, face, Math.min(w - 0.44, 7.65), 3.42, tile);
        }
        length += w + 0.075;
      }
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const s = ["iron", "print", "books", "brown", "supply"][i];
      building(
        side * (23 + i * 8.5),
        -187 - (i % 2) * 5,
        0,
        1,
        8.43,
        8.7 + (i % 3) * 3.2,
        14,
        s,
        i === 0 ? "T" : "",
        id++,
      );
    }
  building(-8.75, -203.0, 0, 1, 11.4, 6.7, 6.5, "iron", "", id++);
  building(13.2, -209.1, 0, 1, 10.5, 7.2, 7.5, "print", "", id++);
  // Perimeter blocks keep the short side streets enclosed from every walkable corner.
  for (const east of [-1, 1])
    for (const z of [15, -88]) {
      if (east === 1 && z === 15) continue;
      for (let i = 0; i < 3; i++)
        building(
          east * 72.7,
          z + (i - 1) * 11,
          -east,
          0,
          11,
          11 + i * 1.35,
          12,
          ["iron", "supply", "print"][(i + (east > 0 ? 1 : 0)) % 3],
          i === 1 ? "FC" : "AT",
          id++,
        );
    }
  for (let i = 0; i < 5; i++)
    building(
      (i - 2) * 10.5,
      105,
      0,
      -1,
      10.5,
      12 + (i % 3) * 2.2,
      13,
      ["print", "brown", "iron", "books", "supply"][i],
      i % 2 ? "C" : "T",
      id++,
    );
  // Wrap the corner shop around the previously exposed Wythe Avenue party wall.
  storefront(g, m, facadeFrame(15.37, 4.55, 0, 1), 7.72, 3.64, 0);
  storefront(g, m, facadeFrame(21.05, 4.55, 0, 1), 3.43, 3.37, 2);
  g.panel(
    m.ghostSign,
    facadeFrame(16.96, 4.55, 0, 1),
    -4.65,
    6.82,
    4.65,
    11.34,
    0.011,
  );
  // The opposite corner has a shuttered service bay, a utility conduit and handbills.
  const service = facadeFrame(17.51,24.148,0,-1);
  storefront(g,m,service,5.76,3.48,2);
  for (const [u,y,index] of [[-3.41,.92,2],[-3.14,1.08,4],[-3.56,1.44,1],[-3.26,1.61,3]]) {
    g.panel(m.signs,service,u,y,u+.25,y+.36,.012,rectUV(...signUV["post"+index]));
  }
  const pipe = u => service(u,.24,.066);
  g.rod(m.zinc,pipe(3.38),service(3.38,7.15,.066),.032,.032,10);
  for (const y of [.77,2.04,3.86,5.54]) localBox(g,m.fireIron,service,3.38,y,.055,.125,.053,.12);
  const printer = facadeFrame(68.5, 16.2, -1, 0);
  body(printer, 32.8, 17.2, 13.6, [0.9, 0.86, 0.77], false);
  printingHouse(g, m, printer, 32.8, 17.2);
  roofTank(g, m, 72.8, 17.46, 13.7, 1.69);
  // Return wings close the view beyond the terminal storefront.
  for (const [cx, cz, nz] of [
    [62.5, 4.6, 1],
    [64.6, 28.2, -1],
    [-65.3, 28.2, -1],
    [-66.2, -101.5, 1],
    [65.0, -79.6, -1],
  ])
    building(cx, cz, 0, nz, 12.3, 9.84, 9.3, "supply", "FA", id++);
  storefront(g, m, facadeFrame(-72.7, -88, 1, 0), 8.9, 3.62, 0);

  // Industrial sheds set back beyond the fenced loading yard, visible through the gap beside the mural.
  for (const [x, z, w, h, d, serial] of [
    [-55.1, -43.4, 22.5, 12.1, 13.1, 4],
    [-37.65, -33.4, 9.1, 6.93, 9.7, 2],
    [-56.8, -21.8, 9.4, 9.5, 7.2, 11],
  ]) {
    mill(g, m, x, z, w, h, d, serial, true);
    solid(x - w / 2, z - d, x + w / 2, z, h);
  }
  return { building };
}
