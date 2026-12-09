// Revolved castings have sloping normals at their shoulders and radial fluting at the plinth.
export function lantern(g, m, x, z, direction, height = 7.65) {
  const scale = height / 7.65;
  const detail = Math.abs(z) < 26 ? 48 : 24;
  const point = (u, h, v = 0) => [
    x + direction * u * scale,
    0.17 + h * scale,
    z + v * scale,
  ];
  function casting(
    u,
    rings,
    material = m.enamel,
    flutes = 0,
    finishedBase = false,
  ) {
    for (let i = 1; i < rings.length; i++) {
      const [h0, r0, a0 = 0] = rings[i - 1],
        [h1, r1, a1 = 0] = rings[i];
      const slope = (r1 - r0) / Math.max(0.00001, h1 - h0);
      function rim(j, h, r, a) {
        const t = (2 * Math.PI * j) / detail,
          c = Math.cos(t),
          s = Math.sin(t);
        const wave = Math.cos(flutes * t),
          radius = r + a * wave,
          gradient =
            (-a * flutes * Math.sin(flutes * t)) / Math.max(0.001, radius);
        const l = Math.hypot(1, slope, gradient);
        return [
          point(u + direction * radius * c, h, radius * s),
          [(c + gradient * s) / l, -slope / l, (s - gradient * c) / l],
        ];
      }
      const printed = finishedBase && h1 <= 3.3;
      for (let j = 0; j < detail; j++) {
        const v = [
          rim(j, h0, r0, a0),
          rim(j, h1, r1, a1),
          rim(j + 1, h1, r1, a1),
          rim(j + 1, h0, r0, a0),
        ];
        g.quad(
          printed ? m.lampFinish : material,
          ...v.map((t) => t[0]),
          printed
            ? [
                [1 - j / detail, h0 / 3.3],
                [1 - j / detail, h1 / 3.3],
                [1 - (j + 1) / detail, h1 / 3.3],
                [1 - (j + 1) / detail, h0 / 3.3],
              ]
            : undefined,
          undefined,
          v.map((t) => t[1]),
        );
      }
    }
  }
  casting(
    0,
    [
      [0, 0.31],
      [0.04, 0.324],
      [0.14, 0.324],
      [0.16, 0.313],
      [0.2, 0.311],
      [0.24, 0.292],
      [0.26, 0.272],
      [0.3, 0.269],
      [0.32, 0.292],
      [0.37, 0.292],
      [0.4, 0.261],
      [0.44, 0.25],
      [0.48, 0.255],
      [0.51, 0.24],
      [0.56, 0.234, 0.009],
      [1.23, 0.195, 0.011],
      [1.3, 0.213, 0.004],
      [1.34, 0.246],
      [1.39, 0.25],
      [1.43, 0.221],
      [1.49, 0.187],
      [1.54, 0.154],
      [1.59, 0.176],
      [1.64, 0.162],
      [1.67, 0.126],
      [1.7, 0.119, 0.003],
      [3.3, 0.096, 0.004],
      [3.32, 0.123],
      [3.36, 0.139],
      [3.4, 0.133],
      [3.43, 0.151],
      [3.47, 0.15],
      [3.5, 0.128],
      [3.55, 0.117],
      [3.59, 0.13],
      [3.62, 0.094],
      [5.16, 0.085],
      [5.2, 0.119],
      [5.25, 0.122],
      [5.28, 0.146],
      [5.34, 0.16],
      [5.38, 0.153],
      [5.4, 0.12],
      [5.48, 0.109],
      [5.51, 0.119],
      [5.54, 0.084],
      [6.97, 0.078],
      [7.02, 0.103],
      [7.05, 0.125],
      [7.1, 0.116],
      [7.15, 0.097],
      [7.2, 0.112],
      [7.24, 0.1],
      [7.27, 0.07],
      [7.46, 0.062],
      [7.5, 0.091],
      [7.53, 0.077],
    ],
    m.enamel,
    12,
    true,
  );
  // Fasteners follow the taper and flutes of the pedestal and the upper signed collar.
  function fastener(angle, h, radius, size) {
    const end = (d) =>
      point(direction * Math.cos(angle) * d, h, Math.sin(angle) * d);
    g.rod(
      m.iron,
      end(radius - 0.002),
      end(radius + 0.003),
      size * 1.3 * scale,
      size * 1.3 * scale,
      10,
    );
    g.rod(
      m.galvanized,
      end(radius + 0.003),
      end(radius + 0.009),
      size * scale,
      size * 0.91 * scale,
      6,
    );
  }
  for (let panel = 0; panel < 6; panel++) {
    for (const h of [0.6, 1.18])
      for (const offset of [28, 233]) {
        const a = 2 * Math.PI * (1 - (panel * 256 + offset) / 1536);
        const t = (h - 0.56) / 0.67;
        fastener(
          a,
          h,
          0.234 - 0.039 * t + (0.009 + 0.002 * t) * Math.cos(12 * a),
          0.009,
        );
      }
  }
  casting(0, [
    [2.34, 0.112],
    [2.347, 0.127],
    [2.38, 0.127],
    [2.386, 0.112],
  ]);
  for (let i = 0; i < 4; i++)
    fastener(0.88 + (i * Math.PI) / 2, 2.363, 0.127, 0.01);

  function bead(u, y, r, stretch = 1) {
    const rings = [];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 10;
      rings.push([
        y + r * Math.sin(a) * stretch,
        Math.max(0.001, r * Math.cos(a)),
      ]);
    }
    casting(u, rings);
  }
  bead(0, 7.63, 0.095, 1.04);
  bead(-0.205, 7.085, 0.075);
  const end = 2.44;
  const rod = (u0, v0, u1, v1, r, metal = m.enamel) =>
    g.rod(metal, point(u0, v0), point(u1, v1), r * scale, r * scale, 8);
  rod(-0.19, 7.085, end, 7.085, 0.044);
  for (const u of [0.14, 0.25, 0.7, 1.66, 2.34])
    rod(u - 0.022, 7.085, u + 0.022, 7.085, 0.06);
  const line = (pts, r) =>
    g.cable(
      m.enamel,
      pts.map(([u, h]) => point(u, h)),
      r * scale,
      6,
    );
  const brace = [];
  for (let j = 0; j <= 29; j++) {
    const a = (Math.PI * j) / 58;
    brace.push([0.085 + 1.98 * (1 - Math.cos(a)), 5.9 + 1.15 * Math.sin(a)]);
  }
  line(brace, 0.028);
  // First point of each volute meets the brace or the upright.
  function scroll(u, h, r, start, turn, flatten = 1) {
    const pts = [];
    for (let i = 0; i <= 29; i++) {
      const t = i / 29,
        radius = r * (1 - 0.83 * t),
        a = start + turn * t;
      pts.push([u + radius * Math.cos(a), h + radius * Math.sin(a) * flatten]);
    }
    line(pts, 0.018);
  }
  scroll(0.37, 6.77, 0.3, 1.58, 6.45);
  scroll(0.76, 6.91, 0.16, 1.43, -6.95);
  scroll(0.197, 6.44, 0.16, 3.15, 6.55);
  scroll(0.134, 6.16, 0.105, 3.15, -6.4);
  scroll(-0.078, 6.88, 0.125, 1.5, 4.9);
  scroll(-0.07, 6.58, 0.115, 1.48, -5.12);
  scroll(0.079, 5.91, 0.078, 1.65, -6.4);
  scroll(1.71, 7.025, 0.064, 1.7, 6.9);
  bead(end, 7.14, 0.069);
  casting(end, [
    [6.39, 0.243],
    [6.41, 0.252],
    [6.435, 0.251],
    [6.46, 0.218],
    [6.48, 0.211],
    [6.52, 0.188],
    [6.63, 0.137],
    [6.73, 0.11],
    [6.77, 0.111],
    [6.79, 0.122],
    [6.82, 0.112],
    [6.85, 0.088],
    [6.89, 0.074],
    [6.94, 0.048],
    [6.975, 0.058],
    [7.01, 0.069],
    [7.045, 0.045],
    [7.09, 0.048],
  ]);
  casting(
    end,
    [
      [6.105, 0.013],
      [6.117, 0.051],
      [6.147, 0.087],
      [6.189, 0.13],
      [6.24, 0.158],
      [6.295, 0.181],
      [6.355, 0.183],
      [6.4, 0.179],
    ],
    m.globe,
  );
  casting(
    end,
    [
      [6.208, 0.009],
      [6.22, 0.031],
      [6.255, 0.048],
      [6.312, 0.05],
      [6.35, 0.037],
      [6.38, 0.03],
    ],
    m.bulb,
  );
  casting(
    end,
    [
      [6.376, 0.035],
      [6.39, 0.042],
      [6.416, 0.041],
    ],
    m.zinc,
  );
  for (let j = 0; j < 4; j++) {
    const a = Math.PI * (j * 0.5 + 0.25),
      u = 0.249 * Math.cos(a),
      v = 0.249 * Math.sin(a);
    g.rod(
      m.zinc,
      point(u, 0.14, v),
      point(u, 0.164, v),
      0.022 * scale,
      0.02 * scale,
      6,
    );
  }
}

