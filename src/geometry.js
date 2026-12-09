import * as T from "three";

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const vec = (x, y, z) => new T.Vector3(x, y, z);
const white = [1, 1, 1];
const unitUV = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export function facadeFrame(x, z, nx, nz) {
  return (u, y, d = 0) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
}
export function rectUV(u0, v0, u1, v1) {
  return [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
}
export class GeometryBatches {
  constructor(scene) {
    this.scene = scene;
    this.buffers = new Map();
    this.objects = [];
    this.detail = 0;
  }
  buffer(mat, p) {
    const id =
      mat.id +
      "/" +
      Math.floor(p[2] / 38) +
      "/" +
      Math.floor(p[0] / 55) +
      "/" +
      this.detail;
    if (!this.buffers.has(id))
      this.buffers.set(id, {
        mat,
        detail: this.detail,
        pos: [],
        nor: [],
        uv: [],
        col: [],
        idx: [],
      });
    return this.buffers.get(id);
  }
  quad(m, a, b, c, d, uv = unitUV, tint = white, ns = null) {
    const s = this.buffer(m, a),
      off = s.pos.length / 3;
    const A = vec(...a),
      n = vec(...b)
        .sub(A)
        .cross(vec(...c).sub(A))
        .normalize()
        .toArray();
    for (const [i, p] of [a, b, c, d].entries()) {
      s.pos.push(...p);
      s.nor.push(...(ns ? ns[i] : n));
      s.uv.push(...uv[i]);
      s.col.push(...tint);
    }
    s.idx.push(off, off + 1, off + 2, off, off + 2, off + 3);
  }
  tri(
    m,
    a,
    b,
    c,
    uv = [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
    tint = white,
  ) {
    const s = this.buffer(m, a),
      i = s.pos.length / 3,
      A = vec(...a);
    const n = vec(...b)
      .sub(A)
      .cross(vec(...c).sub(A))
      .normalize()
      .toArray();
    for (const [k, p] of [a, b, c].entries()) {
      s.pos.push(...p);
      s.nor.push(...n);
      s.uv.push(...uv[k]);
      s.col.push(...tint);
    }
    s.idx.push(i, i + 1, i + 2);
  }
  panel(m, P, l, b, r, t, depth = 0, uv = unitUV, tint = white) {
    this.quad(
      m,
      P(l, b, depth),
      P(r, b, depth),
      P(r, t, depth),
      P(l, t, depth),
      uv,
      tint,
    );
  }
  floor(m, x0, z0, x1, z1, y, tile = 1, tint = white) {
    this.quad(
      m,
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
      [x0, y, z0],
      rectUV(x0 / tile, -z1 / tile, x1 / tile, -z0 / tile),
      tint,
    );
  }
  box(m, x, y, z, w, h, d, tile = 1, tint = white) {
    const X = w / 2,
      Y = h / 2,
      Z = d / 2,
      top = y + Y,
      bot = y - Y;
    this.panel(
      m,
      facadeFrame(x, z + Z, 0, 1),
      -X,
      bot,
      X,
      top,
      0,
      rectUV(0, 0, w / tile, h / tile),
      tint,
    );
    this.panel(
      m,
      facadeFrame(x, z - Z, 0, -1),
      -X,
      bot,
      X,
      top,
      0,
      rectUV(0, 0, w / tile, h / tile),
      tint,
    );
    this.panel(
      m,
      facadeFrame(x + X, z, 1, 0),
      -Z,
      bot,
      Z,
      top,
      0,
      rectUV(0, 0, d / tile, h / tile),
      tint,
    );
    this.panel(
      m,
      facadeFrame(x - X, z, -1, 0),
      -Z,
      bot,
      Z,
      top,
      0,
      rectUV(0, 0, d / tile, h / tile),
      tint,
    );
    this.floor(m, x - X, z - Z, x + X, z + Z, top, tile, tint);
    this.quad(
      m,
      [x - X, bot, z - Z],
      [x + X, bot, z - Z],
      [x + X, bot, z + Z],
      [x - X, bot, z + Z],
      rectUV(0, 0, w / tile, d / tile),
      tint,
    );
  }
  beam(m, a, b, width, depth = width, tint = white) {
    const A = vec(...a),
      B = vec(...b),
      v = B.clone().sub(A).normalize();
    const x = v
      .clone()
      .cross(Math.abs(v.y) > 0.95 ? vec(0, 0, 1) : vec(0, 1, 0))
      .normalize()
      .multiplyScalar(width / 2);
    const z = x
      .clone()
      .cross(v)
      .normalize()
      .multiplyScalar(depth / 2);
    const ring = (p) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) =>
        p.clone().addScaledVector(x, i).addScaledVector(z, j).toArray(),
      );
    const f = ring(A),
      e = ring(B);
    this.quad(m, ...f, unitUV, tint);
    this.quad(m, e[3], e[2], e[1], e[0], unitUV, tint);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(
        m,
        f[j],
        f[i],
        e[i],
        e[j],
        rectUV(0, 0, width, Math.max(0.03, A.distanceTo(B))),
        tint,
      );
    }
  }
  rod(m, a, b, r1, r2 = r1, segments = 7, tint = white) {
    const A = vec(...a),
      B = vec(...b),
      v = B.clone().sub(A).normalize();
    const u = v
        .clone()
        .cross(Math.abs(v.y) > 0.96 ? vec(0, 0, 1) : vec(0, 1, 0))
        .normalize(),
      w = v.clone().cross(u),
      norm = [];
    for (let i = 0; i <= segments; i++) {
      const t = (Math.PI * 2 * i) / segments;
      norm.push(
        u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)),
      );
    }
    for (let i = 0; i < segments; i++) {
      const n = norm[i],
        q = norm[i + 1];
      this.quad(
        m,
        A.clone().addScaledVector(n, r1).toArray(),
        A.clone().addScaledVector(q, r1).toArray(),
        B.clone().addScaledVector(q, r2).toArray(),
        B.clone().addScaledVector(n, r2).toArray(),
        rectUV(i / segments, 0, (i + 1) / segments, A.distanceTo(B)),
        tint,
        [n.toArray(), q.toArray(), q.toArray(), n.toArray()],
      );
    }
  }
  lathe(m, x, z, profile, segments = 16, tint = white) {
    for (let j = 0; j < profile.length - 1; j++) {
      const [y, r] = profile[j],
        [y2, r2] = profile[j + 1];
      this.rod(m, [x, y, z], [x, y2, z], r, r2, segments, tint);
    }
  }
  cable(m, points, r = 0.017, segments = 5, tint = white) {
    for (let i = 1; i < points.length; i++)
      this.rod(m, points[i - 1], points[i], r, r, segments, tint);
  }
  curved(m, a, b, drop, r, segments = 16) {
    const points = [];
    for (let i = 0; i <= segments; i++) {
      let t = i / segments;
      points.push([
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t) - 4 * t * (1 - t) * drop,
        lerp(a[2], b[2], t),
      ]);
    }
    this.cable(m, points, r, 5);
  }
  finish() {
    const shells = new Map();
    for (const [key, s] of this.buffers) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(s.pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(s.nor, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(s.uv, 2));
      g.setAttribute("color", new T.Float32BufferAttribute(s.col, 3));
      g.setIndex(s.idx);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new T.Mesh(g, s.mat);
      mesh.castShadow = s.mat.userData.cast !== false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.userData.detail = s.detail;
      this.scene.add(mesh);
      this.objects.push(mesh);
      if (mesh.castShadow && !s.mat.alphaTest && !s.mat.transparent) {
        const cell = key.split("/").slice(1, 3).join("/");
        if (!shells.has(cell)) shells.set(cell, { pos: [], idx: [] });
        const shell = shells.get(cell),
          base = shell.pos.length / 3;
        for (const value of s.pos) shell.pos.push(value);
        for (const i of s.idx) shell.idx.push(i + base);
        mesh.castShadow = false;
      }
    }
    // Opaque structures share one shadow draw per spatial cell, independently of their surface materials.
    const shadowSurface = new T.MeshBasicMaterial({
      side: T.DoubleSide,
      colorWrite: false,
      depthWrite: false,
    });
    for (const shell of shells.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(shell.pos, 3));
      g.setIndex(shell.idx);
      g.computeBoundingSphere();
      const count = shell.idx.length;
      g.setDrawRange(0, 0);
      const proxy = new T.Mesh(g, shadowSurface);
      proxy.castShadow = true;
      proxy.matrixAutoUpdate = false;
      proxy.onBeforeShadow = () => g.setDrawRange(0, count);
      proxy.onAfterShadow = () => g.setDrawRange(0, 0);
      this.scene.add(proxy);
    }
    this.buffers.clear();
  }
}
