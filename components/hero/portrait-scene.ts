/**
 * The hero portrait: an engraving-style stipple of the photograph with real depth, wearing a pair
 * of 3D glasses, in plain three.js (loaded as its own chunk).
 *
 * Data: public/portrait/portrait.bin and portrait.json, built offline by scripts/portrait.py.
 * Each point has a position in the map (x, y at 1/16 px), a depth from a monocular depth model
 * and a tone (0 light to 1 dark) that sets the dot's size and ink. The dots are already placed
 * by a dither, so the density is the drawing: dense in the hair, beard and shadows, sparse on the
 * lit skin, dissolving at the bottom of the bust. One Points draw call with a custom shader.
 *
 * Glasses: built here from the measurements on the real pair (52 mm lenses, 18 mm bridge, 145 mm
 * temples, clear acetate, keyhole bridge, hinge rivets), scaled by the pupillary distance from the
 * face landmarks and anchored on the nose bridge, turned to the head's pose. The frame is a
 * transmissive physical material lit by a room environment, so it catches the light as the head
 * turns; the lenses are thin, mostly clear, with a light blue tint (LENS_TINT; 0 turns it off).
 * Phones get a cheaper standard material. The temples are drawn only to where they would meet
 * the head (the dots do not write depth, so a full temple would show through the face).
 *
 * Intro (desktop): the dots start scattered over the whole viewport and converge onto the
 * portrait, then the glasses grow out of the nose bridge. For that the canvas is fixed over the
 * page and the camera's view offset maps the portrait's box to its place on screen, so when the
 * intro ends the canvas moves back into the box and the picture does not move by a pixel.
 * Phones skip the intro (the scene starts on the first touch) and reduced motion never mounts the
 * scene at all (see Portrait.tsx).
 *
 * Then: the whole bust turns gently towards the pointer anywhere on the page (±12° yaw, ±6°
 * pitch, damped) and breathes a little while idle. The loop runs only while the portrait is on
 * screen.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const DATA = "/portrait/portrait.bin";
const META = "/portrait/portrait.json";

/** Lens tint strength, 0 (clear) to 1 (solid brand blue). */
const LENS_TINT = 0.3;
const BRAND_BLUE = new THREE.Color("#1f3dff");

const INK = new THREE.Vector3(0.07, 0.07, 0.07); // sRGB, written straight to the canvas
const LIGHT = new THREE.Vector3(0.55, 0.55, 0.53);
const DEPTH = 0.3; // relief depth in units (the bust is 1 unit tall)
const CAMERA_Z = 2.6;
const FOV = 26;
const INTRO_MS = 1700;
const YAW = (12 * Math.PI) / 180;
const PITCH = (6 * Math.PI) / 180;

type Meta = {
  count: number;
  width: number;
  height: number;
  scale: number;
  eyeR: [number, number, number];
  eyeL: [number, number, number];
  bridge: [number, number, number];
  chin: [number, number, number];
  pd: number;
  roll: number;
  pose: [number, number, number];
};

const vertex = /* glsl */ `
  uniform float uAssemble;
  uniform float uTime;
  uniform float uScale;
  uniform vec2 uScatterC;
  uniform vec2 uScatterS;
  attribute vec3 aRand;
  attribute float aTone;
  varying float vTone;
  varying float vAlpha;

  float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }

  void main() {
    // each dot leaves a little after the others: the figure forms over about 1.7 s
    float delay = aRand.z * 0.3;
    float e = easeOut(clamp((uAssemble - delay) / 0.7, 0.0, 1.0));
    vec3 scatter = vec3(uScatterC + (aRand.xy - 0.5) * uScatterS, (aRand.z - 0.5) * 1.2);
    vec3 p = mix(scatter, position, e);

    // idle breathing
    p.z += sin(uTime * 0.9 + aRand.x * 6.2832) * 0.006 * e;
    p.x += sin(uTime * 0.5 + aRand.y * 6.2832) * 0.002 * e;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.5 + 2.1 * aTone) * uScale * (2.6 / -mv.z) * (0.55 + 0.45 * e);
    vTone = aTone;
    vAlpha = (0.85 + 0.15 * aTone) * (0.25 + 0.75 * e);
  }
`;

const fragment = /* glsl */ `
  precision mediump float;
  uniform vec3 uInk;
  uniform vec3 uLight;
  varying float vTone;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = 1.0 - smoothstep(0.36, 0.5, d);
    if (a < 0.02) discard;
    gl_FragColor = vec4(mix(uLight, uInk, 0.5 + 0.5 * vTone), a * vAlpha);
  }
`;

type Options = { phone: boolean; skipIntro: boolean; onLive: () => void };

