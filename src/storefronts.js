import { rectUV } from "./geometry.js";

// Measured openings on each shop elevation. Timber, doorway, and display glass
// have independent depths so the reveal stays visible from along the sidewalk.
const openings = [
  [
    [0.058, 0.367, 0.19, 0.72],
    [0.397, 0.594, 0.2, 0.91],
    [0.629, 0.939, 0.19, 0.72],
  ],
  [
    [0.058, 0.54, 0.193, 0.72],
    [0.573, 0.671, 0.207, 0.92],
    [0.724, 0.959, 0.22, 0.929],
  ],
  [[0.123, 0.863, 0.205, 0.967]],
  [
    [0.078, 0.397, 0.192, 0.709],
    [0.423, 0.618, 0.194, 0.9],
    [0.657, 0.929, 0.195, 0.721],
  ],
];
export function storefront(g, m, P, width, height, kind) {
  const ranges = openings[kind];
  const toX = (u) => (u - 0.5) * width;
  const toY = (v) => 0.17 + (1 - v) * height;
  const U = (u) => ((kind % 2) + 0.002 + u * 0.996) / 2;
  const V = (v) => (1 - Math.floor(kind / 2) + 0.002 + (1 - v) * 0.996) / 2;
  const frame = 0.37;
  function panel(a, b, t, j, depth, mat) {
    g.panel(
      mat,
      P,
      toX(a),
      toY(j),
      toX(b),
      toY(t),
      depth,
      rectUV(U(a), V(j), U(b), V(t)),
    );
  }
  const xs = [...new Set([0, 1, ...ranges.flatMap((r) => r.slice(0, 2))])].sort(
    (a, b) => a - b,
  );
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1],
      b = xs[i],
      bay = ranges.find((r) => r[0] === a);
    if (!bay) {
      panel(a, b, 0, 1, frame, m.shopPaint);
      continue;
    }
    const [, , t, j] = bay;
    const shutter = kind === 2 || (kind === 1 && bay === ranges[2]);
    const d = j > 0.8 ? 0.105 : 0.246;
    panel(a, b, 0, t, frame, m.shopPaint);
    panel(a, b, j, 1, frame, m.shopPaint);
    const display = !shutter && j < 0.8;
    const back = display ? 0.018 : d;
    panel(a, b, t, j, back, shutter ? m.shopPaint : m.shopGlass);
    if (display) {
      panel(a, b, t, j, d + 0.006, m.displayPane);
      const shelfY = toY(j) + 0.13;
      g.beam(
        m.shopTrim,
        P(toX(a) + 0.02, shelfY, 0.131),
        P(toX(b) - 0.02, shelfY, 0.131),
        0.042,
        0.21,
      );
      if (kind === 0) {
        for (const u of [0.23, 0.69, 0.79]) {
          const pt = P(toX(a) + (toX(b) - toX(a)) * u, shelfY, 0.148);
          g.lathe(
            m.crockery,
            pt[0],
            pt[2],
            [
              [shelfY + 0.022, 0.027],
              [shelfY + 0.035, 0.043],
              [shelfY + 0.099, 0.05],
              [shelfY + 0.101, 0.045],
              [shelfY + 0.088, 0.044],
            ],
            14,
          );
        }
      }
    }
    if (!shutter) {
      // Recess the interior plate behind separate sash bars, glazing stops and door pulls.
      const inset = d + 0.034;
      g.beam(
        m.shopTrim,
        P(toX(a), toY(t) - 0.25, inset),
        P(toX(b), toY(t) - 0.25, inset),
        0.034,
        0.056,
      );
      if (j < 0.8) {
        const u = (a + b) * 0.5;
        g.beam(
          m.shopTrim,
          P(toX(u), toY(j), inset),
          P(toX(u), toY(t), inset),
          0.044,
          0.061,
        );
      } else {
        const u = toX(b) - 0.14;
        for (const y of [0.91, 1.17])
          g.rod(m.zinc, P(u, y, d), P(u, y, d + 0.078), 0.015, 0.015, 8);
        g.rod(
          m.zinc,
          P(u, 0.91, d + 0.078),
          P(u, 1.17, d + 0.078),
          0.015,
          0.015,
          10,
        );
        g.panel(
          m.hatch,
          P,
          toX(a) + 0.036,
          0.192,
          toX(b) - 0.036,
          0.383,
          d + 0.009,
        );
      }
    }
    const corners = [
      [a, t],
      [a, j],
      [b, j],
      [b, t],
    ];
    for (let k = 0; k < 4; k++) {
      const [u, v] = corners[k],
        [uu, vv] = corners[(k + 1) % 4];
      g.quad(
        m.shopTrim,
        P(toX(u), toY(v), frame),
        P(toX(uu), toY(vv), frame),
        P(toX(uu), toY(vv), back),
        P(toX(u), toY(v), back),
      );
    }
    if (j < 0.8)
      g.beam(
        m.shopTrim,
        P(toX(a) - 0.035, toY(j), frame),
        P(toX(b) + 0.035, toY(j), frame),
        0.085,
        0.15,
      );
  }
  for (const a of [-1, 1]) {
    const x = a * width * 0.5;
    g.quad(
      m.shopTrim,
      P(x, 0.17, 0.01),
      P(x, 0.17, frame),
      P(x, height + 0.17, frame),
      P(x, height + 0.17, 0.01),
    );
  }
  g.beam(
    m.shopTrim,
    P(-width * 0.51, height + 0.185, 0.24),
    P(width * 0.51, height + 0.185, 0.24),
    0.15,
    0.52,
  );
}

