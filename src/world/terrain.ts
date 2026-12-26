import { Mesh, Scene, VertexData, PBRMaterial, Color3, Texture, RawTexture, Vector3 } from "@babylonjs/core";
import { CONFIG } from "../config";
import { fbm, normalMapRGBA, tileableNoise } from "../core/noise";

/** Distance from point (px, pz) to the road polyline. */
function distToRoad(px: number, pz: number): number {
  const pts = CONFIG.road;
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x, az = pts[i].z, bx = pts[i + 1].x, bz = pts[i + 1].z;
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(px - (ax + vx * t), pz - (az + vz * t)));
  }
  return best;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ground height in metres. Sea level is y = 0. */
export function heightAt(x: number, z: number): number {
  const d = Math.hypot(x, z) / CONFIG.islandRadius;
  // Island dome that drops below sea level past the shoreline.
  let h = (1 - Math.pow(d, 2.4)) * 16 - 2.5;
  h += (fbm(x * 0.045, z * 0.045, 7, 5) - 0.5) * 9;
  h += (fbm(x * 0.2, z * 0.2, 11, 3) - 0.5) * 1.2;
  // Plateau for the abandoned village.
  const v = CONFIG.village;
  const dv = Math.hypot(x - v.x, z - v.z);
  const onPlateau = 1 - smooth(v.radius - 6, v.radius + 2, dv);
  h = h * (1 - onPlateau) + v.plateauY * onPlateau;
  // Pond bowl.
  const p = CONFIG.pond;
  const dp = Math.hypot(x - p.x, z - p.z);
  h -= (1 - smooth(p.r - 2, p.r + 4, dp)) * 2.2;
  // Road flattened to a walkable grade.
  const dr = distToRoad(x, z);
  const onRoad = (1 - smooth(2.5, 5, dr)) * 0.92;
  h = h * (1 - onRoad) + 1.2 * onRoad;
  return h;
}

/** Terrain colour from slope and height: sand, grass, dirt, rock. */
function biome(x: number, z: number, y: number, slope: number): [number, number, number] {
  const sand: [number, number, number] = [0.78, 0.7, 0.5];
  const grass: [number, number, number] = [0.2, 0.34, 0.16];
  const dirt: [number, number, number] = [0.36, 0.27, 0.18];
  const rock: [number, number, number] = [0.32, 0.31, 0.3];
  const mix = (a: number[], b: number[], t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  let c = mix(grass, sand, 1 - smooth(0.6, 2.2, y));
  c = mix(c, rock, smooth(0.45, 0.8, slope));
  c = mix(c, dirt, smooth(2.6, 0.8, distToRoad(x, z)) * 0.8);
  return c;
}

export interface Terrain {
  mesh: Mesh;
  material: PBRMaterial;
}

export function buildTerrain(scene: Scene): Terrain {
  const n = CONFIG.terrainCells;
  const half = CONFIG.terrainHalf;
  const step = (half * 2) / n;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const heights = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = -half + i * step;
      const z = -half + j * step;
      heights[j * (n + 1) + i] = heightAt(x, z);
    }
  }
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = -half + i * step;
      const z = -half + j * step;
      const y = heights[j * (n + 1) + i];
      const hl = heights[j * (n + 1) + Math.max(0, i - 1)];
      const hr = heights[j * (n + 1) + Math.min(n, i + 1)];
      const hd = heights[Math.max(0, j - 1) * (n + 1) + i];
      const hu = heights[Math.min(n, j + 1) * (n + 1) + i];
      const slope = 1 - (new Vector3(hr - hl, 2 * step, hu - hd).normalize().y);
      const c = biome(x, z, y, slope);
      positions.push(x, y, z);
      colors.push(c[0], c[1], c[2], 1);
      uvs.push(x / 12, z / 12);
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + 1;
      const c = a + (n + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.colors = colors;
  vd.uvs = uvs;
  const mesh = new Mesh("terrain", scene);
  vd.applyToMesh(mesh);
  mesh.receiveShadows = true;
  mesh.checkCollisions = false;

  // Tileable noise normal map for the ground detail.
  const size = 256;
  const h = tileableNoise(size, 16, 3);
  const nm = RawTexture.CreateRGBATexture(normalMapRGBA(h, size, 3.0), size, size, scene, true, true, Texture.TRILINEAR_SAMPLINGMODE);
  nm.uScale = 24;
  nm.vScale = 24;

  const material = new PBRMaterial("groundPBR", scene);
  material.albedoColor = new Color3(1, 1, 1);
  material.metallic = 0;
  material.roughness = 0.92;
  material.bumpTexture = nm;
  mesh.material = material;
  mesh.metadata = { heightAt };
  return { mesh, material };
}
