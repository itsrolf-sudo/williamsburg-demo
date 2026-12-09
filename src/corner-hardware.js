import { facadeFrame, rectUV } from "./geometry.js";

export function cornerHardware(g, m, world) {
  // Fold-out café board with splayed timber feet, brass hinge and chalk faces.
  const x = 14.12,
    z = 5.87,
    ang = -0.59;
  const P = facadeFrame(x, z, Math.sin(ang), Math.cos(ang));
  for (const side of [-1, 1]) {
    const off = (y) => side * (0.23 - (y - 0.17) * 0.19);
    const paper = (u, y) => P(u, y, off(y));
    for (const u of [-0.257, 0.257])
      g.beam(m.shopTrim, paper(u, 0.17), paper(u, 1.18), 0.048, 0.046);
    const lower = 0.32,
      upper = 1.12;
    g.quad(
      m.cornerLettering,
      paper(-side * 0.239, lower),
      paper(side * 0.239, lower),
      paper(side * 0.239, upper),
      paper(-side * 0.239, upper),
      rectUV(0, 0, 0.5, 1 / 3),
    );
    for (const y of [lower, upper])
      g.beam(m.shopTrim, paper(-0.263, y), paper(0.263, y), 0.049, 0.05);
  }
  world.poles.push([x, z, 0.29]);
}
