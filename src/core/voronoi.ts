import { Mesh, Scene, StandardMaterial, Material, VertexData } from "@babylonjs/core";
import { rng } from "./noise";

export type Poly = Array<[number, number]>;

/** Clips a convex polygon to the half-plane (p - m) . n <= 0. */
function clipHalfPlane(poly: Poly, mx: number, my: number, nx: number, ny: number): Poly {
  const out: Poly = [];
  const f = (p: [number, number]) => (p[0] - mx) * nx + (p[1] - my) * ny;
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k];
    const b = poly[(k + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa <= 0) out.push(a);
    if (fa <= 0 !== fb <= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/**
 * Voronoi partition of a w x h rectangle. Each cell is the rectangle clipped by the
 * perpendicular bisector against every other seed (exact, O(n^2), fine for shard counts).
 */
export function voronoiCells(w: number, h: number, count: number, seed: number): Poly[] {
  const r = rng(seed);
  const seeds: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) seeds.push([r() * w, r() * h]);
  const rect: Poly = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  return seeds.map((si, i) => {
    let poly: Poly = rect;
    for (let j = 0; j < seeds.length && poly.length >= 3; j++) {
      if (j === i) continue;
      const sj = seeds[j];
      poly = clipHalfPlane(poly, (si[0] + sj[0]) / 2, (si[1] + sj[1]) / 2, sj[0] - si[0], sj[1] - si[1]);
    }
    return poly;
  });
}

/** Extrudes a 2D cell into a thin solid shard mesh whose origin is the cell centroid. */
export function shardMesh(name: string, poly: Poly, thickness: number, scene: Scene, material: Material | StandardMaterial): Mesh {
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    cx += p[0];
    cy += p[1];
  }
  cx /= poly.length;
  cy /= poly.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const n = poly.length;
  const t = thickness / 2;
  // Front cap (z = +t): centroid at index 0, then the ring.
  positions.push(0, 0, t);
  for (const p of poly) positions.push(p[0] - cx, p[1] - cy, t);
  // Back cap (z = -t).
  positions.push(0, 0, -t);
  for (const p of poly) positions.push(p[0] - cx, p[1] - cy, -t);
  const backC = n + 1;
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    indices.push(0, b, a);
    indices.push(backC, backC + a, backC + b);
    // Side wall.
    indices.push(a, b, backC + b, a, backC + b, backC + a);
  }
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  vd.normals = normals;
  const mesh = new Mesh(name, scene);
  vd.applyToMesh(mesh);
  mesh.material = material;
  return mesh;
}
