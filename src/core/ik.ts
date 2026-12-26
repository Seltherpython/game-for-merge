import { AbstractMesh, Quaternion, Vector3 } from "@babylonjs/core";

export interface TwoBoneSolution {
  /** Elbow or knee position. */
  joint: Vector3;
  /** Hand or foot position, clamped to the reachable sphere. */
  end: Vector3;
}

/**
 * Analytic two-bone inverse kinematics.
 * Solves a limb of two segments (l1, l2) from `root` towards `target`.
 * `pole` picks which side the joint bends towards.
 */
export function twoBoneIK(root: Vector3, target: Vector3, l1: number, l2: number, pole: Vector3): TwoBoneSolution {
  const toTarget = target.subtract(root);
  const maxReach = (l1 + l2) * 0.999;
  const d = Math.min(Math.max(toTarget.length(), 1e-4), maxReach);
  const dir = toTarget.lengthSquared() > 1e-8 ? toTarget.normalize() : new Vector3(0, -1, 0);
  const end = root.add(dir.scale(d));
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let side = pole.subtract(dir.scale(Vector3.Dot(pole, dir)));
  if (side.lengthSquared() < 1e-8) side = new Vector3(1, 0, 0).subtract(dir.scale(dir.x));
  side = side.normalize();
  const joint = root.add(dir.scale(l1 * cosA)).add(side.scale(l1 * sinA));
  return { joint, end };
}

/** Stretches a unit-height cylinder so it spans from `a` to `b`. Works in the parent's local space. */
export function placeLimb(mesh: AbstractMesh, a: Vector3, b: Vector3, thickness = 1): void {
  const dir = b.subtract(a);
  const len = Math.max(dir.length(), 1e-4);
  mesh.position.copyFrom(a.add(b).scale(0.5));
  mesh.scaling.set(thickness, len, thickness);
  if (!mesh.rotationQuaternion) mesh.rotationQuaternion = Quaternion.Identity();
  Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir.normalize(), mesh.rotationQuaternion);
}
