import { constructionBarrel } from "./barrel.js";
import * as T from "three";
import { random, facadeFrame, rectUV, lerp } from "./geometry.js";
import { finishBlock } from "./block-hardware.js";
import { cornerHardware } from "./corner-hardware.js";
import { lantern, cellarDoor, yardPlanter } from "./fixtures.js";
import { mill } from "./lofts.js";
import signs from "./signs.json";
export const leftEdge = -6.78,
  rightEdge = 7.71;
export const blocksZ = [
  [-226, -98],
  [-82.6, 7.35],
  [24.65, 112],
];
// Irregular settlement at the edge of small failed asphalt repairs.
const failures = [
  [-4.78, 12.63, 0.77, 0.59],
  [3.89, 17.66, 0.65, 0.4],
  [-5.47, -28.5, 0.54, 0.94],
  [2.41, -73.1, 0.93, 0.67],
];
export function asphaltY(x, z) {
  let grade =
    0.013 +
    0.034 * Math.max(0, 1 - Math.abs((x - 0.3) / 8)) +
    0.003 * Math.sin(z * 0.31 + x * 1.3);
  for (const [cx, cz, rx, rz] of failures) {
    if (Math.abs(x - cx) > rx * 1.15 || Math.abs(z - cz) > rz * 1.15) continue;
    const r =
      Math.hypot((x - cx) / rx, (z - cz) / rz) +
      0.045 * Math.sin(x * 12.9 + z * 3.2) +
      0.035 * Math.cos(z * 16);
    grade -= 0.046 * (1 - Math.min(1, Math.max(0, (r - 0.55) / 0.47)));
  }
  return grade;
}
// Matching ramp geometry and walking height at each cross-street crossing.
export function rampDrop(x, z) {
  const offset = Math.abs(x - (x < 0 ? leftEdge - 8.09 : rightEdge + 8.09));
  const flare = Math.min(1, Math.max(0, (2.35 - offset) / 1.57));
  if (!flare) return 0;
  for (const [lo, hi] of blocksZ) {
    const depth = Math.min(z - lo, hi - z);
    if (depth >= -0.002 && depth < 1.68)
      return 0.135 * flare * Math.max(0, 1 - depth / 1.68);
  }
  return 0;
}
export function pavementY(x, z) {
  if (x >= leftEdge && x <= rightEdge) return asphaltY(x, z);
  for (const [lo, hi] of blocksZ) {
    if (z < lo || z > hi) continue;
    const inset = x < leftEdge ? leftEdge - x : x - rightEdge,
      r = 2.55;
    if (inset < r) {
      const dz = r - Math.sqrt(Math.max(0, r * r - (r - inset) ** 2));
      if (z < lo + dz || z > hi - dz) continue;
    }
    return 0.163 - rampDrop(x, z);
  }
  return asphaltY(x, z);
}
function sign(g, m, P, x, y, w, h, name, d = 0.03) {
  g.panel(
    m.signs,
    P,
    x - w / 2,
    y - h / 2,
    x + w / 2,
    y + h / 2,
    d,
    rectUV(...signs[name]),
  );
}
function sidewalk(g, m, side, z0, z1) {
  const edge = side < 0 ? leftEdge : rightEdge,
    r = 2.55,
    far = 73;
  const Q = (u, z) => [edge + side * u, z];
  const points = [Q(far, z0), Q(r, z0)];
  for (let i = 1; i <= 12; i++) {
    const a = (Math.PI * 0.5 * i) / 12;
    points.push(Q(r - r * Math.sin(a), z0 + r - r * Math.cos(a)));
  }
  points.push(Q(0, z1 - r));
  for (let i = 1; i <= 12; i++) {
    const a = (Math.PI * 0.5 * i) / 12;
    points.push(Q(r - r * Math.cos(a), z1 - r + r * Math.sin(a)));
  }
  points.push(Q(far, z1));
  // Notches remove the level subgrade where the concrete slopes down to street level.
  const basePoints = [
    points[0],
    Q(10.45, z0),
    Q(10.45, z0 + 1.7),
    Q(5.73, z0 + 1.7),
    Q(5.73, z0),
    ...points.slice(1, -1),
    Q(5.73, z1),
    Q(5.73, z1 - 1.7),
    Q(10.45, z1 - 1.7),
    Q(10.45, z1),
    points.at(-1),
  ];
  for (const z of [z0, z1]) {
    const [l, r] = [edge + side * 5.73, edge + side * 10.45].sort(
      (a, b) => a - b,
    );
    g.floor(
      m.sidewalk,
      l,
      z === z0 ? z : z - 1.7,
      r,
      z === z0 ? z + 1.7 : z,
      0.019,
      3.2,
    );
  }
  const contour = basePoints.map(([x, z]) => new T.Vector2(x, -z));
  const indices = T.ShapeUtils.triangulateShape(contour, []);
  for (const tr of indices) {
    const a = tr.map((i) => [basePoints[i][0], 0.163, basePoints[i][1]]);
    g.tri(
      m.sidewalk,
      ...a,
      a.map(([x, y, z]) => [x / 3.2, -z / 3.2]),
    );
  }
  const rng = random(623 + Math.round(z1 * 17) + (side + 1) * 94);
  // Individual granite kerbstones follow both corner radii.
  for (let i = 1; i < points.length; i++) {
    const [x0, a] = points[i - 1],
      [x1, b] = points[i],
      l = Math.hypot(x1 - x0, b - a),
      num = Math.max(1, Math.ceil(l / 1.31));
    for (let j = 0; j < num; j++) {
      const start = (j + 0.008) / num,
        end = (j + 0.994) / num;
      const X = lerp(x0, x1, start),
        Z = lerp(a, b, start),
        xx = lerp(x0, x1, end),
        zz = lerp(a, b, end);
      const nx = ((b - a) / l) * side,
        nz = ((x0 - x1) / l) * side;
      const k = 0.82 + rng() * 0.24,
        c = [k, k * 0.98, k * 0.94],
        yy = 0.157 + rng() * 0.005;
      g.quad(
        m.curb,
        [X, 0, Z],
        [xx, 0, zz],
        [xx, yy - rampDrop(xx, zz), zz],
        [X, yy - rampDrop(X, Z), Z],
        rectUV(rng(), 0, 1.2, 0.22),
        c,
      );
      g.quad(
        m.curb,
        [X, yy - rampDrop(X, Z), Z],
        [xx, yy - rampDrop(xx, zz), zz],
        [
          xx + nx * 0.24,
          0.166 - rampDrop(xx + nx * 0.24, zz + nz * 0.24),
          zz + nz * 0.24,
        ],
        [
          X + nx * 0.24,
          0.166 - rampDrop(X + nx * 0.24, Z + nz * 0.24),
          Z + nz * 0.24,
        ],
        rectUV(0, 0, 1.12, 0.28),
        c,
      );
    }
  }
  // Poured flags follow the rounded corner; paired UV quadrants carry distinct damage.
  const radiusInset = (z) => {
    const dz = Math.min(z - z0, z1 - z, r);
    return r - Math.sqrt(Math.max(0, 2 * r * dz - dz * dz));
  };
  const span = z1 - z0,
    rows = Math.round(span / 1.6),
    depth = span / rows;
  for (let row = 0; row < rows; row++) {
    const za = z0 + row * depth + 0.008,
      zb = za + depth - 0.016;
    const crosswalk = row < 3 || row >= rows - 3;
    const stop = crosswalk ? far : 4.85;
    for (let u = 0.24; u < stop; u += 1.57) {
      const right = Math.min(stop, u + 1.554);
      if (right <= u + 0.02) continue;
      const cell = Math.floor(rng() * 4),
        flip = rng() > 0.5,
        rot = Math.floor(rng() * 4);
      const height = 0.1675 + rng() * 0.002,
        c = 0.78 + rng() * 0.27;
      const uv = (inset, z) => {
        let x = (inset - u) / 1.554,
          y = (z - za) / (zb - za);
        if (flip) x = 1 - x;
        for (let j = 0; j < rot; j++) [x, y] = [y, 1 - x];
        return [
          ((cell % 2) + 0.009 + x * 0.982) / 2,
          (Math.floor(cell / 2) + 0.009 + y * 0.982) / 2,
        ];
      };
      // Follow the first curved slabs at finer intervals so no triangle overhangs the curb.
      const n = za - z0 < r || z1 - zb < r ? 8 : 1;
      for (let k = 0; k < n; k++) {
        const a = lerp(za, zb, k / n),
          b = lerp(za, zb, (k + 1) / n);
        const left = (z) =>
          Math.min(right, Math.max(u, radiusInset(z) + 0.245));
        if (left(a) >= right && left(b) >= right) continue;
        const t = [
          [left(a), a],
          [left(b), b],
          [right, b],
          [right, a],
        ];
        if (side < 0) t.reverse();
        g.quad(
          m.slabs,
          ...t.map(([v, z]) => [
            edge + side * v,
            height - rampDrop(edge + side * v, z),
            z,
          ]),
          t.map(([v, z]) => uv(v, z)),
          [c, c * (0.985 + rng() * 0.012), c * 0.98],
          t.map(() => [0, 1, 0]),
        );
      }
    }
  }
  for (const [z, dr] of [
    [z0, 1],
    [z1, -1],
  ]) {
    const cx = edge + side * 8.09;
    const corner = (dx, dep) => [
      cx + dx,
      0.174 - rampDrop(cx + dx, z + dr * dep),
      z + dr * dep,
    ];
    const plate = [
      corner(-0.68, 0.29),
      corner(0.68, 0.29),
      corner(0.68, 0.79),
      corner(-0.68, 0.79),
    ];
    if (dr > 0) plate.reverse();
    g.quad(m.warningPlate, ...plate);
    for (let a = -6; a <= 6; a++)
      for (let b = 0; b < 5; b++) {
        const [x, y, zz] = corner(a * 0.104, 0.337 + b * 0.102);
        g.rod(m.warningStud, [x, y, zz], [x, y + 0.008, zz], 0.014, 0.008, 8);
      }
  }
}
function roadPaint(g, m, x, z, w, d, bike = false, angle = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const map = (u, v) => {
    const X = x + u * c - v * s,
      Z = z + u * s + v * c;
    return [X, asphaltY(X, Z) + 0.008, Z];
  };
  g.quad(
    bike ? m.bike : m.paint,
    map(-w / 2, d / 2),
    map(w / 2, d / 2),
    map(w / 2, -d / 2),
    map(-w / 2, -d / 2),
  );
}
function fence(g, m, a, b, height, gated = false) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz),
    w = dx / len,
    h = dz / len,
    base = 0.167;
  const P = (u, y, n = 0) => [a[0] + w * u - h * n, y, a[1] + h * u + w * n];
  g.quad(
    m.chain,
    P(0, base + 0.055),
    P(len, base + 0.055),
    P(len, height),
    P(0, height),
    rectUV(0, 0, len / 0.395, (height - base) / 0.395),
  );
  const no = Math.ceil(len / 2.45);
  for (let i = 0; i <= no; i++) {
    const u = (len * i) / no;
    g.rod(m.galvanized, P(u, base), P(u, height + 0.12), 0.033, 0.034, 8);
    g.rod(m.zinc, P(u, height + 0.12), P(u, height + 0.17), 0.04, 0.023, 8);
  }
  for (const y of [base + 0.1, height])
    g.rod(m.galvanized, P(0, y), P(len, y), 0.027, 0.027, 8);
  if (gated) {
    const c = len * 0.56;
    for (const u of [c - 1.36, c + 1.36])
      g.rod(
        m.zinc,
        P(u, base + 0.09, 0.035),
        P(u, height + 0.05, 0.035),
        0.04,
        0.04,
        7,
      );
    g.beam(
      m.galvanized,
      P(c - 1.36, 0.32, 0.035),
      P(c + 1.36, height - 0.16, 0.035),
      0.035,
      0.034,
    );
    const f = facadeFrame(...[a[0] + w * c, a[1] + h * c, -h, w]);
    sign(g, m, f, 0, 1.46, 0.84, 0.48, "gate", 0.07);
    for (const y of [height + 0.18, height + 0.33])
      g.rod(m.iron, P(0, y), P(len, y), 0.0045, 0.0045, 4);
  }
}
function utilityPole(g, m, x, z) {
  g.rod(m.tank, [x, 0.16, z], [x + 0.08, 10.0, z + 0.045], 0.145, 0.083, 12);
  // Tacked bills follow the pole taper. Leave timber showing between older notices.
  const billRows = [
    [0.81, 0.29, 0.075],
    [1.26, 0.39, 0.125],
    [1.96, 0.22, 0.08],
  ];
  for (const [i, [y, height, span]] of billRows.entries()) {
    const uv = signs["post" + (1 + (Math.abs(Math.round(x) + i) % 4))];
    const heading = (x + i * 1.2) % 6.28;
    function onPole(u, h) {
      const a = heading + ((u - 0.5) * span) / 0.137;
      const t = (h - 0.16) / 9.84,
        radius = 0.1475 - 0.062 * t;
      return [
        x + 0.08 * t + Math.sin(a) * radius,
        h,
        z + 0.045 * t + Math.cos(a) * radius,
      ];
    }
    for (let j = 0; j < 4; j++) {
      const u = j / 4,
        v = (j + 1) / 4;
      g.quad(
        m.signs,
        onPole(u, y),
        onPole(v, y),
        onPole(v, y + height),
        onPole(u, y + height),
        rectUV(lerp(uv[0], uv[2], u), uv[1], lerp(uv[0], uv[2], v), uv[3]),
      );
    }
  }
  g.beam(m.tank, [x - 1.26, 9.46, z], [x + 1.25, 9.48, z], 0.105, 0.14);
  for (const k of [-1, 0, 1]) {
    g.rod(m.iron, [x + k, 9.52, z], [x + k, 9.85, z], 0.025, 0.03, 6);
    g.lathe(
      m.ceramic,
      x + k,
      z,
      [
        [9.62, 0.053],
        [9.65, 0.083],
        [9.71, 0.056],
        [9.75, 0.082],
        [9.81, 0.046],
      ],
      10,
    );
  }
}
export function addStreet(g, m, w) {
  const rng = random(4057);
  g.floor(m.distant, -620, -900, 620, 620, -0.16, 12);
  // A crowned carriageway, tessellated for mild displacement and uneven reflections.
  for (let z = -275; z < 139; z += 3.5)
    for (let x = -10; x < 10; x += 1.25) {
      const X = x + 1.25,
        Z = z + 3.5;
      const failed = failures.some(
        ([cx, cz, rx, rz]) =>
          cx + rx * 1.2 > x &&
          cx - rx * 1.2 < X &&
          cz + rz * 1.2 > z &&
          cz - rz * 1.2 < Z,
      );
      const nx = failed ? 10 : 1,
        nz = failed ? 23 : 1;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const l = x + (1.25 * i) / nx,
            r = x + (1.25 * (i + 1)) / nx,
            a = z + (3.5 * j) / nz,
            b = z + (3.5 * (j + 1)) / nz;
          g.quad(
            m.road,
            [l, asphaltY(l, b), b],
            [r, asphaltY(r, b), b],
            [r, asphaltY(r, a), a],
            [l, asphaltY(l, a), a],
            rectUV(l / 4.7, -b / 4.7, r / 4.7, -a / 4.7),
          );
        }
    }
  for (const [lo, hi] of [
    [-98, -82.6],
    [7.35, 24.65],
  ])
    for (const side of [-1, 1]) {
      const e = side < 0 ? -10 : 10;
      g.floor(
        m.road,
        Math.min(e, side * 77),
        lo,
        Math.max(e, side * 77),
        hi,
        0.015,
        4.7,
      );
    }
  for (const side of [-1, 1])
    for (const [a, b] of blocksZ) sidewalk(g, m, side, a, b);
  for (const z of [7.18, 22.9, -83.7, -96.9]) {
    for (let i = -6; i <= 6; i++)
      roadPaint(
        g,
        m,
        i * 1.059 + 0.38,
        z,
        0.52 + (i % 3) * 0.023,
        z > 0 ? 2.98 : 2.57,
        false,
        (rng() - 0.5) * 0.014,
      );
  }
  for (const z of [-6, -42, -117, -173, 43])
    roadPaint(g, m, 5.59, z, 1.64, 2.95, true);
  for (const [a, b] of [
    [-217, -98],
    [-82, 4.8],
    [25.5, 97],
  ]) {
    for (let z = a; z < b; z += 7.4)
      roadPaint(
        g,
        m,
        3.71,
        z + Math.min(b - z, 7.39) * 0.5,
        0.085,
        Math.min(b - z, 7.39),
      );
  }
  for (const [x, z] of [
    [10.82, -4.2],
    [-9.97, -16.15],
    [10.7, -30.7],
    [-9.86, -48.8],
    [10.95, 29.2],
  ])
    cellarDoor(g, m, x, z);
  // Repairs are laid along stress fractures and the cold joint of the foreground utility trench.
  const fissures = random(616820);
  function crack(x, z, heading, length, width, branch = true) {
    for (let travelled = 0; travelled < length; ) {
      const step = 0.15 + fissures() * 0.37;
      heading += (fissures() - 0.5) * 0.81;
      const nx = x + Math.cos(heading) * step,
        nz = z + Math.sin(heading) * step;
      const ax = Math.sin(heading) * width,
        az = -Math.cos(heading) * width;
      const edge = (x, z) => [x, asphaltY(x, z) + 0.006, z];
      g.quad(
        m.sealant,
        edge(x + ax, z + az),
        edge(nx + ax * 0.74, nz + az * 0.74),
        edge(nx - ax, nz - az),
        edge(x - ax * 0.86, z - az * 0.86),
      );
      if (branch && fissures() < 0.13)
        crack(
          nx,
          nz,
          heading + (fissures() > 0.5 ? 1 : -1) * 0.73,
          0.6 + fissures() * 0.91,
          width * 0.4,
          false,
        );
      x = nx;
      z = nz;
      travelled += step;
    }
  }
  for (const [x, z, a, len, w] of [
    [-2.5, 14.9, -1.41, 4.3, 0.014],
    [-1.96, 10.08, 0.12, 2.6, 0.011],
    [1.24, 19.1, -1.13, 2.7, 0.009],
    [3.0, 5.1, -0.47, 2.6, 0.014],
    [18.85, 9.16, 0.28, 5.7, 0.012],
    [26.33, 7.92, -0.22, 2.83, 0.008],
    [-18.2, 11.2, 2.79, 4.2, 0.012],
    [-24.7, -89.19, 0.42, 5.1, 0.015],
    [-5.97, 1.48, -1.39, 3.8, 0.014],
    [-3.57, -17.8, -1.4, 3.65, 0.012],
    [5.47, -32.1, 1.4, 5.4, 0.015],
    [-6.13, -72.3, -1.47, 3.6, 0.012],
  ])
    crack(x, z, a, len, w);
  const prop = (name, x, z, s = 1, angle = 0, dy = 0) =>
    w.props.push({ name, x, z, y: pavementY(x, z) + dy, s, angle });
  for (const [x, z] of [
    [-2.65, 15.6],
    [1.3, -32.2],
    [-0.8, -81.0],
    [4.15, -136.5],
    [-16.8, 14.1],
    [24.1, -88.1],
  ])
    prop("manhole", x, z, 1.17, rng() * 6, -0.034);
  for (const z of [5.55, -37, -78.9, -101.4, 26.75, 55]) {
    for (const side of [-1, 1]) {
      const x = (side < 0 ? leftEdge : rightEdge) - side * 0.24;
      g.box(m.iron, x, 0.035, z, 0.373, 0.048, 0.91);
      for (let k = 0; k < 12; k++)
        g.box(m.galvanized, x, 0.067, z - 0.38 + k * 0.068, 0.31, 0.023, 0.019);
    }
  }
  // A fenced former loading yard occupies the foreground corner beneath the mural.
  g.floor(m.soil, -31.5, -11.5, -10.3, 4.35, 0.171, 2.8);
  g.floor(m.yard, -19.85, -11.54, -10.72, -3.9, 0.181, 3.9);
  fence(g, m, [-22.55, -6.27], [-10.76, -6.27], 2.79, true);
  fence(g, m, [-10.76, -6.27], [-10.76, -11.48], 2.79);
  fence(g, m, [-30.84, 3.92], [-29.96, -11.4], 2.22);
  fence(g, m, [-31.35, -11.35], [-20.15, -11.35], 2.38);
  // A recessed service gate closes the delivery passage between the adjoining shops.
  fence(g, m, [22.86, 3.57], [25.8, 3.57], 2.52);
  w.blocks.push({ x0: 22.86, x1: 25.8, z0: 3.54, z1: 3.61, h: 2.52 });
  const gateFace = facadeFrame(24.31, 3.57, 0, 1);
  sign(g, m, gateFace, 0, 1.74, 0.52, 0.29, "dock", 0.044);
  for (const [x, y] of [
    [23.1, 0.61],
    [23.1, 2.19],
    [25.56, 0.61],
    [25.56, 2.19],
  ]) {
    g.box(m.fireIron, x, y, 3.6, 0.19, 0.094, 0.074);
  }
  fence(g, m, [12.8, -69.0], [12.8, -79.7], 2.5, true);
  fence(g, m, [-65, -218.2], [70, -218.2], 1.44);
  for (const [x, z, dir, h] of [
    [-9.21, -2.95, 1, 7.63],
    [-7.89, -22.6, 1, 6.6],
    [8.71, -48.15, -1, 6.95],
    [-8.25, -57.0, 1, 6.62],
    [9.21, -108.4, -1, 6.92],
    [-8.68, -129.2, 1, 7.0],
    [9.0, -158.1, -1, 7.2],
    [-8.4, 43.6, 1, 6.68],
    [-23.8, -85.5, 1, 6.6],
  ]) {
    lantern(g, m, x, z, dir, h);
    w.poles.push([x, z, 0.32]);
    w.contacts.push([x, z, 0.48, 0.52, 0.45]);
  }
  for (const [x, z] of [
    [8.92, -7.4],
    [-8.35, -66.2],
    [8.8, -118.0],
    [-8.7, 47.2],
  ])
    utilityPole(g, m, x, z);
  for (const v of [-0.9, 0, 0.9]) {
    g.curved(
      m.wire,
      [8.92 + v, 9.83, -7.4],
      [-8.35 + v, 9.83, -66.2],
      2.13 + 0.08 * v,
      0.014,
      19,
    );
    g.curved(
      m.wire,
      [-8.35 + v, 9.83, -66.2],
      [8.8 + v, 9.83, -118],
      1.82,
      0.014,
      18,
    );
    g.curved(
      m.wire,
      [8.92 + v, 9.83, -7.4],
      [34 + v, 10.36, 5.2],
      0.97,
      0.015,
      16,
    );
  }
  for (const [x, z, s] of [
    [-7.67, -5.55, 1.04],
    [17.81, 6.75, 1.01],
    [-23.6, -99.1, 0.97],
    [8.53, -52.7, 1.1],
    [-7.9, 28.5, 1.0],
    [8.66, -135, 1.08],
  ]) {
    const turn = rng();
    prop(
      "hydrant",
      x,
      z,
      s,
      ((x < 0 ? 1 : -1) * Math.PI) / 2 + (turn - 0.5) * 0.18,
    );
    w.contacts.push([x, z, 0.34 * s, 0.34 * s, 0.52]);
    w.poles.push([x, z, 0.22]);
  }
  // Furnishing strips leave a continuous clear route between the seating and the shops.
  for (const [name, x, z, angle] of [
    ["mailbox", -12.85, 6.56, 0.4],
    ["bench", -11.06, 6.43, 0.1],
    ["mailbox", 21.93, 6.56, 0.36],
    ["bench", 24.03, 6.54, -0.025],
    ["bench", -20.12, 6.35, 0.035],
    ["mailbox", -22.45, 6.3, -0.26],
    ["bench", -38.4, -99.75, 0],
    ["bench", 9.12, -23.4, -Math.PI / 2],
  ]) {
    prop(name, x, z, 1, angle);
    const sit = name === "bench";
    if (sit)
      for (const dx of [-0.69, 0, 0.69])
        w.poles.push([
          x + Math.cos(angle) * dx,
          z - Math.sin(angle) * dx,
          0.29,
        ]);
    else w.poles.push([x, z, 0.36]);
    w.contacts.push([x, z, sit ? 0.98 : 0.43, sit ? 0.38 : 0.42, 0.53]);
  }
  for (const [x, z] of [
    [25.79, 6.52],
    [-18.44, 6.21],
    [-24.64, 6.54],
    [12.05, 6.08],
    [-9.12, -29.4],
    [10.61, -13.22],
    [10.66, -44.5],
    [-9.21, -54.6],
    [-13.5, 25.4],
    [11.1, -105.2],
    [18.78, 6.64],
    [38.42, 6.27],
    [48.8, 26.03],
    [-24.7, 25.84],
    [-43.75, 6.23],
    [-31.16, -99.15],
    [33.2, -81.54],
  ]) {
    const facing =
      z === 6.54
        ? 0.51
        : z === 6.08
          ? -0.65
          : Math.atan2(-x, z > 10 ? -10 : 10);
    prop("bin", x, z, 1.12, facing + (rng() - 0.5) * 0.19);
    const bagTurn = rng() * 6;
    if (z < 0 || x > 35 || z === 6.08)
      prop("bag", x + (x > 0 ? -0.52 : 0.51), z + 0.22, 1.07, bagTurn);
    w.contacts.push([x, z, 0.68, 0.61, 0.46]);
    w.poles.push([x, z, 0.34]);
  }
  for (const [x, z] of [
    [-10.43, -8.25],
    [10.68, -37],
    [-12, -101],
    [13.2, -71.9],
  ]) {
    prop("utility", x, z, 1.1, Math.PI * 0.51);
    w.poles.push([x, z, 0.44]);
  }
  // Utility covers, drains, street furniture and loading doors along both cross streets.
  for (const [x, z] of [
    [-32.7, 13.8],
    [16.8, 19.5],
    [38.4, 12.4],
    [46, -86.2],
    [-24, -92.9],
  ]) {
    prop("manhole", x, z, 1.08, 0.72 + x * 0.11, -0.032);
  }
  for (const [x, z, dir] of [
    [31.2, 6.64, 1],
    [-42.2, 25.66, -1],
    [46.25, -81.8, -1],
    [-33.8, -99.05, 1],
  ]) {
    lantern(g, m, x, z, dir, 6.05);
    w.poles.push([x, z, 0.26]);
    w.contacts.push([x, z, 0.37, 0.4, 0.48]);
  }
  for (const [x, z] of [
    [37.7, 5.65],
    [-47, 26.7],
    [32, -80.36],
    [-31, -100.3],
  ]) {
    cellarDoor(g, m, x, z);
  }
  for (const [x, z] of [
    [21.9, 7.61],
    [46.15, 24.36],
    [-36.8, 7.64],
    [-21.5, -97.7],
    [39.42, -82.92],
  ]) {
    const grade = asphaltY(x, z);
    g.box(m.iron, x, grade + 0.001, z, 0.85, 0.006, 0.36);
    for (const side of [-1, 1]) {
      g.box(m.fireIron, x, grade + 0.011, z + side * 0.168, 0.85, 0.018, 0.026);
      g.box(m.fireIron, x + side * 0.417, grade + 0.011, z, 0.021, 0.018, 0.35);
    }
    for (let k = 0; k < 13; k++) {
      const dx = -0.375 + k * 0.0625;
      g.beam(
        m.fireIron,
        [x + dx - 0.017, grade + 0.012, z - 0.156],
        [x + dx + 0.017, grade + 0.012, z + 0.156],
        0.025,
        0.016,
      );
    }
  }
  for (const [x, z] of [
    [19.5, 6.37],
    [20.75, 6.37],
    [-37.27, 25.71],
    [36, -81.4],
  ]) {
    const rail = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i * Math.PI) / 20;
      rail.push([x + 0.29 * Math.cos(a), 0.56 + 0.31 * Math.sin(a), z]);
    }
    rail.unshift([x + 0.29, 0.17, z]);
    rail.push([x - 0.29, 0.17, z]);
    g.cable(m.galvanized, rail, 0.024, 8);
    for (const dx of [-0.29, 0.29])
      g.lathe(
        m.iron,
        x + dx,
        z,
        [
          [0.17, 0.071],
          [0.184, 0.071],
          [0.187, 0.045],
        ],
        12,
      );
    w.poles.push([x, z, 0.29]);
  }
  for (const [x, z] of [
    [18.6, 24.2],
    [-28.1, 7.59],
    [42, -97.7],
    [-19.3, -82.96],
  ]) {
    const length = 2.8;
    crack(x, z, 0.074, length, 0.013);
  }
  for (const x of [-16, 16]) {
    for (const z of [16, -90.3]) {
      for (let k = -5; k <= 5; k++)
        roadPaint(g, m, x, z + k * 1.08, 2.45, 0.44, false, 0.002 * k);
    }
  }
  cornerHardware(g, m, w);
  finishBlock(g, m, w);
  constructionBarrel(g, m, w, 4.63, asphaltY(4.63, 4.0), 4.0);
  // Crevice weeds follow slab joints and downspouts, keeping the walking line clear.
  for (const [cx, cz] of [
    [-9.63, 4.82],
    [-10.7, -12.98],
    [-10.14, -22.53],
    [10.93, -5.93],
    [20.74, 4.97],
    [30.1, 27.75],
    [-34.51, -79.97],
    [41.52, -100.8],
  ]) {
    for (let j = 0; j < 8; j++)
      prop(
        "grass",
        cx + (j - 4) * 0.12,
        cz + 0.075 * Math.sin(j * 2.6),
        0.13 + 0.065 * Math.cos(j * 0.8),
        j * 2.2,
      );
  }
  const trees = [
    [-13.7, 4.65, 11.35, 0],
    [-16.27, -2.36, 8.18, 0],
    [-22.7, -6.6, 7.43, 1],
    [-7.66, -28.7, 8.66, 0],
    [-7.72, -43.9, 7.45, 1],
    [-7.91, -59.3, 8.12, 0],
    [-7.7, -74.9, 7.28, 0],
    [8.67, 2.29, 10.92, 0],
    [8.83, -15.1, 9.34, 0],
    [9.64, -33.0, 7.0, 0],
    [10.74, -50.6, 6.73, 0],
    [10.46, -64.7, 6.35, 1],
    [10.08, -78.2, 6.61, 0],
    [-18.3, 1.5, 6.85, 1],
  ];
  trees.push(
    [-4.6, -209.6, 7.7, 0],
    [4.7, -212.8, 8.4, 1],
    [0.8, -216, 7.6, 0],
    [-3.4, -219.2, 10.9, 0],
    [7.1, -222.7, 9.67, 1],
    [-11.3, -218.9, 9.1, 0],
    [14.8, -220.4, 10.3, 0],
    [1.03, -221.4, 10.2, 1],
  );
  for (const side of [-1, 1])
    for (const z of [
      -104.3, -118, -134.4, -151.8, -170.4, -189.4, -205.9, 29.1, 48.9, 67.45,
    ]) {
      trees.push([
        side * (side < 0 ? 7.92 : 8.83) + (rng() - 0.5) * 0.3,
        z + rng() * 2.1,
        6.9 + rng() * 2.72,
        rng() > 0.67 ? 1 : 0,
      ]);
    }
  for (const x of [-53, -38, 27, 39, 54])
    for (const z of [5.12, -82.18, -100.37, 24.88])
      trees.push([
        x + rng() * 2,
        z + rng() * 0.49 + 0.38,
        7.4 + rng() * 2.7,
        rng() < 0.45 ? 1 : 0,
      ]);
  for (const [x, z, height, type] of trees) {
    const angle = x === 8.67 ? 2.15 : x === -13.7 ? 0.8 : rng() * 6.28;
    w.trees.push({
      x,
      z,
      y: pavementY(x, z),
      height,
      type,
      angle,
      width: 0.8 + rng() * 0.32,
    });
    w.poles.push([x, z, 0.29]);
    w.contacts.push([x, z, 1.05, 1.19, 0.58]);
    g.floor(m.soil, x - 0.62, z - 0.92, x + 0.62, z + 0.92, 0.181, 1.75);
    if (Math.abs(x) < 10 && rng() > 0.58) {
      for (let j = 0; j < 10; j++) {
        const v = -0.57 + j * 0.125;
        if (Math.abs(v) < 0.24) continue;
        g.box(m.iron, x + v, 0.186, z, 0.024, 0.018, 1.73);
      }
    }
    for (let j = 0; j < 4; j++)
      prop(
        "grass",
        x + (rng() - 0.5) * 0.98,
        z + (rng() - 0.5) * 1.55,
        0.38 + rng() * 0.6,
        rng() * 6,
        0.023,
      );
  }
  for (let i = 0; i < 112; i++) {
    const x = -10.6 - rng() * 16.42,
      z = rng() * 12.94 - 8.98;
    if (z < -4 && x > -20.1) continue;
    const mass = x < -21 || z < 0.06 ? 1.0 : 0.71;
    prop("plume", x, z, (1.4 + rng() * 1.85) * mass, rng() * 6, 0.035);
  }
  // A continuous bed crosses the old loading-yard apron. Its rolled steel edging follows the walk.
  const bed = [
    [-19.21, 3.6],
    [-16.96, 4.14],
    [-14.13, 4.15],
    [-11.91, 3.88],
    [-9.65, 3.06],
    [-8.48, 2.36],
    [-8.4, 1.68],
    [-8.72, 1.03],
    [-9.4, 0.8],
    [-10.63, 1.08],
    [-13.0, 1.49],
    [-17.71, 1.82],
  ];
  const contour = bed.map(([u, v]) => new T.Vector2(u, -v));
  for (const ids of T.ShapeUtils.triangulateShape(contour, [])) {
    const corners = ids.map((i) => [bed[i][0], 0.189, bed[i][1]]);
    g.tri(
      m.soil,
      ...corners,
      corners.map(([x, y, z]) => [x / 1.52, -z / 1.52]),
    );
  }
  for (let k = 0; k < bed.length; k++) {
    const a = bed[k],
      b = bed[(k + 1) % bed.length];
    g.beam(m.edging, [a[0], 0.187, a[1]], [b[0], 0.187, b[1]], 0.024, 0.061);
  }
  for (const [cx, cz, radius] of [
    [-9.02, 1.6, 0.88],
    [-10.01, 2.35, 1.1],
    [-12.3, 3.1, 1.5],
    [-15.0, 3.57, 1.67],
    [-10.18, -4.72, 0.69],
    [-18.6, -5.53, 0.8],
  ]) {
    for (let j = 0; j < 13; j++) {
      const x = cx + (rng() - 0.5) * radius,
        z = cz + (rng() - 0.5) * radius;
      prop("plume", x, z, 1.78 + rng() * 1.31, rng() * 6, 0.031);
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
    yardPlanter(g, m, x, z);
    w.contacts.push([x, z, 0.71, 0.64, 0.55]);
    for (let j = 0; j < 6; j++)
      prop(
        "plume",
        x + (rng() - 0.5) * 0.6,
        z + (rng() - 0.5) * 0.45,
        1.03 + rng() * 1.43,
        rng() * 6,
        0.59,
      );
    w.poles.push([x, z, 0.49]);
  }
  // Small ground-contact shadows remain at the feet of objects in open shade.
  for (const [x, z, ww, dd, a] of w.contacts) {
    const y = pavementY(x, z) + 0.027;
    g.quad(
      m.contact,
      [x - ww, y, z + dd],
      [x + ww, y, z + dd],
      [x + ww, y, z - dd],
      [x - ww, y, z - dd],
      undefined,
      [a, a, a],
    );
  }
  for (let i = 0; i < 40; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * (6.5 + rng() * 3.3),
      z = 6 - rng() * 160,
      y = pavementY(x, z) + 0.022,
      s = 0.065 + rng() * 0.13;
    if (pavementY(x, z) >= 0.16)
      g.quad(
        m.paper,
        [x, y, z],
        [x + s, y + 0.012, z - 0.015],
        [x + s * 0.85, y + 0.009, z - s * 1.3],
        [x - s * 0.1, y, z - s * 1.2],
        rectUV(...signs["post" + ((i % 4) + 1)]),
      );
  }
  // The East River, distant buildings and the opposite shore also surround the walkable district.
  g.floor(m.water, -520, -536, 500, -220, -0.3, 23);
  for (let i = 0; i < 46; i++) {
    const x = -286 + i * 12.4,
      z = -407 - rng() * 115,
      h = 9 + rng() * 31 + (i % 7 === 0 ? 19 : 0),
      ww = 7 + rng() * 10.6,
      depth = 9 + rng() * 10;
    mill(g, m, x, z + depth * 0.5, ww, h, depth, i);
  }
}
