import { facadeFrame, rectUV } from "./geometry.js";

// Source windows are measured on the survey sheet. Reveal depth and sill projection stay constant in metres.
const bays = [
  [0.056, 0.17],
  [0.257, 0.372],
  [0.449, 0.564],
  [0.643, 0.759],
  [0.835, 0.95],
];
const stories = [
  [0.066, 0.222],
  [0.222 + 0.121, 0.485],
  [0.608, 0.738],
  [0.841, 0.966],
];
function facade(g, m, P, width, height, cols, rows, seed, tint, near) {
  const cw = width / cols,
    rh = height / rows;
  for (let col = 0; col < cols; col++)
    for (let row = 0; row < rows; row++) {
      const ix = (col + seed) % 5,
        iy = (row + Math.floor(seed / 4)) % 4,
        u0 = ix * 0.2,
        u1 = u0 + 0.2;
      const floors = [0, 0.282, 0.557, 0.796, 1],
        v0 = floors[iy],
        v1 = floors[iy + 1];
      const [wl, wr] = bays[ix],
        [wt, wb] = stories[iy];
      const x = -width * 0.5 + col * cw,
        y = 0.16 + height - row * rh;
      const X = (u) => x + ((u - u0) / 0.2) * cw,
        Y = (v) => y - ((v - v0) / (v1 - v0)) * rh;
      function panel(mat, l, t, r, b, d, color = tint) {
        g.panel(
          mat,
          P,
          X(l),
          Y(b),
          X(r),
          Y(t),
          d,
          rectUV(l, 1 - b, r, 1 - t),
          color,
        );
      }
      panel(m.loft, u0, v0, u1, wt, 0);
      panel(m.loft, u0, wb, u1, v1, 0);
      panel(m.loft, u0, wt, wl, wb, 0);
      panel(m.loft, wr, wt, u1, wb, 0);
      const recess = near ? 0.205 : 0.15,
        four = [
          [X(wl), Y(wt)],
          [X(wr), Y(wt)],
          [X(wr), Y(wb)],
          [X(wl), Y(wb)],
        ];
      for (let j = 0; j < 4; j++) {
        const a = four[j],
          b = four[(j + 1) % 4];
        g.quad(
          m.reveal,
          P(...a, 0),
          P(...b, 0),
          P(...b, -recess),
          P(...a, -recess),
          rectUV(0, 0, 1, 0.11),
          [0.75, 0.72, 0.69],
        );
      }
      panel(m.loftGlass, wl, wt, wr, wb, -recess, tint);
      const sill = Y(wb);
      g.beam(
        m.limestone,
        P(X(wl) - 0.09, sill, 0.03),
        P(X(wr) + 0.09, sill, 0.03),
        0.115,
        0.17,
      );
      if (near) {
        const mid = (X(wr) + X(wl)) * 0.5;
        g.beam(
          m.iron,
          P(mid, sill, -recess + 0.018),
          P(mid, Y(wt), -recess + 0.018),
          0.029,
          0.038,
        );
        g.beam(
          m.iron,
          P(X(wl), (sill + Y(wt)) * 0.5, -recess + 0.019),
          P(X(wr), (sill + Y(wt)) * 0.5, -recess + 0.019),
          0.029,
          0.038,
        );
      }
    }
}
export function mill(g, m, x, z, width, height, depth, seed, near = false) {
  const tint = [
    0.77 + 0.032 * (seed % 6),
    0.79 + 0.026 * (seed % 5),
    0.78 + 0.022 * (seed % 7),
  ];
  const cols = Math.max(2, Math.round(width / 3.75)),
    rows = Math.max(2, Math.round(height / (near ? 3.23 : 4.2)));
  facade(
    g,
    m,
    facadeFrame(x, z, 0, 1),
    width,
    height,
    cols,
    rows,
    seed,
    tint,
    near,
  );
  for (const sign of [-1, 1]) {
    const P = facadeFrame(x + sign * width * 0.5, z - depth * 0.5, sign, 0);
    if (near || sign === (x < 0 ? 1 : -1))
      facade(
        g,
        m,
        P,
        depth,
        height,
        Math.max(2, Math.round(depth / 4.4)),
        rows,
        seed + 3,
        tint,
        near,
      );
    else
      g.panel(
        m.brick,
        P,
        -depth * 0.5,
        0.15,
        depth * 0.5,
        height + 0.16,
        0,
        rectUV(0, 0, depth / 3, height / 3),
        tint,
      );
  }
  const rear = facadeFrame(x, z - depth, 0, -1);
  g.panel(
    m.brick,
    rear,
    -width / 2,
    0.15,
    width / 2,
    height + 0.16,
    0,
    rectUV(0, 0, width / 3, height / 3),
    tint,
  );
  g.box(
    m.coping,
    x,
    height + 0.19,
    z - depth / 2,
    width + 0.22,
    0.19,
    depth + 0.23,
  );
  g.box(
    m.roof,
    x,
    height + 0.29,
    z - depth / 2,
    width - 0.26,
    0.05,
    depth - 0.27,
    3.7,
  );
  g.box(
    m.brick,
    x - width * 0.21,
    height + 1.03,
    z - depth * 0.64,
    width * 0.22,
    1.58,
    depth * 0.23,
    2.2,
    tint,
  );
  g.box(
    m.zinc,
    x - width * 0.21,
    height + 1.86,
    z - depth * 0.64,
    width * 0.22 + 0.12,
    0.11,
    depth * 0.23 + 0.13,
  );
  const px = x + width * 0.27,
    pz = z - depth * 0.67;
  if (seed % 3 !== 1) {
    g.box(m.brick, px, height + 1.81, pz, 1.01, 3.22, 0.93, 1.58, tint);
    g.box(m.coping, px, height + 3.45, pz, 1.13, 0.16, 1.04);
  } else {
    g.lathe(
      m.tank,
      px,
      pz,
      [
        [height + 0.45, 0.92],
        [height + 0.69, 0.98],
        [height + 2.8, 0.98],
        [height + 3.27, 0.05],
      ],
      12,
    );
  }
  if (near) {
    const P = facadeFrame(x + width / 2, z - depth / 2, 1, 0);
    for (const u of [-depth * 0.39, depth * 0.39])
      g.rod(
        m.galvanized,
        P(u, 0.21, 0.09),
        P(u, height + 0.12, 0.09),
        0.059,
        0.06,
        8,
      );
    for (let j = 0; j < 3; j++) {
      const px = x - width * 0.36 + j * 1.41;
      g.lathe(
        m.zinc,
        px,
        z - depth * 0.35,
        [
          [height + 0.28, 0.14],
          [height + 1.32, 0.14],
          [height + 1.37, 0.23],
          [height + 1.48, 0.08],
        ],
        8,
      );
    }
  }
}
