import { Color3, Engine, FreeCamera, MeshBuilder, PBRMaterial, Scene, Vector3 } from "@babylonjs/core";
import { CONFIG } from "./config";
import { buildTerrain, heightAt } from "./world/terrain";
import { setupEnvironment } from "./world/environment";
import { buildWater, addPuddle } from "./world/water";
import { buildMaterials, placeVegetation, placeRocks, buildWreck, buildVillage } from "./world/props";
import { buildWeather, lanternHaze } from "./world/weather";
import { Humanoid, Wraith, attachLanternLight } from "./game/actors";
import { Quest } from "./game/quest";
import { shardBurst } from "./world/fracture";

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const canvas = $("game") as HTMLCanvasElement;

/* ---------- engine (mobile-aware) ---------- */
const engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" }, true);
const isTouch = matchMedia("(pointer: coarse)").matches;
// Phones render at a capped pixel ratio to keep the frame rate up.
engine.setHardwareScalingLevel(isTouch ? Math.max(1, window.devicePixelRatio / 1.5) : 1);

const scene = new Scene(engine);
const camera = new FreeCamera("cam", new Vector3(0, 10, 0), scene);
camera.minZ = 0.3;
camera.maxZ = 800;
camera.fov = 0.9; // FOV-based LOD tests the frustum from this camera
camera.inputs.clear();

const env = setupEnvironment(scene, camera);
const terrain = buildTerrain(scene);
const mats = buildMaterials(scene);
const casters = env.shadows;

/* ---------- characters ---------- */
const spawn = CONFIG.spawn;
const player = new Humanoid("castaway", scene, mats.wood, mats.wood, new Color3(0.2, 0.15, 0.1));
player.root.position.set(spawn.x, heightAt(spawn.x, spawn.z), spawn.z);
const naila = new Humanoid("naila", scene, mats.wood, mats.paint, new Color3(0.08, 0.05, 0.04));
naila.root.setEnabled(false);

/* ---------- world ---------- */
const rainAnchor = MeshBuilder.CreateSphere("rainAnchor", { diameter: 0.1 }, scene);
rainAnchor.isVisible = false;
const weather = buildWeather(scene, rainAnchor);

const wreck = buildWreck(scene, mats, casters);
const vegetation = placeVegetation(scene, mats, casters, (x, z) => {
  const v = CONFIG.village;
  const w = CONFIG.wreck;
  return Math.hypot(x - v.x, z - v.z) < v.radius + 4 || Math.hypot(x - w.x, z - w.z) < 9;
});
placeRocks(scene, mats, casters);
const village = buildVillage(scene, mats, casters, env.glow);
const water = buildWater(scene, [terrain.mesh]);
for (const [x, z] of [
  [78, 40],
  [44, 6],
  [34, -18],
]) {
  addPuddle(scene, x, heightAt(x, z) + 0.06, z, 2.4);
}

// Campfire at the camp site: dark until lit.
const campPos = new Vector3(CONFIG.campSite.x, heightAt(CONFIG.campSite.x, CONFIG.campSite.z) + 0.8, CONFIG.campSite.z);
const campLight = attachLanternLight(scene, campPos);
campLight.intensity = 0;
const campHaze = lanternHaze(scene, campPos);
campHaze.stop();

// Wraiths drift through the village.
const wraithMat = new PBRMaterial("wraith", scene);
wraithMat.albedoColor = new Color3(0.4, 0.55, 0.7);
wraithMat.emissiveColor = new Color3(0.2, 0.35, 0.5);
wraithMat.alpha = 0.7;
wraithMat.roughness = 0.9;
const v = CONFIG.village;
const wraiths = [
  [v.x + 6, v.z + 3],
  [v.x - 4, v.z - 4],
  [v.x + 1, v.z + 12],
  [v.x - 9, v.z + 9],
].map(([x, z], i) => new Wraith(`wraith${i}`, scene, new Vector3(x, heightAt(x, z), z), wraithMat, env.glow));

/* ---------- input ---------- */
const keys = new Set<string>();
window.addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === " ") e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

