import { Color3, Mesh, MeshBuilder, PBRMaterial, RawTexture, Scene, Texture } from "@babylonjs/core";
import { WaterMaterial } from "@babylonjs/materials/water";
import { CONFIG } from "../config";
import { normalMapRGBA, tileableNoise } from "../core/noise";

export interface WaterSet {
  ocean: Mesh;
  pond: Mesh;
  oceanMaterial: WaterMaterial;
  pondMaterial: WaterMaterial;
  /** Advances the tide: sea level rises and falls by roughly 0.6 m. */
  update(timeSeconds: number): void;
}

/** Tileable bump map shared by both water surfaces. */
function waterNormals(scene: Scene): Texture {
  const size = 256;
  const h = tileableNoise(size, 24, 21);
  const tex = RawTexture.CreateRGBATexture(normalMapRGBA(h, size, 2.5), size, size, scene, true, true, Texture.TRILINEAR_SAMPLINGMODE);
  tex.uScale = 6;
  tex.vScale = 6;
  return tex;
}

export function buildWater(scene: Scene, reflected: Mesh[]): WaterSet {
  const bump = waterNormals(scene);

  // Ocean: a large plane at sea level. Its planar reflection renders the island.
  const ocean = MeshBuilder.CreateGround("ocean", { width: 1200, height: 1200, subdivisions: 4 }, scene);
  const oceanMaterial = new WaterMaterial("oceanWater", scene);
  oceanMaterial.bumpTexture = bump;
  oceanMaterial.windForce = -8;
  oceanMaterial.waveHeight = 0.35;
  oceanMaterial.bumpHeight = 0.5;
  oceanMaterial.windDirection.set(1, 0.4);
  oceanMaterial.waterColor = new Color3(0.02, 0.08, 0.12);
  oceanMaterial.colorBlendFactor = 0.35;
  for (const m of reflected) oceanMaterial.addToRenderList(m);
  ocean.material = oceanMaterial;

  // Pond: a smaller planar-reflection pool in the basin east of the village.
  const p = CONFIG.pond;
  const pond = MeshBuilder.CreateGround("pond", { width: p.r * 2.4, height: p.r * 2.4, subdivisions: 2 }, scene);
  pond.position.set(p.x, p.waterY, p.z);
  const pondMaterial = new WaterMaterial("pondWater", scene);
  pondMaterial.bumpTexture = bump;
  pondMaterial.windForce = 2;
  pondMaterial.waveHeight = 0.05;
  pondMaterial.bumpHeight = 0.25;
  pondMaterial.waterColor = new Color3(0.03, 0.1, 0.12);
  pondMaterial.colorBlendFactor = 0.5;
  for (const m of reflected) pondMaterial.addToRenderList(m);
  pond.material = pondMaterial;

  return {
    ocean,
    pond,
    oceanMaterial,
    pondMaterial,
    update(t: number) {
      ocean.position.y = Math.sin(t * 0.18) * 0.3 + Math.sin(t * 0.47) * 0.06;
    },
  };
}

/**
 * Wet-road puddles: thin, very smooth dielectric discs that catch the sky reflection.
 * Roughness 0.04 is used for the glass-like reflective finish from the look spec.
 */
export function addPuddle(scene: Scene, x: number, y: number, z: number, radius: number): Mesh {
  const disc = MeshBuilder.CreateDisc("puddle", { radius, tessellation: 28 }, scene);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(x, y, z);
  const mat = new PBRMaterial("puddleMat", scene);
  mat.albedoColor = new Color3(0.02, 0.03, 0.04);
  mat.metallic = 0;
  mat.roughness = 0.04;
  mat.alpha = 0.85;
  disc.material = mat;
  return disc;
}
