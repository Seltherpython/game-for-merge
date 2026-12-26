/** Shared world constants. Units are metres; sea level is y = 0. */
export const CONFIG = {
  /** Radius of the land mass before the coastline falls off. */
  islandRadius: 150,
  /** Terrain covers [-terrainHalf, +terrainHalf] on both axes. */
  terrainHalf: 180,
  terrainCells: 180,
  /** Rain streak budget requested by the look spec (GPU particles). */
  rainStreaks: 5200,
  /** The castaway starts on the beach beside the wreck. */
  spawn: { x: 100, z: 52 },
  wreck: { x: 104, z: 58, yaw: -0.9 },
  /** Campsite inland from the wreck, where the fire goes up. */
  campSite: { x: 60, z: 30 },
  /** Naila is found sitting by a signal rock on the north shore. */
  signalRock: { x: -24, z: -92 },
  /** The abandoned village on a plateau to the west. */
  village: { x: -62, z: 42, radius: 22, plateauY: 9 },
  pond: { x: 30, z: -42, r: 11, waterY: 0.5 },
  /** Road waypoints, carved flat just above sea level. */
  road: [
    { x: 100, z: 52 },
    { x: 80, z: 40 },
    { x: 60, z: 30 },
    { x: 44, z: 8 },
    { x: 32, z: -20 },
    { x: 30, z: -36 },
  ],
} as const;
