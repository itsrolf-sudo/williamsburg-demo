import { installSignals } from "./signals.js";
export function finishBlock(g, m, w) {
  w.updateSignals = installSignals(g, m, w);
  for (const [x, z, wid, dep, h] of [
    [13.32, 5.11, 0.45, 0.32, 0.32],
    [13.88, 5.16, 0.42, 0.39, 0.25],
    [-36.52, 5.07, 0.6, 0.39, 0.34],
    [-36.46, 5.09, 0.48, 0.3, 0.2],
    [32.41, -80.23, 0.48, 0.36, 0.35],
  ]) {
    const bottom = x === -36.46 ? 0.51 : 0.17;
    g.box(m.carton, x, bottom + h / 2, z, wid, h, dep, 0.52);
    g.box(m.packingTape, x, bottom + h + 0.0008, z, 0.042, 0.002, dep + 0.001);
    g.box(
      m.packingTape,
      x,
      bottom + h - 0.034,
      z + dep / 2,
      0.042,
      0.071,
      0.003,
    );
    w.poles.push([x, z, 0.24]);
  }
}
