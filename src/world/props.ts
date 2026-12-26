import {
  AbstractMesh,
  Camera,
  Color3,
  InstancedMesh,
  Matrix,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Quaternion,
  RawTexture,
  Scene,
  Texture,
  Vector3,
  VertexBuffer,
  GlowLayer,
} from "@babylonjs/core";
import { CONFIG } from "../config";
import { heightAt } from "./terrain";
import { normalMapRGBA, rng, tileableNoise } from "../core/noise";

/* ---------- materials ---------- */

function noiseTexture(scene: Scene, seed: number, cells: number, scale: number, strength: number): Texture {
  const size = 128;
  const t = RawTexture.CreateRGBATexture(normalMapRGBA(tileableNoise(size, cells, seed), size, strength), size, size, scene, true, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.uScale = scale;
  t.vScale = scale;
  return t;
}

export interface Materials {
  bark: PBRMaterial;
  leaves: PBRMaterial;
  rock: PBRMaterial;
  paint: PBRMaterial;
  glass: PBRMaterial;
  wood: PBRMaterial;
  lantern: PBRMaterial;
}

export function buildMaterials(scene: Scene): Materials {
  const bark = new PBRMaterial("bark", scene);
  bark.albedoColor = new Color3(0.28, 0.2, 0.13);
  bark.metallic = 0;
  bark.roughness = 0.95;
  bark.bumpTexture = noiseTexture(scene, 31, 10, 2, 4);

  // Leaves: translucent so light glows through canopy edges (subsurface scattering).
  const leaves = new PBRMaterial("leaves", scene);
  leaves.albedoColor = new Color3(0.14, 0.32, 0.11);
  leaves.metallic = 0;
  leaves.roughness = 0.62;
  leaves.subSurface.isTranslucencyEnabled = true;
  leaves.subSurface.translucencyIntensity = 0.7;
  leaves.subSurface.useAlbedoToTintTranslucency = true;
  leaves.bumpTexture = noiseTexture(scene, 41, 14, 3, 2);

  const rock = new PBRMaterial("rock", scene);
  rock.albedoColor = new Color3(0.38, 0.37, 0.35);
  rock.metallic = 0;
  rock.roughness = 0.88;
  rock.bumpTexture = noiseTexture(scene, 51, 12, 2, 5);

  // Shipwreck paint: roughness 0.38 base coat with a clearcoat carrying rain beads.
  const paint = new PBRMaterial("shipPaint", scene);
  paint.albedoColor = new Color3(0.23, 0.36, 0.42);
  paint.metallic = 0;
  paint.roughness = 0.38;
  paint.clearCoat.isEnabled = true;
  paint.clearCoat.intensity = 1;
  paint.clearCoat.roughness = 0.03;
  paint.clearCoat.bumpTexture = noiseTexture(scene, 61, 22, 4, 6);

  // Glass: roughness 0.04 and fully reflective; it stays dielectric so it does not turn metallic.
  const glass = new PBRMaterial("glass", scene);
  glass.albedoColor = new Color3(0.6, 0.75, 0.8);
  glass.metallic = 0;
  glass.roughness = 0.04;
  glass.alpha = 0.3;
  glass.indexOfRefraction = 1.5;

  const wood = new PBRMaterial("wood", scene);
  wood.albedoColor = new Color3(0.32, 0.22, 0.14);
  wood.metallic = 0;
  wood.roughness = 0.7;
  wood.bumpTexture = noiseTexture(scene, 71, 8, 2, 3);

  const lantern = new PBRMaterial("lantern", scene);
  lantern.albedoColor = new Color3(1, 0.7, 0.35);
  lantern.emissiveColor = new Color3(1, 0.6, 0.25);
  lantern.metallic = 0;
  lantern.roughness = 0.3;

  return { bark, leaves, rock, paint, glass, wood, lantern };
}

/* ---------- trees ---------- */

export interface TreeLOD {
  high: InstancedMesh | Mesh;
  low: InstancedMesh | Mesh;
}

/**
 * Trees with depth: a tapered trunk plus a layered, displaced canopy. Each tree has a high-detail
 * and a low-detail version. FOV-based LOD shows the high version only while the tree is in the frustum.
 */
function buildTreePrototypes(scene: Scene, mats: Materials): { high: Mesh; low: Mesh } {
  const trunk = MeshBuilder.CreateCylinder("trunk", { height: 6, diameterTop: 0.35, diameterBottom: 0.8, tessellation: 12 }, scene);
  trunk.position.y = 3;
  trunk.material = mats.bark;

  const canopyParts = (detail: number, name: string): Mesh => {
    const parts: Mesh[] = [];
    const layers = [
      { y: 6.3, d: 3.6, s: 1.0 },
      { y: 7.4, d: 2.9, s: 0.85 },
      { y: 8.5, d: 2.1, s: 0.7 },
    ];
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const sph = MeshBuilder.CreateIcoSphere(`${name}_c${i}`, { radius: L.d / 2, subdivisions: detail }, scene);
      sph.position.set(0.4 * (i % 2 ? 1 : -1), L.y, 0.3 * (i % 2 ? -1 : 1));
      sph.scaling.set(1, 0.8, 1);
      // Displace the leaf mass so the canopy has irregular depth.
      const pos = sph.getVerticesData(VertexBuffer.PositionKind);
      if (pos) {
        const r = rng(100 + i);
        for (let k = 0; k < pos.length; k += 3) {
          const n = 1 + (r() - 0.5) * 0.25;
          pos[k] *= n;
          pos[k + 1] *= n;
          pos[k + 2] *= n;
        }
        sph.updateVerticesData(VertexBuffer.PositionKind, pos);
      }
      parts.push(sph);
    }
    const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true) as Mesh;
    merged.name = name;
    merged.material = mats.leaves;
    return merged;
  };

  const highCanopy = canopyParts(3, "canopyHigh");
  const lowCanopy = canopyParts(0, "canopyLow");
  const high = Mesh.MergeMeshes([trunk.clone("trunkHi")!, highCanopy], true, true, undefined, false, true) as Mesh;
  const low = Mesh.MergeMeshes([trunk.clone("trunkLo")!, lowCanopy], true, true, undefined, false, true) as Mesh;
  high.name = "treeHigh";
  low.name = "treeLow";
  high.material = mats.leaves;
  low.material = mats.leaves;
  trunk.dispose();
  highCanopy.dispose();
  lowCanopy.dispose();
  // Prototypes sit far below the world so they never draw; only their instances are visible.
  high.position.y = -500;
  low.position.y = -500;
  return { high, low };
}