async function loadData(): Promise<{ meta: Meta; bin: DataView }> {
  const [m, b] = await Promise.all([fetch(META), fetch(DATA)]);
  if (!m.ok || !b.ok) throw new Error("portrait data");
  const [meta, buf] = await Promise.all([m.json() as Promise<Meta>, b.arrayBuffer()]);
  return { meta, bin: new DataView(buf) };
}

/** The points as attributes. Height is 1 unit, x centred, z the relief around 0. */
function buildPoints(meta: Meta, bin: DataView) {
  const n = Math.floor(bin.byteLength / 6);
  const { width: W, height: H, scale } = meta;
  const pos = new Float32Array(n * 3);
  const tone = new Float32Array(n);
  const rand = new Float32Array(n * 3);
  // a deterministic generator so every visit draws the same intro
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const o = i * 6;
    const x = bin.getUint16(o, true) / scale;
    const y = bin.getUint16(o + 2, true) / scale;
    const z = bin.getUint8(o + 4) / 255;
    pos[i * 3] = (x - W / 2) / H;
    pos[i * 3 + 1] = 0.5 - y / H;
    pos[i * 3 + 2] = (z - 0.5) * DEPTH;
    tone[i] = bin.getUint8(o + 5) / 255;
    rand[i * 3] = rnd();
    rand[i * 3 + 1] = rnd();
    rand[i * 3 + 2] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aTone", new THREE.BufferAttribute(tone, 1));
  g.setAttribute("aRand", new THREE.BufferAttribute(rand, 3));
  return { geometry: g, count: n };
}

/** A map point (px, px, depth 0..1) in scene units. */
function toUnits(meta: Meta, p: [number, number, number]) {
  return new THREE.Vector3((p[0] - meta.width / 2) / meta.height, 0.5 - p[1] / meta.height, (p[2] - 0.5) * DEPTH);
}

/** A closed shape through the corners, each rounded with radius r. */
function roundedPolygon(corners: [number, number][], r: number) {
  const s = new THREE.Shape();
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = corners[(i + n - 1) % n];
    const [cx, cy] = corners[i];
    const [nx, ny] = corners[(i + 1) % n];
    const a = new THREE.Vector2(px - cx, py - cy).normalize().multiplyScalar(r);
    const b = new THREE.Vector2(nx - cx, ny - cy).normalize().multiplyScalar(r);
    if (i === 0) s.moveTo(cx + a.x, cy + a.y);
    else s.lineTo(cx + a.x, cy + a.y);
    s.quadraticCurveTo(cx, cy, cx + b.x, cy + b.y);
  }
  s.closePath();
  return s;
}

/**
 * The glasses, in millimetres times `mm` (units per mm), centred on the bridge, facing +z.
 * Returns the meshes and the materials to dispose.
 */