export function cellarDoor(g, m, x, z) {
  const y = 0.187,
    w = 1.31,
    d = 1.88;
  g.box(m.iron, x, y, z, w + 0.12, 0.032, d + 0.12);
  for (const side of [-1, 1]) {
    const c = x + side * w * 0.252;
    g.box(m.hatch, c, y + 0.029, z, w * 0.485, 0.025, d, 1);
    for (const end of [-1, 1]) {
      const u = c + side * 0.23,
        b = z + end * 0.62;
      g.box(m.iron, u, y + 0.047, b, 0.18, 0.014, 0.061);
      g.rod(
        m.zinc,
        [u, y + 0.058, b - 0.055],
        [u, y + 0.058, b + 0.055],
        0.017,
        0.017,
        8,
      );
    }
    g.box(m.iron, c - side * 0.21, y + 0.048, z, 0.057, 0.008, 0.15);
    g.beam(
      m.zinc,
      [c - side * 0.21, y + 0.064, z - 0.053],
      [c - side * 0.21, y + 0.064, z + 0.053],
      0.011,
      0.01,
    );
  }
}

export function yardPlanter(g, m, x, z) {
  function rim(w, d, y, cut) {
    return [
      [-w + cut, -d],
      [-w, -d + cut],
      [-w, d - cut],
      [-w + cut, d],
      [w - cut, d],
      [w, d - cut],
      [w, -d + cut],
      [w - cut, -d],
    ].map(([u, v]) => [x + u, y, z + v]);
  }
  const rings = [
    rim(0.432, 0.369, 0.169, 0.025),
    rim(0.449, 0.385, 0.186, 0.017),
    rim(0.469, 0.412, 0.772, 0.017),
    rim(0.467, 0.409, 0.788, 0.022),
    rim(0.411, 0.354, 0.786, 0.017),
    rim(0.399, 0.343, 0.749, 0.014),
  ];
  let length = 0;
  for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8,
      u = length;
    length += Math.hypot(
      rings[1][k][0] - rings[1][j][0],
      rings[1][k][2] - rings[1][j][2],
    );
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i],
        b = rings[i + 1];
      g.quad(m.planter, a[k], a[j], b[j], b[k], [
        [u, a[k][1]],
        [length, a[j][1]],
        [length, b[j][1]],
        [u, b[k][1]],
      ]);
    }
  }
  g.floor(m.soil, x - 0.402, z - 0.347, x + 0.402, z + 0.347, 0.763, 0.78);
}