export interface Vegetation {
  update(camera: Camera): void;
  trees: TreeLOD[];
}

export function placeVegetation(scene: Scene, mats: Materials, shadows: { addShadowCaster(m: AbstractMesh): void }, exclude: (x: number, z: number) => boolean): Vegetation {
  const protos = buildTreePrototypes(scene, mats);
  const r = rng(2024);
  const trees: TreeLOD[] = [];
  let tries = 0;
  while (trees.length < 140 && tries < 4000) {
    tries++;
    const x = (r() - 0.5) * 300;
    const z = (r() - 0.5) * 300;
    const h = heightAt(x, z);
    if (h < 2.2 || h > 11) continue;
    if (exclude(x, z)) continue;
    const scale = 0.75 + r() * 0.6;
    const yaw = r() * Math.PI * 2;
    const mat = Matrix.Compose(new Vector3(scale, scale * (0.9 + r() * 0.2), scale), Quaternion.FromEulerAngles(0, yaw, 0), new Vector3(x, h, z));
    const high = protos.high.createInstance(`tree${trees.length}h`);
    const low = protos.low.createInstance(`tree${trees.length}l`);
    const sc = new Vector3();
    const rot = new Quaternion();
    const pos = new Vector3();
    mat.decompose(sc, rot, pos);
    for (const inst of [high, low]) {
      inst.scaling.copyFrom(sc);
      inst.rotationQuaternion = rot.clone();
      inst.position.copyFrom(pos);
    }
    low.isVisible = false;
    shadows.addShadowCaster(high);
    shadows.addShadowCaster(low);
    trees.push({ high, low });
  }
  return {
    trees,
    update(camera: Camera) {
      const planes = scene.frustumPlanes;
      if (!planes) return;
      for (const t of trees) {
        const center = t.high.getBoundingInfo().boundingSphere.centerWorld;
        const radius = t.high.getBoundingInfo().boundingSphere.radiusWorld;
        const inView = frustumContains(planes, center, radius);
        const dist = Vector3.Distance(camera.position, center);
        const useHigh = inView && dist < 90;
        t.high.isVisible = useHigh;
        t.low.isVisible = !useHigh;
      }
    },
  };
}

function frustumContains(planes: { normal: Vector3; d: number }[], c: Vector3, r: number): boolean {
  for (const p of planes) {
    if (Vector3.Dot(p.normal, c) + p.d < -r) return false;
  }
  return true;
}

/* ---------- rocks ---------- */

export function placeRocks(scene: Scene, mats: Materials, shadows: { addShadowCaster(m: AbstractMesh): void }): void {
  const r = rng(77);
  for (let i = 0; i < 40; i++) {
    const x = (r() - 0.5) * 280;
    const z = (r() - 0.5) * 280;
    const h = heightAt(x, z);
    if (h < 0.3 || h > 14) continue;
    const rock = MeshBuilder.CreateIcoSphere(`rock${i}`, { radius: 0.6 + r() * 1.2, subdivisions: 2 }, scene);
    rock.scaling.set(1 + r() * 0.5, 0.6 + r() * 0.4, 1 + r() * 0.5);
    rock.position.set(x, h, z);
    rock.rotation.y = r() * Math.PI;
    rock.material = mats.rock;
    rock.receiveShadows = true;
    shadows.addShadowCaster(rock);
  }
}

/* ---------- wreck ---------- */

export interface Wreck {
  root: Mesh;
  crates: Mesh[];
}