function buildGlasses(mm: number, phone: boolean, env: THREE.Texture) {
  const LENS_W = 52;
  const LENS_H = 44;
  const BRIDGE = 18;
  const TEMPLE = 36; // the first stretch of the 145 mm temples; the rest would run inside the head
  const RIM = 2.2;
  const THICK = 3.2;
  const R = 11;
  const half = LENS_W / 2 + BRIDGE / 2; // lens centre from the middle

  // soft rounded square, a little wider at the top
  const lensShape = (cx: number, grow: number) =>
    roundedPolygon(
      [
        [cx - LENS_W / 2 - grow, LENS_H / 2 + grow],
        [cx + LENS_W / 2 + grow, LENS_H / 2 + grow],
        [cx + LENS_W / 2 - 1.5 + grow, -LENS_H / 2 - grow],
        [cx - LENS_W / 2 + 1.5 - grow, -LENS_H / 2 - grow],
      ],
      R + grow,
    );

  const extrude: THREE.ExtrudeGeometryOptions = {
    depth: THICK,
    bevelEnabled: true,
    bevelThickness: 0.5,
    bevelSize: 0.5,
    bevelSegments: 2,
    curveSegments: 12,
  };
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const rim = lensShape(side * half, RIM);
    rim.holes.push(lensShape(side * half, 0));
    parts.push(new THREE.ExtrudeGeometry(rim, extrude));
  }
  // keyhole bridge: an arch between the lenses, open at the bottom
  const yb = LENS_H / 2 - 8;
  const r1 = BRIDGE / 2 + RIM + 0.6;
  const r2 = BRIDGE / 2 - 1.4;
  const key = new THREE.Shape();
  key.moveTo(r1, yb - 3);
  key.lineTo(r1, yb);
  key.absarc(0, yb, r1, 0, Math.PI, false);
  key.lineTo(-r1, yb - 3);
  key.lineTo(-r2, yb - 3);
  key.lineTo(-r2, yb);
  key.absarc(0, yb, r2, Math.PI, 0, true);
  key.lineTo(r2, yb - 3);
  key.closePath();
  parts.push(new THREE.ExtrudeGeometry(key, extrude));
  // temples: back from the hinges, flaring out a little
  const hingeX = half + LENS_W / 2 + RIM;
  const hingeY = LENS_H / 2 - 7;
  for (const side of [-1, 1]) {
    const t = new THREE.BoxGeometry(2.6, 5, TEMPLE).toNonIndexed();
    t.translate(0, 0, -TEMPLE / 2);
    t.rotateY(side * 0.07);
    t.translate(side * (hingeX + 1.3), hingeY, THICK / 2);
    parts.push(t);
  }
  const frameGeo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  frameGeo.scale(mm, mm, mm);

  // hinge rivets, a pair on each side
  const rivetParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (const dy of [-1.6, 1.6]) {
      const c = new THREE.CylinderGeometry(0.9, 0.9, 0.7, 10).toNonIndexed();
      c.rotateX(Math.PI / 2);
      c.translate(side * (hingeX - 2.2), hingeY + dy, THICK + 0.6);
      rivetParts.push(c);
    }
  }
  const rivetGeo = mergeGeometries(rivetParts, false);
  rivetParts.forEach((p) => p.dispose());
  rivetGeo.scale(mm, mm, mm);

  // lenses: flat, inside the rims
  const lensGeo = mergeGeometries([new THREE.ShapeGeometry(lensShape(-half, 0), 12), new THREE.ShapeGeometry(lensShape(half, 0), 12)], false);
  lensGeo.translate(0, 0, THICK * 0.45);
  lensGeo.scale(mm, mm, mm);

  const frameMat = phone
    ? new THREE.MeshStandardMaterial({ color: "#c9c9c2", roughness: 0.35, metalness: 0, transparent: true, opacity: 0.85, envMap: env, envMapIntensity: 0.6 })
    : new THREE.MeshPhysicalMaterial({
        color: "#c6c6be",
        transmission: 0.38,
        thickness: 2.6 * mm,
        roughness: 0.4,
        ior: 1.49,
        attenuationColor: new THREE.Color("#b9b9b1"),
        attenuationDistance: 10 * mm,
        envMap: env,
        envMapIntensity: 0.75,
        clearcoat: 0.5,
        clearcoatRoughness: 0.3,
      });
  // a thin wash of the brand blue (its strength is LENS_TINT) with a glossy reflection
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: BRAND_BLUE,
    emissive: BRAND_BLUE,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.04 + 0.5 * LENS_TINT,
    roughness: 0.08,
    metalness: 0,
    envMap: env,
    envMapIntensity: phone ? 0.5 : 0.8,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rivetMat = new THREE.MeshStandardMaterial({ color: "#9a9a94", roughness: 0.3, metalness: 0.9, envMap: env });

  const frame = new THREE.Mesh(frameGeo, frameMat);
  const rivets = new THREE.Mesh(rivetGeo, rivetMat);
  const lenses = new THREE.Mesh(lensGeo, lensMat);
  lenses.renderOrder = 3;
  const g = new THREE.Group();
  g.add(frame, rivets, lenses);
  return {
    group: g,
    dispose: () => {
      [frameGeo, rivetGeo, lensGeo].forEach((x) => x.dispose());
      [frameMat, lensMat, rivetMat].forEach((x) => x.dispose());
    },
  };
}

