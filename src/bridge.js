import { lerp, random, rectUV } from "./geometry.js";

// The bridge's local z axis runs along the suspended deck. Both towers are open steel space frames.
export function buildBridge(g, m, world) {
  const dx = 0.142,
    dz = Math.sqrt(1 - dx * dx),
    centerX = 26.5,
    centerZ = -183,
    span = 163,
    half = 10.7;
  const P = (u, y, s) => [
    centerX + dz * u + dx * s,
    y,
    centerZ - dx * u + dz * s,
  ];
  const beam = (a, b, w, d = w, mat = m.steel, col) =>
    g.beam(mat, P(...a), P(...b), w, d, col);
  const rod = (a, b, r, mat = m.steel, segs = 6) =>
    g.rod(mat, P(...a), P(...b), r, r, segs);
  const deck = 24.5,
    towerTop = 70.7;
  for (const s0 of [0, -span]) {
    for (const side of [-1, 1]) {
      const ux = side * half,
        width = (y) => lerp(2.92, 2.5, Math.min(1, y / towerTop)),
        halfD = 2.05;
      const taper = (u, y) => u + side * (1 - y / towerTop) * 0.86;
      const leg = (a, b, w, d = w) =>
        beam(
          [taper(a[0], a[1]), a[1], s0 + a[2]],
          [taper(b[0], b[1]), b[1], s0 + b[2]],
          w,
          d,
        );
      for (const sign of [-1, 1])
        for (const end of [-1, 1]) {
          const x = ux + sign * width(0) * 0.5,
            x2 = ux + sign * width(towerTop) * 0.5;
          leg([x, 2, end * halfD], [x2, towerTop, end * halfD], 0.42, 0.4);
          leg(
            [x, 2, end * (halfD + 0.12)],
            [x2, towerTop, end * (halfD + 0.12)],
            0.66,
            0.129,
          );
        }
      const step = 5.15;
      for (let base = 2.1; base < towerTop - 2; base += step) {
        const y1 = Math.min(base + step, towerTop),
          w = width(base) / 2;
        for (const end of [-1, 1]) {
          leg(
            [ux - w, base, halfD * end],
            [ux + w, y1, halfD * end],
            0.28,
            0.23,
          );
          leg(
            [ux + w, base, halfD * end],
            [ux - w, y1, halfD * end],
            0.28,
            0.23,
          );
          leg(
            [ux - w, base, halfD * end],
            [ux + w, base, halfD * end],
            0.3,
            0.31,
          );
        }
        for (const u of [ux - w, ux + w]) {
          leg([u, base, -halfD], [u, y1, halfD], 0.215, 0.235);
          leg([u, base, halfD], [u, y1, -halfD], 0.205, 0.23);
          leg([u, base, -halfD], [u, base, halfD], 0.25, 0.25);
        }
        // Paired fishplates and rivet heads at visible front panel nodes.
        if (s0 === 0)
          for (const u of [ux - w, ux + w]) {
            leg(
              [u, base - 0.26, halfD + 0.21],
              [u, base + 0.29, halfD + 0.21],
              0.64,
              0.08,
            );
            for (const off of [-0.19, 0.19])
              for (const yy of [-0.15, 0.15])
                rod(
                  [taper(u, base) + off, base + yy, s0 + halfD + 0.18],
                  [taper(u, base) + off, base + yy, s0 + halfD + 0.3],
                  0.052,
                  m.rivet,
                  6,
                );
          }
      }
      const xx = ux + side * 0.94;
      for (const [a, b, w, d] of [
        [0, 4.7, 6.5, 9.1],
        [4.7, 5.22, 7.0, 9.5],
        [5.22, 5.84, 5.96, 8.4],
      ]) {
        const p = P(xx, (a + b) / 2, s0);
        g.box(m.pier, ...p, w, b - a, d, 3.4);
      }
      for (const s of [-2.3, 2.3]) {
        beam([ux - 1.64, 69.4, s0 + s], [ux + 1.64, 69.4, s0 + s], 0.61, 0.55);
        for (const off of [-1.22, 1.22]) {
          const p = P(ux + off, 71.57, s0 + s);
          g.lathe(
            m.steel,
            p[0],
            p[2],
            [
              [towerTop - 0.45, 0.36],
              [towerTop + 0.68, 0.3],
              [towerTop + 0.82, 0.39],
              [towerTop + 1.01, 0.24],
              [towerTop + 1.26, 0.055],
            ],
            10,
          );
        }
      }
      for (const sign of [-1, 1])
        beam(
          [ux - width(0) * 0.5, deck - 1, s0 + sign * 1.9],
          [ux + width(0) * 0.5, deck + 1.3, s0 + sign * 1.9],
          0.55,
          0.5,
        );
    }
    for (const d of [-2, 2]) {
      for (const y of [deck - 1.7, deck + 0.7, 66.9, 69.8])
        beam(
          [-half - 1.3, y, s0 + d],
          [half + 1.3, y, s0 + d],
          y > 60 ? 0.49 : 0.68,
          0.47,
        );
      for (let x = -half; x < half; x += 2) {
        beam(
          [x, 66.9, s0 + d],
          [Math.min(half, x + 2), 69.8, s0 + d],
          0.23,
          0.23,
        );
        beam(
          [x, 69.8, s0 + d],
          [Math.min(half, x + 2), 66.9, s0 + d],
          0.21,
          0.22,
        );
      }
      beam(
        [-half + 1.2, deck + 2.0, s0 + d],
        [half - 1.2, 66.8, s0 + d],
        0.35,
        0.29,
      );
      beam(
        [half - 1.2, deck + 2.0, s0 + d],
        [-half + 1.2, 66.8, s0 + d],
        0.35,
        0.29,
      );
      const mid = (66.8 + deck + 2) / 2;
      beam([-half + 1.22, mid, s0 + d], [half - 1.22, mid, s0 + d], 0.22, 0.24);
    }
    for (let x = -half; x <= half; x += 2.1)
      beam([x, 69.8, s0 - 2.1], [x, 69.8, s0 + 2.1], 0.27, 0.28);
  }
  const lo = -span - 105,
    hi = 170;
  const deckY = (s) =>
    deck + 0.92 * Math.sin(Math.PI * Math.min(1, Math.max(0, -s / span)));
  for (let s = lo; s < hi; s += 5) {
    const end = Math.min(hi, s + 5),
      y = deckY(s),
      y2 = deckY(end);
    g.quad(
      m.bridgeRoad,
      P(-half, y + 0.07, end),
      P(half, y2 + 0.07, end),
      P(half, y2 + 0.07, s),
      P(-half, y + 0.07, s),
      rectUV(0, 0, 4, 2),
    );
    for (const sign of [-1, 1]) {
      const u = (half + 0.87) * sign;
      for (const h of [-1.94, 0.13, 1.56])
        beam(
          [u, y + h, s],
          [u, y2 + h, end],
          h > 1 ? 0.077 : 0.31,
          h > 1 ? 0.075 : 0.29,
        );
      beam([u, y - 1.88, s], [u, y2 + 0.1, end], 0.18, 0.21);
      beam([u, y + 0.1, s], [u, y2 - 1.86, end], 0.18, 0.21);
      beam([u, y - 1.96, s], [u, y + 1.57, s], 0.14, 0.17);
      for (let j = 1; j < 5; j++)
        beam([u, y + 0.14, s + j], [u, y + 1.56, s + j], 0.033, 0.042);
    }
    for (const u of [-half * 0.63, 0, half * 0.63]) {
      beam([u, y - 1.9, s], [u, y2 - 1.9, end], 0.33, 0.23);
      beam([u, y - 0.3, s], [u, y2 - 0.3, end], 0.21, 0.22);
      beam([u, y - 1.83, s], [u, y2 - 0.3, end], 0.116, 0.13);
    }
    for (const sign of [-1, 1]) {
      const outer = (half + 1.11) * sign;
      beam([outer, y - 2.48, s], [outer, y2 - 2.48, end], 0.26, 0.34);
      beam([outer, y - 2.38, s], [outer, y2 - 0.51, end], 0.147, 0.17);
      beam([outer, y - 0.51, s], [outer, y2 - 2.38, end], 0.147, 0.17);
    }
    beam([-half - 1, y - 1.04, s], [half + 1, y - 1.04, s], 0.29, 1.43);
    if (s % 10 === 0)
      beam([-half, y - 1.76, s], [half, y2 - 1.76, end], 0.18, 0.15);
  }
  function cableY(s) {
    if (s > 0) {
      const t = Math.min(1, s / 154);
      return lerp(towerTop + 0.34, deck + 1.3, t) - 9 * t * (1 - t);
    }
    if (s < -span) {
      const t = Math.min(1, (-span - s) / 124);
      return lerp(towerTop + 0.34, deck + 2.7, t) - 8 * t * (1 - t);
    }
    const t = -s / span;
    return towerTop + 0.34 - (towerTop - deck - 7.9) * 4 * t * (1 - t);
  }
  for (const side of [-1, 1]) {
    for (const du of [-0.28, 0.28]) {
      const u = side * half + du;
      for (let s = lo; s < hi; s += 2.5)
        rod(
          [u, cableY(s), s],
          [u, cableY(Math.min(hi, s + 2.5)), Math.min(hi, s + 2.5)],
          0.148,
          m.cable,
          8,
        );
    }
    // Inspection handrope and forged cable bands follow the catenary.
    for (let s = lo + 2; s < hi - 3; s += 6.5) {
      const stop = Math.min(s + 6.5, hi);
      rod(
        [side * half, cableY(s) + 0.88, s],
        [side * half, cableY(stop) + 0.88, stop],
        0.035,
        m.cable,
      );
      rod(
        [side * half, cableY(s), s],
        [side * half, cableY(s) + 0.89, s],
        0.032,
        m.rivet,
      );
      for (const off of [-0.28, 0.28])
        rod(
          [side * half + off, cableY(s - 0.13), s - 0.13],
          [side * half + off, cableY(s + 0.13), s + 0.13],
          0.185,
          m.rivet,
          10,
        );
    }
    for (let s = lo + 1; s < hi; s += 4.25) {
      const y = cableY(s),
        end = deckY(s) + 0.22;
      rod([side * half, y, s], [side * half, end, s], 0.045, m.cable);
      beam([side * half - 0.43, y, s], [side * half + 0.43, y, s], 0.12, 0.18);
    }
  }
  // Masonry approaches and the open viaduct continue beyond the suspended span.
  for (const s of [45, 91, 137, -span - 48, -span - 94]) {
    for (const u of [-half + 1.0, half - 1.0]) {
      const p = P(u, 0, s);
      g.box(m.pier, p[0], 2.2, p[2], 2.8, 4.4, 3.7, 2.4);
      for (const end of [-0.64, 0.64])
        beam([u, 4.2, s + end], [u, deck - 1.6, s + end], 0.56, 0.51);
      for (let y = 4.4; y < deck - 1.8; y += 3.2)
        beam(
          [u, y, s - 0.66],
          [u, Math.min(deck - 1.8, y + 3.2), s + 0.66],
          0.2,
          0.21,
        );
      world.poles.push([p[0], p[2], 1.4]);
    }
    beam([-half + 1, deck - 6, s], [half - 1, deck - 1.3, s], 0.43, 0.48);
    beam([half - 1, deck - 6, s], [-half + 1, deck - 1.3, s], 0.43, 0.48);
  }
}