export function buildWreck(scene: Scene, mats: Materials, shadows: { addShadowCaster(m: AbstractMesh): void }): Wreck {
  const root = new Mesh("wreckRoot", scene);
  const w = CONFIG.wreck;
  root.position.set(w.x, heightAt(w.x, w.z) - 0.6, w.z);
  root.rotation.y = w.yaw;
  root.rotation.z = 0.25; // listing on the sand

  const hull = MeshBuilder.CreateBox("hull", { width: 4.4, height: 2.2, depth: 11 }, scene);
  hull.position.y = 1.0;
  hull.material = mats.paint;
  hull.parent = root;
  hull.receiveShadows = true;
  shadows.addShadowCaster(hull);

  const bow = MeshBuilder.CreateCylinder("bow", { height: 3.6, diameterTop: 0.2, diameterBottom: 4.4, tessellation: 4 }, scene);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.position.set(0, 1, -7);
  bow.material = mats.paint;
  bow.parent = root;
  shadows.addShadowCaster(bow);

  const deck = MeshBuilder.CreateBox("deck", { width: 4.0, height: 0.15, depth: 10.4 }, scene);
  deck.position.y = 2.15;
  deck.material = mats.wood;
  deck.parent = root;
  shadows.addShadowCaster(deck);

  for (const side of [-1, 1]) {
    const win = MeshBuilder.CreatePlane("window", { width: 1.2, height: 0.8 }, scene);
    win.position.set(side * 2.21, 1.6, -1.5);
    win.rotation.y = side * Math.PI / 2;
    win.material = mats.glass;
    win.parent = root;
  }

  // Signal lamp on the mast: the one emissive light on the wreck.
  const lamp = MeshBuilder.CreateSphere("signalLamp", { diameter: 0.4 }, scene);
  lamp.position.set(0, 4.2, 0);
  lamp.material = mats.lantern;
  lamp.parent = root;

  const crates: Mesh[] = [];
  const crateMat = mats.wood;
  for (let i = 0; i < 4; i++) {
    const c = MeshBuilder.CreateBox(`crate${i}`, { size: 0.9 }, scene);
    c.position.set(-2.4 + i * 1.6, 0.45, 3.2 + (i % 2) * 0.4);
    c.material = crateMat;
    c.parent = root;
    shadows.addShadowCaster(c);
    crates.push(c);
  }
  return { root, crates };
}

/* ---------- village ---------- */

export interface Lantern {
  light: PointLight;
  orb: Mesh;
  lit: boolean;
}

export function buildVillage(scene: Scene, mats: Materials, shadows: { addShadowCaster(m: AbstractMesh): void }, glow: GlowLayer): { lanterns: Lantern[]; houses: Mesh[] } {
  const v = CONFIG.village;
  const base = v.plateauY;
  const r = rng(909);
  const houses: Mesh[] = [];
  const lanterns: Lantern[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.5;
    const d = 6 + r() * 12;
    const x = v.x + Math.cos(a) * d;
    const z = v.z + Math.sin(a) * d;
    const size = 3.2 + r() * 1.2;
    const wall = MeshBuilder.CreateBox(`house${i}`, { width: size, height: 2.6, depth: size * 0.9 }, scene);
    wall.position.set(x, base + 1.3, z);
    wall.rotation.y = a + r() * 0.4;
    wall.material = mats.wood;
    wall.receiveShadows = true;
    shadows.addShadowCaster(wall);
    // Pyramidal roof. The roof overhang casts a contact shadow onto the walls.
    const roof = MeshBuilder.CreateCylinder(`roof${i}`, { height: 1.8, diameterTop: 0, diameterBottom: size * 1.6, tessellation: 4 }, scene);
    roof.position.set(x, base + 3.5, z);
    roof.rotation.y = Math.PI / 4 + wall.rotation.y;
    roof.material = mats.paint;
    shadows.addShadowCaster(roof);
    houses.push(wall, roof);

    // Lantern beside the door: emissive orb, a point light, and a glow halo.
    const lx = x + Math.cos(a) * (size * 0.6 + 0.6);
    const lz = z + Math.sin(a) * (size * 0.6 + 0.6);
    const orb = MeshBuilder.CreateSphere(`lanternOrb${i}`, { diameter: 0.28 }, scene);
    orb.position.set(lx, base + 1.9, lz);
    orb.material = mats.lantern;
    glow.addIncludedOnlyMesh(orb);
    const light = new PointLight(`lanternLight${i}`, orb.position.clone(), scene);
    light.diffuse = new Color3(1, 0.6, 0.28);
    light.intensity = 0;
    light.range = 14;
    lanterns.push({ light, orb, lit: false });
  }
  // Ruined church bell tower, the village's landmark.
  const tower = MeshBuilder.CreateBox("tower", { width: 3, height: 9, depth: 3 }, scene);
  tower.position.set(v.x - 4, base + 4.5, v.z - 6);
  tower.material = mats.wood;
  shadows.addShadowCaster(tower);
  houses.push(tower);
  return { lanterns, houses };
}