export async function mountPortrait(container: HTMLElement, opts: Options): Promise<() => void> {
  const { meta, bin } = await loadData();
  const { geometry, count } = buildPoints(meta, bin);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.phone ? 1.5 : 2));
  renderer.setClearColor(0xffffff, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 10);
  camera.position.set(0, 0, CAMERA_Z);
  // world units visible across the box's height at z = 0
  const unitsAcrossBox = 2 * CAMERA_Z * Math.tan((FOV / 2) * (Math.PI / 180));

  // lighting for the glasses: a room reflected in the acetate and the lenses, plus one key light
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(1, 1.4, 2.2);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd8d8d0, 0.8));

  const uniforms = {
    uAssemble: { value: opts.skipIntro ? 1 : 0 },
    uTime: { value: 0 },
    uScale: { value: 1 },
    uScatterC: { value: new THREE.Vector2(0, 0) },
    uScatterS: { value: new THREE.Vector2(2.6, 1.8) },
    uInk: { value: INK },
    uLight: { value: LIGHT },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.renderOrder = 2;
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  // ---- the glasses on the face
  const bridge = toUnits(meta, meta.bridge);
  const eyeR = toUnits(meta, meta.eyeR);
  const eyeL = toUnits(meta, meta.eyeL);
  const [pitchDeg, yawDeg] = meta.pose;
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const roll = (-meta.roll * Math.PI) / 180; // the eye line, image y down -> scene y up
  // the projected pupillary distance is the true 63 mm foreshortened by the yaw
  const mm = eyeR.distanceTo(eyeL) / (63 * Math.cos(yaw));
  const glasses = buildGlasses(mm, opts.phone, env);
  const head = new THREE.Group();
  head.position.copy(bridge);
  head.rotation.set(pitch, yaw, roll, "YXZ");
  // the lenses are centred on the eye line (the bridge landmark is a little above it) and the
  // frame sits in front of the skin
  glasses.group.position.set(0, (eyeR.y + eyeL.y) / 2 - bridge.y + 1.5 * mm, 9 * mm);
  head.add(glasses.group);
  group.add(head);

  // ---- two placements for the canvas: over the whole page during the intro, then in the box
  let intro = !opts.skipIntro;
  const placeInBox = () => {
    canvas.style.cssText = "position:absolute;inset:0;";
    container.append(canvas);
  };
  const placeOverPage = () => {
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;";
    document.body.append(canvas);
  };

  /** Sizes the renderer and camera. In the intro the camera's view offset puts the portrait's
   *  box exactly where it is on screen, so the picture is the same in both placements. */
  const resize = () => {
    const r = container.getBoundingClientRect();
    const bw = Math.round(r.width);
    const bh = Math.round(r.height);
    if (!bw || !bh) return;
    camera.aspect = bw / bh;
    if (intro) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      renderer.setSize(vw, vh, false);
      camera.setViewOffset(bw, bh, -r.left, -r.top, vw, vh);
      // the scatter covers the viewport: its centre and size in world units
      const u = unitsAcrossBox / bh;
      uniforms.uScatterC.value.set((vw / 2 - (r.left + bw / 2)) * u, -(vh / 2 - (r.top + bh / 2)) * u);
      uniforms.uScatterS.value.set(vw * u * 1.1, vh * u * 1.1);
    } else {
      renderer.setSize(bw, bh, false);
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    uniforms.uScale.value = (bh / 640) * renderer.getPixelRatio();
  };
  if (intro) placeOverPage();
  else placeInBox();
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    if (!running) renderer.render(scene, camera);
  });
  ro.observe(container);
  const onWindowResize = () => {
    if (intro) resize();
  };
  window.addEventListener("resize", onWindowResize);

  const endIntro = () => {
    intro = false;
    placeInBox();
    resize();
  };

  // ---- pointer: the bust turns towards it anywhere on the page
  const target = { x: 0, y: 0 };
  const fine = window.matchMedia("(pointer: fine)").matches;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = -((e.clientY / window.innerHeight) * 2 - 1);
  };
  const onLeave = () => {
    target.x = 0;
    target.y = 0;
  };
  if (fine) {
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
  }

  // ---- loop
  const timer = new THREE.Timer();
  timer.connect(document);
  let running = false;
  let live = false;
  let visible = true;
  const start = performance.now();
  const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  const frame = () => {
    timer.update();
    const t = timer.getElapsed();
    uniforms.uTime.value = t;
    if (intro) {
      // the box may have scrolled or the window changed: keep the portrait on its box
      resize();
      uniforms.uAssemble.value = Math.min(1, (performance.now() - start) / INTRO_MS);
    }
    const settled = uniforms.uAssemble.value;
    // the glasses grow out of the nose bridge as the last dots land
    const gs = easeOut((settled - 0.72) / 0.28);
    glasses.group.visible = gs > 0.01;
    glasses.group.scale.setScalar(Math.max(gs, 0.001));
    if (fine) {
      group.rotation.y += (target.x * YAW * settled - group.rotation.y) * 0.05;
      group.rotation.x += (-target.y * PITCH * settled - group.rotation.x) * 0.05;
    } else {
      group.rotation.y = Math.sin(t * 0.4) * YAW * 0.6;
      group.rotation.x = Math.sin(t * 0.27) * PITCH * 0.5;
    }
    renderer.render(scene, camera);
    if (!live) {
      live = true;
      opts.onLive();
    }
    // the last intro frame is drawn with the final positions; the next one comes from the box
    if (intro && settled >= 1) endIntro();
  };
  const run = () => {
    if (running || !visible) return;
    running = true;
    renderer.setAnimationLoop(frame);
  };
  const stop = () => {
    running = false;
    renderer.setAnimationLoop(null);
  };
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting || intro;
    if (visible) run();
    else stop();
  });
  io.observe(container);
  const onVisibility = () => (document.hidden ? stop() : run());
  document.addEventListener("visibilitychange", onVisibility);
  run();

  // for checks in a browser: draw calls and point count
  Object.assign(window, { __portrait: { renderer, count } });

  return () => {
    stop();
    io.disconnect();
    ro.disconnect();
    timer.dispose();
    window.removeEventListener("resize", onWindowResize);
    document.removeEventListener("visibilitychange", onVisibility);
    if (fine) {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    }
    geometry.dispose();
    material.dispose();
    glasses.dispose();
    env.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
