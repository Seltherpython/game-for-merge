import { Material, Scene, Vector3 } from "@babylonjs/core";
import { shardMesh, voronoiCells } from "../core/voronoi";

/** Breaks a crate into Voronoi shards that fall and fade away. Purely visual. */
export function shardBurst(scene: Scene, at: Vector3, material: Material): void {
  const cells = voronoiCells(0.9, 0.9, 7, Math.floor(at.x * 1000 + at.z * 7919));
  const shards = cells.map((poly, i) => {
    const m = shardMesh(`shard${i}`, poly, 0.12, scene, material);
    m.position.set(at.x - 0.45 + poly.reduce((a, p) => a + p[0], 0) / poly.length, at.y + 0.2, at.z - 0.45 + poly.reduce((a, p) => a + p[1], 0) / poly.length);
    return m;
  });
  const vel = shards.map((_, i) => new Vector3(Math.cos(i * 2.1) * 1.4, 2 + (i % 3), Math.sin(i * 2.1) * 1.4));
  let life = 0;
  const obs = scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    life += dt;
    shards.forEach((m, i) => {
      vel[i].y -= 9.8 * dt;
      m.position.addInPlace(vel[i].scale(dt));
      if (m.position.y < 0) {
        m.position.y = 0;
        vel[i].set(0, 0, 0);
      }
    });
    if (life > 2.2) {
      scene.onBeforeRenderObservable.remove(obs);
      shards.forEach((m) => m.dispose());
    }
  });
}
