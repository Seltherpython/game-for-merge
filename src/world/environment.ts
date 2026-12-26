import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Effect,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  MotionBlurPostProcess,
  ReflectionProbe,
  Scene,
  ShaderMaterial,
  ShadowGenerator,
  Vector3,
  Engine,
  FreeCamera,
  GlowLayer,
  ImageProcessingConfiguration,
} from "@babylonjs/core";

/** Midnight dome with a warm horizon glow. Uses the view ray (position on a unit sphere) for the gradient. */
Effect.ShadersStore["midnightSkyVertexShader"] = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`;

Effect.ShadersStore["midnightSkyFragmentShader"] = `
precision highp float;
varying vec3 vDir;
uniform vec3 glowDir;
void main() {
  float h = clamp(vDir.y, -1.0, 1.0);
  vec3 zenith = vec3(0.012, 0.018, 0.045);
  vec3 mid = vec3(0.03, 0.05, 0.11);
  vec3 sky = mix(mid, zenith, smoothstep(0.0, 0.8, h));
  // Warm glow near the horizon, strongest toward glowDir.
  float toward = max(dot(normalize(vDir), normalize(glowDir)), 0.0);
  float horizon = exp(-abs(h) * 7.0);
  vec3 warm = vec3(1.0, 0.55, 0.22) * (0.35 * horizon + 0.45 * pow(toward, 6.0) * horizon);
  vec3 col = sky + warm;
  // Faint stars above the horizon.
  float s = fract(sin(dot(floor(vDir * 180.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  col += step(0.9975, s) * smoothstep(0.1, 0.5, h) * vec3(0.8, 0.85, 1.0) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}`;

export interface Environment {
  sun: DirectionalLight;
  shadows: ShadowGenerator;
  sky: Mesh;
  skyMaterial: ShaderMaterial;
  pipeline: DefaultRenderingPipeline;
  motionBlur: MotionBlurPostProcess;
  glow: GlowLayer;
}

export function setupEnvironment(scene: Scene, camera: FreeCamera): Environment {
  scene.clearColor = new Color4(0.02, 0.03, 0.07, 1);
  scene.ambientColor = new Color3(0.05, 0.06, 0.1);

  // Dome sky, kept centred on the camera.
  const skyMaterial = new ShaderMaterial("midnightSky", scene, { vertex: "midnightSky", fragment: "midnightSky" }, {
    attributes: ["position"],
    uniforms: ["world", "viewProjection", "glowDir"],
    needAlphaBlending: false,
  });
  const sky = MeshBuilder.CreateSphere("sky", { diameter: 900, segments: 16 }, scene);
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.material = skyMaterial;
  skyMaterial.setVector3("glowDir", new Vector3(-0.6, 0.12, 0.8));
  scene.onBeforeRenderObservable.add(() => sky.position.copyFrom(camera.position));

  // Warm bright key light (low moon / dawn glow) plus cool fill.
  const sun = new DirectionalLight("keyLight", new Vector3(-0.6, -0.5, 0.8), scene);
  sun.position = new Vector3(60, 90, -80);
  sun.intensity = 2.4;
  sun.diffuse = new Color3(1.0, 0.82, 0.6);
  sun.specular = new Color3(1.0, 0.9, 0.75);
  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.intensity = 0.35;
  fill.diffuse = new Color3(0.5, 0.6, 0.9);
  fill.groundColor = new Color3(0.12, 0.1, 0.08);

  // Soft shadows with PCF filtering; contact darkness comes from casters close to receivers.
  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.0015;
  shadows.normalBias = 0.02;
  shadows.darkness = 0.35;

  // Fog: exponential volumetric-looking haze that thickens with distance.
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0055;
  scene.fogColor = new Color3(0.05, 0.06, 0.12);

  // Sky reflection probe gives PBR materials image-based lighting without external assets.
  const probe = new ReflectionProbe("skyProbe", 128, scene);
  probe.renderList?.push(sky);
  scene.environmentTexture = probe.cubeTexture;
  scene.environmentIntensity = 0.9;

  // HDR-style pipeline: bloom, ACES filmic tone mapping, sharpen, and light-based contrast.
  const pipeline = new DefaultRenderingPipeline("pipeline", true, scene, [camera]);
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = 0.75;
  pipeline.bloomWeight = 0.45;
  pipeline.bloomKernel = 64;
  pipeline.bloomScale = 0.5;
  pipeline.samples = Math.min(4, scene.getEngine().getCaps().maxMSAASamples || 1);
  pipeline.fxaaEnabled = true;
  pipeline.sharpenEnabled = true;
  pipeline.sharpen.edgeAmount = 0.25;
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.exposure = 1.05;
  pipeline.imageProcessing.contrast = 1.15;
  pipeline.depthOfFieldEnabled = false;

  // Camera-motion blur. Depth-aware masking is not provided by this post process, so keep it subtle.
  const motionBlur = new MotionBlurPostProcess("motionBlur", scene, 1.0, camera, undefined, scene.getEngine() as Engine);
  motionBlur.motionStrength = 0.6;
  motionBlur.motionBlurSamples = 16;
  motionBlur.isObjectBased = false;

  // Glow layer for lanterns and the emissive wreck signal lamp.
  const glow = new GlowLayer("glow", scene, { mainTextureSamples: 1 });
  glow.intensity = 0.85;

  return { sun, shadows, sky, skyMaterial, pipeline, motionBlur, glow };
}