export function printingHouse(g, m, P, w, h) {
  const X = (u) => (u - 0.5) * w,
    Y = (v) => 0.165 + (1 - v) * h;
  function band(l, r, topL, topR, bottomL, bottomR, d, mat) {
    const coordinates = [
      [l, bottomL],
      [r, bottomR],
      [r, topR],
      [l, topL],
    ];
    g.quad(
      mat,
      ...coordinates.map(([u, v]) => P(X(u), Y(v), d)),
      coordinates.map(([u, v]) => [u, 1 - v]),
    );
  }
  const bays = [
    [0.063, 0.185],
    [0.253, 0.372],
    [0.44, 0.563],
    [0.63, 0.751],
    [0.819, 0.939],
  ];
  for (const [start, end, top, bottom] of [
    [0, 0.352, 0.143, 0.311],
    [0.352, 0.601, 0.392, 0.569],
  ]) {
    let previous = 0;
    for (const [l, r] of bays) {
      band(previous, l, start, start, end, end, 0, m.printBrick);
      const arch = (t) => top - 0.014 * Math.sin(Math.PI * t);
      const depth = -0.246;
      for (let i = 0; i < 12; i++) {
        const a = i / 12,
          b = (i + 1) / 12,
          ua = l + (r - l) * a,
          ub = l + (r - l) * b;
        band(ua, ub, start, start, arch(a), arch(b), 0, m.printBrick);
        band(ua, ub, arch(a), arch(b), bottom, bottom, depth, m.printGlass);
        g.quad(
          m.reveal,
          P(X(ub), Y(arch(b)), 0),
          P(X(ua), Y(arch(a)), 0),
          P(X(ua), Y(arch(a)), depth),
          P(X(ub), Y(arch(b)), depth),
        );
      }
      for (const u of [l, r])
        g.quad(
          m.reveal,
          P(X(u), Y(top), depth),
          P(X(u), Y(top), 0),
          P(X(u), Y(bottom), 0),
          P(X(u), Y(bottom), depth),
        );
      band(l, r, bottom, bottom, end, end, 0, m.printBrick);
      g.beam(
        m.limestone,
        P(X(l) - 0.12, Y(bottom) - 0.07, 0.06),
        P(X(r) + 0.12, Y(bottom) - 0.07, 0.06),
        0.145,
        0.24,
      );
      for (const t of [0.33, 0.67])
        g.beam(
          m.iron,
          P(X(l + (r - l) * t), Y(bottom), depth + 0.023),
          P(X(l + (r - l) * t), Y(arch(t)), depth + 0.023),
          0.035,
          0.044,
        );
      previous = r;
    }
    band(previous, 1, start, start, end, end, 0, m.printBrick);
  }
  band(0, 1, 0.601, 0.601, 0.68, 0.68, 0.065, m.printBrick);
  const ground = [
    0, 0.023, 0.179, 0.246, 0.413, 0.426, 0.574, 0.591, 0.752, 0.817, 0.978, 1,
  ];
  for (let k = 1; k < ground.length; k++) {
    const l = ground[k - 1],
      r = ground[k];
    const glazed = [4, 6, 8].includes(k),
      depth = glazed ? -0.19 : 0;
    band(l, r, 0.68, 0.68, 1, 1, depth, glazed ? m.printGlass : m.printBrick);
    if (glazed)
      for (const u of [l, r])
        g.quad(
          m.reveal,
          P(X(u), Y(0.68), 0),
          P(X(u), Y(1), 0),
          P(X(u), Y(1), depth),
          P(X(u), Y(0.68), depth),
        );
  }
  for (const v of [0.016, 0.089, 0.602, 0.681])
    g.beam(
      m.coping,
      P(-w / 2, Y(v), 0.035),
      P(w / 2, Y(v), 0.035),
      0.12,
      v === 0.016 ? 0.48 : 0.17,
    );
  for (let i = 0; i < 28; i++) {
    const u = (i + 0.5) / 28;
    g.beam(
      m.coping,
      P(X(u), Y(0.044), 0.11),
      P(X(u), Y(0.022), 0.2),
      0.18,
      0.19,
    );
  }
}