let joyVec = { x: 0, y: 0 };
let joyId = -1;
const joy = $("joy");
const knob = $("joyKnob");
joy.addEventListener("pointerdown", (e) => {
  joyId = e.pointerId;
  joy.setPointerCapture(e.pointerId);
});
joy.addEventListener("pointermove", (e) => {
  if (e.pointerId !== joyId) return;
  const r = joy.getBoundingClientRect();
  let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
  let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  joyVec = { x: dx, y: dy };
  knob.style.transform = `translate(${dx * 42}px, ${dy * 42}px)`;
});
const endJoy = (e: PointerEvent) => {
  if (e.pointerId !== joyId) return;
  joyId = -1;
  joyVec = { x: 0, y: 0 };
  knob.style.transform = "";
};
joy.addEventListener("pointerup", endJoy);
joy.addEventListener("pointercancel", endJoy);

// Drag anywhere on the scene to orbit the camera (touch or mouse).
let dragId = -1;
let dragX = 0;
canvas.addEventListener("pointerdown", (e) => {
  dragId = e.pointerId;
  dragX = e.clientX;
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== dragId) return;
  yaw -= (e.clientX - dragX) * 0.008;
  dragX = e.clientX;
});
const endDrag = (e: PointerEvent) => {
  if (e.pointerId === dragId) dragId = -1;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

let wantAct = false;
let wantStrike = false;
$("btnAct").addEventListener("pointerdown", () => (wantAct = true));
$("btnAtk").addEventListener("pointerdown", () => (wantStrike = true));

/* ---------- game state & HUD ---------- */
const quest = new Quest();
let crateCount = wreck.crates.length;
let yaw = Math.PI; // camera heading; the player moves relative to it
let dialogTimer = 0;
const dialog = $("dialog");
const logEl = $("log");
const questEl = $("quest");

function say(msg: string, seconds = 5) {
  dialog.textContent = msg;
  dialog.style.display = "block";
  dialogTimer = seconds;
}
function setLog(msg: string) {
  logEl.textContent = msg;
}

/* ---------- camera ---------- */
const camTarget = new Vector3();
function updateCamera(dt: number) {
  const p = player.position;
  camTarget.set(p.x, p.y + 1.6, p.z);
  const want = new Vector3(camTarget.x - Math.sin(yaw) * 6.2, camTarget.y + 2.4, camTarget.z - Math.cos(yaw) * 6.2);
  want.y = Math.max(want.y, heightAt(want.x, want.z) + 1.2); // never sink into the ground
  camera.position = Vector3.Lerp(camera.position, want, Math.min(1, dt * 8));
  camera.setTarget(camTarget);
}

/* ---------- interactions ---------- */
function interact() {
  const p = player.position;
  if (quest.stage === "salvage") {
    const crate = wreck.crates.find((c) => c.isEnabled() && Vector3.Distance(c.getAbsolutePosition(), p) < 2.6);
    if (crate) {
      crate.setEnabled(false);
      shardBurst(scene, crate.getAbsolutePosition().clone(), mats.wood);
      crateCount--;
      setLog(`Salvaged ${wreck.crates.length - crateCount} of ${wreck.crates.length} crates.`);
      if (crateCount === 0) quest.stage = "signal";
    }
  } else if (quest.stage === "camp" && !quest.hasFire) {
    if (Vector3.Distance(p, campPos) < 4) {
      quest.hasFire = true;
      quest.campLit = true;
      campLight.intensity = 1.2;
      campHaze.start();
      say("Naila: The fire will keep the wraiths back at the edge of the light.", 6);
    }
  } else if (quest.stage === "village" && !quest.lanternsLit && Vector3.Distance(p, new Vector3(v.x, p.y, v.z)) < 12) {
    quest.lanternsLit = true;
    setLog("Lanterns lit. The village breathes again, but the wraiths are still here.");
  }
}

function attack() {
  if (quest.stage !== "village") return;
  for (const w of wraiths) {
    if (!w.alive || Vector3.Distance(w.root.position, player.position) > 2.4) continue;
    const dead = w.hit(20);
    setLog(dead ? "A wraith fades into the mist." : "You strike the wraith!");
    if (dead && wraiths.every((x) => !x.alive)) {
      quest.stage = "done";
      say("Naila: The silence... the village is quiet. We can stay here now.", 9);
    }
    break;
  }
}

function advanceQuest(dt: number) {
  const p = player.position;
  if (quest.stage === "signal" && Vector3.Distance(p, new Vector3(CONFIG.signalRock.x, p.y, CONFIG.signalRock.z)) < 6) {
    quest.stage = "camp";
    naila.root.setEnabled(true);
    naila.root.position.set(CONFIG.signalRock.x + 2, heightAt(CONFIG.signalRock.x, CONFIG.signalRock.z), CONFIG.signalRock.z);
    say("Naila: You are not alone, then. I've been signalling for days. Let's make camp.", 8);
    setLog("Walk to the camp site and press USE to light the fire.");
  }
  if (quest.stage === "camp" && quest.hasFire) {
    quest.stage = "village";
    setLog("Go to the village. Light the lanterns, but beware the wraiths.");
  }
  // Naila follows at a short distance.
  if (naila.root.isEnabled() && quest.stage !== "signal") {
    const d = Vector3.Distance(naila.position, p);
    if (d > 3.2) {
      const dir = p.subtract(naila.position);
      dir.y = 0;
      dir.normalize();
      naila.position.addInPlace(dir.scale(Math.min(d - 3, 5.2 * dt)));
      naila.position.y = heightAt(naila.position.x, naila.position.z);
    }
    naila.root.lookAt(new Vector3(p.x, naila.position.y, p.z));
  }
  questEl.textContent = quest.title();
}

/* ---------- main loop ---------- */
let time = 0;
scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  time += dt;

  // Movement from joystick or keyboard, relative to the camera heading.
  let mx = joyVec.x;
  let my = joyVec.y;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  const mag = Math.min(1, Math.hypot(mx, my));
  const moving = mag > 0.1;
  if (moving) {
    const speed = 5.2 * mag;
    // Forward is away from the camera; right is 90 degrees clockwise on the ground.
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const wx = rightX * mx + fwdX * -my;
    const wz = rightZ * mx + fwdZ * -my;
    const n = Math.hypot(wx, wz) || 1;
    player.root.position.x += (wx / n) * speed * dt;
    player.root.position.z += (wz / n) * speed * dt;
    player.root.rotation.y = Math.atan2(wx / n, wz / n);
  }
  player.root.position.y = heightAt(player.root.position.x, player.root.position.z);
  player.animate(dt, moving, 1);
  naila.animate(dt, false, 1);
  rainAnchor.position.copyFrom(player.root.position).addInPlaceFromFloats(0, 8, 0);

  if (wantAct || keys.has("e")) interact();
  if (wantStrike || keys.has(" ")) attack();
  wantAct = false;
  wantStrike = false;

  // Creatures: wraiths hurt the player when close.
  let damage = 0;
  for (const w of wraiths) damage += w.update(dt, player.position, time, () => {});
  if (damage > 0) {
    quest.health = Math.max(0, quest.health - damage);
    setLog(`A wraith strikes you! Health ${quest.health}`);
    if (quest.health <= 0) {
      quest.health = 100;
      player.root.position.set(spawn.x, heightAt(spawn.x, spawn.z), spawn.z);
      setLog("You wake on the beach. Naila is searching for you.");
    }
  }

  // Lanterns flicker once lit. Fire flickers at camp.
  for (const l of village.lanterns) {
    l.light.intensity = quest.lanternsLit ? 1.0 + 0.1 * Math.sin(time * 9 + l.light.position.x) : 0;
    l.orb.scaling.setAll(quest.lanternsLit ? 1 : 0.6);
  }
  if (quest.campLit) campLight.intensity = 1.2 + 0.2 * Math.sin(time * 11);

  water.update(time);
  vegetation.update(camera);
  weather.follow(player.root.position);
  updateCamera(dt);
  advanceQuest(dt);

  if (dialogTimer > 0) {
    dialogTimer -= dt;
    if (dialogTimer <= 0) dialog.style.display = "none";
  }
});

/* ---------- start ---------- */
setLog("Four crates are still tied to the hull. Walk to them and press USE.");
questEl.textContent = quest.title();
say("The wreck groans in the surf.", 5);
window.addEventListener("resize", () => engine.resize());
engine.runRenderLoop(() => scene.render());
