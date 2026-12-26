import { Color3, Mesh, MeshBuilder, PBRMaterial, Scene, Vector3, Quaternion, AbstractMesh, GlowLayer, PointLight } from "@babylonjs/core";
import { placeLimb, twoBoneIK } from "../core/ik";
import { heightAt } from "../world/terrain";

/** A simple humanoid built from primitives. Arms bend through two-bone IK toward targets. */
export class Humanoid {
  readonly root: Mesh;
  private readonly hand: Mesh;
  private readonly elbow: Mesh;
  private readonly arm: Mesh;
  private readonly forearm: Mesh;
  private readonly legL: Mesh;
  private readonly legR: Mesh;
  private phase = 0;
  reachTarget: Vector3 | null = null;

  constructor(name: string, scene: Scene, skin: PBRMaterial, cloth: PBRMaterial, hairColor: Color3) {
    this.root = new Mesh(name, scene);
    const torso = MeshBuilder.CreateCylinder(`${name}_torso`, { height: 0.9, diameterTop: 0.42, diameterBottom: 0.5, tessellation: 10 }, scene);
    torso.position.y = 1.25;
    torso.material = cloth;
    torso.parent = this.root;
    const head = MeshBuilder.CreateSphere(`${name}_head`, { diameter: 0.34, segments: 10 }, scene);
    head.position.y = 1.9;
    head.material = skin;
    head.parent = this.root;
    const hair = MeshBuilder.CreateSphere(`${name}_hair`, { diameter: 0.38, segments: 8 }, scene);
    hair.position.set(0, 1.97, -0.02);
    hair.scaling.set(1, 0.8, 1.1);
    const hairMat = new PBRMaterial(`${name}_hairMat`, scene);
    hairMat.albedoColor = hairColor;
    hairMat.roughness = 0.6;
    hairMat.metallic = 0;
    hair.material = hairMat;
    hair.parent = this.root;

    this.legL = MeshBuilder.CreateCylinder(`${name}_legL`, { height: 1, diameter: 0.18 }, scene);
    this.legR = MeshBuilder.CreateCylinder(`${name}_legR`, { height: 1, diameter: 0.18 }, scene);
    this.arm = MeshBuilder.CreateCylinder(`${name}_arm`, { height: 1, diameter: 0.13 }, scene);
    this.forearm = MeshBuilder.CreateCylinder(`${name}_forearm`, { height: 1, diameter: 0.12 }, scene);
    this.hand = MeshBuilder.CreateSphere(`${name}_hand`, { diameter: 0.16 }, scene);
    this.elbow = MeshBuilder.CreateSphere(`${name}_elbow`, { diameter: 0.01 }, scene);
    for (const m of [this.legL, this.legR, this.arm, this.forearm, this.hand]) {
      m.material = cloth;
      m.parent = this.root;
    }
    this.legL.material = cloth;
    this.hand.material = skin;
    this.elbow.isVisible = false;
  }

  /** Walk cycle plus a reach. `shoulder` is the arm root in local space. */
  animate(dt: number, moving: boolean, speed: number): void {
    this.phase += dt * speed * (moving ? 6 : 0);
    const swing = moving ? Math.sin(this.phase) * 0.35 : 0;
    placeLimb(this.legL, new Vector3(-0.14, 0.9, 0), new Vector3(-0.14 + Math.sin(swing) * 0.2, 0.0, Math.cos(swing) * 0.1));
    placeLimb(this.legR, new Vector3(0.14, 0.9, 0), new Vector3(0.14 - Math.sin(swing) * 0.2, 0.0, -Math.cos(swing) * 0.1));

    const shoulder = new Vector3(0.28, 1.6, 0);
    if (this.reachTarget) {
      // Two-bone IK: upper arm 0.42 m, forearm 0.38 m. Pole points down-back so the elbow bends naturally.
      const local = Vector3.TransformCoordinates(this.reachTarget, this.root.getWorldMatrix().clone().invert());
      const sol = twoBoneIK(shoulder, local, 0.42, 0.38, new Vector3(0, -1, -1));
      placeLimb(this.arm, shoulder, sol.joint, 1);
      placeLimb(this.forearm, sol.joint, sol.end, 1);
      this.hand.position.copyFrom(sol.end);
    } else {
      const s = new Vector3(0.28, 1.6, 0);
      const e = s.add(new Vector3(Math.sin(-swing) * 0.1, -0.42, Math.cos(swing) * 0.05));
      placeLimb(this.arm, s, e, 1);
      placeLimb(this.forearm, e, e.add(new Vector3(0, -0.38, 0.05)), 1);
      this.hand.position.copyFrom(e.add(new Vector3(0, -0.38, 0.05)));
    }
  }

