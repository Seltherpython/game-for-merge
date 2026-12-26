import { Color4, DynamicTexture, GPUParticleSystem, Mesh, ParticleSystem, Scene, Texture, Vector3 } from "@babylonjs/core";
import { CONFIG } from "../config";

/** A thin vertical streak texture for rain. */
function streakTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture("streak", { width: 8, height: 64 }, scene, false);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, 8, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(200,215,240,0)");
  g.addColorStop(0.6, "rgba(200,215,240,0.55)");
  g.addColorStop(1, "rgba(220,235,255,0.9)");
  ctx.fillStyle = g;
  ctx.fillRect(3, 0, 2, 64);
  tex.update(false);
  tex.hasAlpha = true;
  return tex;
}

/** Soft radial dot for dust motes and lantern haze. */
function dotTexture(scene: Scene): DynamicTexture {
  const size = 64;
  const tex = new DynamicTexture("dot", { width: size, height: size }, scene, false);
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.update(false);
  tex.hasAlpha = true;
  return tex;
}

export interface Weather {
  rain: GPUParticleSystem;
  dust: ParticleSystem;
  /** Follows the player so rain always falls around the camera. */
  follow(target: Vector3): void;
  setRaining(on: boolean): void;
}

export function buildWeather(scene: Scene, follow: Mesh): Weather {
  // 5,200 GPU streaks: the spec's rain budget.
  const rain = new GPUParticleSystem("rain", { capacity: CONFIG.rainStreaks, randomTextureSize: 4096 }, scene);
  rain.particleTexture = streakTexture(scene) as unknown as Texture;
  rain.emitter = follow;
  rain.createBoxEmitter(new Vector3(0, -1, 0), new Vector3(0.05, -1, 0.05), new Vector3(-30, 18, -30), new Vector3(30, 18, 30));
  rain.minLifeTime = 0.7;
  rain.maxLifeTime = 1.0;
  rain.emitRate = CONFIG.rainStreaks / 0.9;
  rain.minSize = 0.04;
  rain.maxSize = 0.07;
  rain.minScaleX = 0.4;
  rain.maxScaleX = 0.6;
  rain.minScaleY = 6;
  rain.maxScaleY = 9;
  rain.minEmitPower = 25;
  rain.maxEmitPower = 30;
  rain.gravity = new Vector3(0, -22, 0);
  rain.color1 = new Color4(0.7, 0.8, 0.95, 0.5);
  rain.color2 = new Color4(0.75, 0.85, 1, 0.4);
  rain.blendMode = ParticleSystem.BLENDMODE_ADD;
  rain.isBillboardBased = true;
  rain.start();

  // Dust motes caught in the lantern and moon light.
  const dust = new ParticleSystem("dust", 220, scene);
  dust.particleTexture = dotTexture(scene);
  dust.emitter = follow;
  dust.minEmitBox = new Vector3(-12, 0, -12);
  dust.maxEmitBox = new Vector3(12, 6, 12);
  dust.minLifeTime = 6;
  dust.maxLifeTime = 10;
  dust.emitRate = 20;
  dust.minSize = 0.04;
  dust.maxSize = 0.1;
  dust.color1 = new Color4(1, 0.9, 0.7, 0.25);
  dust.color2 = new Color4(0.8, 0.85, 1, 0.15);
  dust.direction1 = new Vector3(-0.1, 0.02, -0.1);
  dust.direction2 = new Vector3(0.1, 0.05, 0.1);
  dust.blendMode = ParticleSystem.BLENDMODE_ADD;
  dust.start();

  return {
    rain,
    dust,
    follow(target: Vector3) {
      follow.position.copyFrom(target);
    },
    setRaining(on: boolean) {
      if (on) rain.start();
      else rain.stop();
    },
  };
}

/** A soft halo sprite system that marks each lantern as a volumetric haze puff. */
export function lanternHaze(scene: Scene, at: Vector3): ParticleSystem {
  const haze = new ParticleSystem("haze", 60, scene);
  haze.particleTexture = dotTexture(scene);
  haze.emitter = at.clone();
  haze.minEmitBox = new Vector3(-0.3, 0, -0.3);
  haze.maxEmitBox = new Vector3(0.3, 0.5, 0.3);
  haze.minLifeTime = 2;
  haze.maxLifeTime = 3.5;
  haze.emitRate = 12;
  haze.minSize = 0.8;
  haze.maxSize = 1.8;
  haze.color1 = new Color4(1, 0.6, 0.3, 0.12);
  haze.color2 = new Color4(1, 0.5, 0.2, 0.06);
  haze.direction1 = new Vector3(-0.1, 0.2, -0.1);
  haze.direction2 = new Vector3(0.1, 0.3, 0.1);
  haze.blendMode = ParticleSystem.BLENDMODE_ADD;
  haze.start();
  return haze;
}