  get position(): Vector3 {
    return this.root.position;
  }
}

/** Wraith: an ember-eyed spectre with a flowing tail. It haunts the village and attacks the player. */
export class Wraith {
  readonly root: Mesh;
  readonly body: Mesh;
  hp = 60;
  state: "idle" | "chase" | "dead" = "idle";
  private cooldown = 0;
  private t = Math.random() * 10;
  readonly home: Vector3;

  constructor(name: string, scene: Scene, at: Vector3, mat: PBRMaterial, glow: GlowLayer) {
    this.home = at.clone();
    this.root = new Mesh(name, scene);
    this.root.position.copyFrom(at);
    this.body = MeshBuilder.CreateSphere(`${name}_body`, { diameterX: 0.9, diameterY: 1.8, diameterZ: 0.7, segments: 12 }, scene);
    this.body.position.y = 1.2;
    this.body.material = mat;
    this.body.parent = this.root;
    const tail = MeshBuilder.CreateCylinder(`${name}_tail`, { height: 1.4, diameterTop: 0.05, diameterBottom: 0.5, tessellation: 8 }, scene);
    tail.position.y = 0.5;
    tail.material = mat;
    tail.parent = this.root;
    const eye = MeshBuilder.CreateSphere(`${name}_eye`, { diameter: 0.14 }, scene);
    eye.position.set(0, 1.7, -0.3);
    eye.material = mat;
    eye.parent = this.root;
    glow.addIncludedOnlyMesh(eye);
  }

  get alive(): boolean {
    return this.state !== "dead";
  }

  /** Returns damage dealt to the player this frame. */
  update(dt: number, playerPos: Vector3, t: number, onLive: () => void): number {
    if (!this.alive) return 0;
    this.t += dt;
    const d = Vector3.Distance(this.root.position, playerPos);
    if (this.state === "idle" && d < 12) this.state = "chase";
    if (this.state === "chase" && d > 24) this.state = "idle";
    let dmg = 0;
    if (this.state === "chase") {
      const dir = playerPos.subtract(this.root.position);
      dir.y = 0;
      if (dir.lengthSquared() > 0.5) {
        dir.normalize();
        this.root.position.addInPlace(dir.scale(2.2 * dt));
        this.root.rotationQuaternion = Quaternion.FromLookDirectionLH(dir, Vector3.Up());
      }
      this.cooldown -= dt;
      if (d < 1.6 && this.cooldown <= 0) {
        this.cooldown = 1.6;
        dmg = 10;
        onLive();
      }
    } else {
      // Drifting around home.
      this.root.position.x = this.home.x + Math.cos(this.t * 0.4) * 2;
      this.root.position.z = this.home.z + Math.sin(this.t * 0.3) * 2;
    }
    this.root.position.y = heightAt(this.root.position.x, this.root.position.z) + 0.15 * Math.sin(t * 3 + this.t);
    this.body.scaling.y = 1 + 0.04 * Math.sin(t * 4);
    return dmg;
  }

  hit(damage: number): boolean {
    this.hp -= damage;
    if (this.hp <= 0) {
      this.state = "dead";
      this.root.setEnabled(false);
      return true;
    }
    this.state = "chase";
    return false;
  }
}

export function attachLanternLight(scene: Scene, at: Vector3): PointLight {
  const light = new PointLight("fireLight", at, scene);
  light.diffuse = new Color3(1, 0.6, 0.3);
  light.range = 18;
  light.intensity = 1.2;
  return light;
}

export function nearest(list: AbstractMesh[], p: Vector3, maxDist: number): AbstractMesh | null {
  let best: AbstractMesh | null = null;
  let bestD = maxDist;
  for (const m of list) {
    const d = Vector3.Distance(m.getAbsolutePosition(), p);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}
