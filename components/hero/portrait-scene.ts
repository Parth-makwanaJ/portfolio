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
 * Glasses: the real pair. The frame is extruded from the silhouette of its front-view cutout and
 * wears the cutout as a picture on its front (glasses-outline.ts, scripts/glasses-cutout.py),
 * scaled by the pupillary distance from the face landmarks and anchored on the nose bridge,
 * turned to the head's pose. The sides are clear acetate lit by a room environment; the lenses
 * are thin, mostly clear, with a light blue tint (LENS_TINT; 0 turns it off). Phones get a
 * cheaper material for the acetate. The temples are drawn only to where they would meet
 * the head (the dots do not write depth, so a full temple would show through the face).
 *
 * Intro (desktop): the dots start scattered over the whole viewport and converge onto the
 * portrait, then the glasses grow out of the nose bridge. For that the canvas is fixed over the
 * page and the camera's view offset maps the portrait's box to its place on screen, so when the
 * intro ends the canvas moves back into the box and the picture does not move by a pixel.
 * Phones skip the intro (the scene starts on the first touch) and reduced motion never mounts the
 * scene at all (see Portrait.tsx).
 *
 * One frame, wherever it is drawn: the still in the page (portrait-still.webp) is this scene's own
 * rest frame without the glasses (scripts/render-still.mjs renders it from ?portrait=still), the
 * canvas fills exactly the same 3:4 box, and over the page the canvas is given the same pixel size
 * it draws at (never width: 100% against innerWidth, which differ by the scrollbar on desktop and
 * by the toolbar on phones). Only width changes refit: a height-only resize (a phone's toolbar
 * showing or hiding) changes nothing here.
 *
 * Then: with a mouse, the whole bust turns gently towards the pointer anywhere on the page (±12°
 * yaw, ±6° pitch, damped), from the pointer's place in the viewport only, never from the scroll.
 * Touch devices have no turn. The dots breathe a little while idle. The loop runs only while the
 * portrait is on screen.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLASSES } from "@/components/hero/glasses-outline";
import { onLift } from "@/lib/motion/portrait-bridge";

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
const TILT = (22 * Math.PI) / 180; // the lift-off: how far the glasses tilt back
const APPROACH = 0.16; // ...and come towards the camera (units; the bust is 1 unit tall)
const PITCH = (6 * Math.PI) / 180;
/** the still's size (scripts/render-still.mjs): 3:4, like the box */
const STILL_W = 960;
const STILL_H = 1280;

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
  uniform float uFade;
  varying float vTone;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = 1.0 - smoothstep(0.36, 0.5, d);
    if (a < 0.02) discard;
    gl_FragColor = vec4(mix(uLight, uInk, 0.5 + 0.5 * vTone), a * vAlpha * (1.0 - uFade));
  }
`;

type Options = {
  phone: boolean;
  skipIntro: boolean;
  onLive: () => void;
  /** review views: the glasses alone, or the face with the glasses, both still and from the front;
   *  "still" renders the rest frame without the glasses at STILL_W x STILL_H for the page's still */
  debug?: "glasses" | "face" | "still";
  /** review views: a fixed turn of the head, in degrees (positive = to the viewer's right) */
  turn?: number;
};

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

function shapeFrom(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/**
 * My glasses, from the cutout of the real pair (glasses-outline.ts): the silhouette with its two
 * lens holes is extruded 4.4 mm for the frame's thickness, and the cutout itself is laid over
 * the front as a picture, so the front is exactly the photo (rims, keyhole bridge, rivets). The
 * lenses are separate: flat, nearly clear, with the light blue gradient. Clear temples with a
 * silver wire core go back from the end pieces. Units: millimetres times `mm`; origin at the
 * middle of the bridge at lens-centre height, facing +z.
 */
function buildGlasses(mm: number, phone: boolean, env: THREE.Texture, picture: THREE.Texture) {
  const FDEPTH = 4.4; // front to back
  const outer = GLASSES.outer;
  const shape = shapeFrom(outer);
  for (const hole of GLASSES.holes) shape.holes.push(shapeFrom(hole));
  const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: FDEPTH, bevelEnabled: false, curveSegments: 1 });
  frameGeo.scale(mm, mm, mm);

  // the picture over the front
  const pic = GLASSES.picture;
  const faceGeo = new THREE.PlaneGeometry(pic.w, pic.h);
  faceGeo.translate(pic.x + pic.w / 2, pic.y - pic.h / 2, FDEPTH + 0.05);
  faceGeo.scale(mm, mm, mm);

  // temples: from behind the end pieces (the outermost points of the silhouette) to where the
  // head hides them
  const TEMPLE = 38;
  const xs = outer.map((p) => p[0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const endY = (side: number) => {
    const edge = side < 0 ? minX : maxX;
    const near = outer.filter((p) => Math.abs(p[0] - edge) < 4).map((p) => p[1]);
    return near.reduce((a, b) => a + b, 0) / near.length;
  };
  const parts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const hx = side < 0 ? minX + 2.2 : maxX - 2.2;
    const hy = endY(side);
    const temple = new THREE.BoxGeometry(1.6, 4.2, TEMPLE).toNonIndexed();
    temple.translate(0, 0, -TEMPLE / 2);
    temple.rotateY(side * 0.06);
    temple.translate(hx, hy, 0.4);
    parts.push(temple);
    const wire = new THREE.CylinderGeometry(0.4, 0.4, TEMPLE - 2, 8).toNonIndexed();
    wire.rotateX(Math.PI / 2);
    wire.translate(0, 0, -TEMPLE / 2);
    wire.rotateY(side * 0.06);
    wire.translate(hx, hy, 0.4);
    metalParts.push(wire);
  }
  const templeGeo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  templeGeo.scale(mm, mm, mm);
  const metalGeo = mergeGeometries(metalParts, false);
  metalParts.forEach((p) => p.dispose());
  metalGeo.scale(mm, mm, mm);

  // lenses: flat, filling the holes, just behind the picture; their alpha map is the blue
  // gradient (strong at the top, clear at the bottom), so the eyes are always visible
  const lensGeo = mergeGeometries(
    GLASSES.holes.map((h) => new THREE.ShapeGeometry(shapeFrom(h), 1)),
    false,
  );
  lensGeo.translate(0, 0, FDEPTH * 0.5);
  const lensBox = new THREE.Box3().setFromBufferAttribute(lensGeo.getAttribute("position") as THREE.BufferAttribute);
  const uv = lensGeo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, (uv.getY(i) - lensBox.min.y) / (lensBox.max.y - lensBox.min.y));
  lensGeo.scale(mm, mm, mm);
  const grad = new Uint8Array(64 * 4);
  for (let i = 0; i < 64; i++) {
    const t = i / 63; // 0 at the bottom, 1 at the top
    const a = Math.round(Math.min(1, (0.04 + 0.6 * Math.pow(t, 1.4)) * LENS_TINT * 2.2) * 255);
    grad.set([a, a, a, 255], i * 4); // alphaMap reads the green channel
  }
  const alphaMap = new THREE.DataTexture(grad, 1, 64, THREE.RGBAFormat);
  alphaMap.needsUpdate = true;

  const acetate = phone
    ? new THREE.MeshStandardMaterial({ color: "#c7cdd6", roughness: 0.25, metalness: 0, transparent: true, opacity: 0.78, envMap: env, envMapIntensity: 0.9 })
    : new THREE.MeshPhysicalMaterial({
        color: "#c7cdd6",
        transparent: true,
        opacity: 0.74,
        roughness: 0.1,
        metalness: 0,
        ior: 1.49,
        envMap: env,
        envMapIntensity: 1.1,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        specularIntensity: 1,
      });
  const faceMat = new THREE.MeshStandardMaterial({ map: picture, transparent: true, alphaTest: 0.03, roughness: 0.35, metalness: 0, envMap: env, envMapIntensity: 0.5 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: BRAND_BLUE,
    emissive: BRAND_BLUE,
    emissiveIntensity: 0.35,
    transparent: true,
    alphaMap,
    roughness: 0.06,
    metalness: 0,
    envMap: env,
    envMapIntensity: phone ? 0.5 : 0.7,
    clearcoat: 0.8,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#c9cbd1", roughness: 0.28, metalness: 0.95, envMap: env, envMapIntensity: 1.2, transparent: true });

  const frame = new THREE.Mesh(frameGeo, acetate);
  frame.renderOrder = 4;
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.renderOrder = 5;
  const temples = new THREE.Mesh(templeGeo, acetate);
  const metal = new THREE.Mesh(metalGeo, metalMat);
  const lenses = new THREE.Mesh(lensGeo, lensMat);
  lenses.renderOrder = 3;
  const g = new THREE.Group();
  g.add(frame, face, temples, metal, lenses);
  const mats = [acetate, faceMat, lensMat, metalMat];
  const base = mats.map((m) => m.opacity);
  return {
    group: g,
    face,
    /** fades the whole pair: 0 = as built, 1 = gone */
    fade: (k: number) => mats.forEach((m, i) => (m.opacity = base[i] * (1 - k))),
    dispose: () => {
      [frameGeo, faceGeo, templeGeo, metalGeo, lensGeo].forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
      alphaMap.dispose();
    },
  };
}

const PICTURE = "/images/glasses/glasses-front@2x.webp";

export async function mountPortrait(container: HTMLElement, opts: Options): Promise<() => void> {
  const [{ meta, bin }, picture] = await Promise.all([loadData(), new THREE.TextureLoader().loadAsync(PICTURE)]);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  const { geometry, count } = buildPoints(meta, bin);

  const still = opts.debug === "still";
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: "high-performance", preserveDrawingBuffer: still });
  renderer.setPixelRatio(still ? 1 : Math.min(window.devicePixelRatio, opts.phone ? 1.5 : 2));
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
    uFade: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.visible = opts.debug !== "glasses";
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
  // the scale comes from the traced pair: the pupillary distance in the frame's millimetres
  const pdUnits = eyeR.distanceTo(eyeL);
  // the frame is drawn a little smaller than the trace (which follows the rim's outer light) and
  // raised 2 mm, so the bottom rims clear the cheeks and the pupils sit above the lens centres
  const FIT = 0.91;
  const LIFT_MM = 2;
  const mm = (FIT * pdUnits) / (GLASSES.pdMm * Math.cos(yaw));
  const glasses = buildGlasses(mm, opts.phone, env, picture);
  const head = new THREE.Group();
  head.position.copy(bridge);
  head.rotation.set(pitch, yaw, roll, "YXZ");
  // the lens centres sit where they were traced on the photo (a little below the nose-bridge
  // landmark), and the frame sits in front of the skin
  glasses.group.position.set(0, -GLASSES.centreBelowBridgePd * pdUnits + (LIFT_MM * mm) / FIT, 9 * mm);
  const glassesRest = glasses.group.position.clone();
  head.add(glasses.group);
  group.add(head);

  // ---- two placements for the canvas: over the whole page during the intro and the scroll
  // lift-off (the glasses leave the box), otherwise in the box
  let intro = !opts.skipIntro;
  let lifted = false;
  const overPage = () => intro || lifted;
  const placeInBox = () => {
    canvas.style.cssText = "position:absolute;inset:0;";
    container.append(canvas);
  };
  // over the page the canvas has an explicit pixel size, the size it draws at: the width of the
  // page without the scrollbar, and the height of the viewport in the intro or down to the box's
  // bottom in the lift (the glasses only go up from there)
  let overH = 0;
  const placeOverPage = () => {
    overH = 0;
    canvas.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:40;";
    document.body.append(canvas);
  };

  let fits = 0;
  /** Sizes the renderer and camera. Over the page the camera's view offset puts the portrait's
   *  box exactly where it is on screen, so the picture is the same in both placements. */
  const resize = () => {
    const r = still ? { left: 0, top: 0, width: STILL_W, height: STILL_H, bottom: STILL_H } : container.getBoundingClientRect();
    const bw = Math.round(r.width);
    const bh = Math.round(r.height);
    if (!bw || !bh) return;
    fits++;
    camera.aspect = r.width / r.height;
    if (overPage()) {
      const vw = document.documentElement.clientWidth;
      overH = intro ? document.documentElement.clientHeight : Math.max(overH, Math.ceil(r.bottom), 1);
      const vh = overH;
      renderer.setSize(vw, vh, false);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      camera.setViewOffset(r.width, r.height, -r.left, -r.top, vw, vh);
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
  if (overPage()) placeOverPage();
  else placeInBox();
  resize();
  // over the page, the camera's view offset is the box's place on screen: redo it when it moves
  let seen = { left: NaN, top: NaN };
  const follow = () => {
    const r = container.getBoundingClientRect();
    if (r.left === seen.left && r.top === seen.top) return;
    seen = { left: r.left, top: r.top };
    resize();
  };
  const ro = new ResizeObserver(() => {
    resize();
    if (!running) renderer.render(scene, camera);
  });
  ro.observe(container);
  // the box itself only changes with the width (ResizeObserver above); over the page, only the
  // width matters too, except in the intro, which covers the viewport
  let lastWidth = document.documentElement.clientWidth;
  const onWindowResize = () => {
    const w = document.documentElement.clientWidth;
    if (w === lastWidth && !intro) return;
    lastWidth = w;
    if (overPage()) resize();
  };
  window.addEventListener("resize", onWindowResize);

  const endIntro = () => {
    intro = false;
    placeInBox();
    resize();
  };

  // ---- pointer: the bust turns towards it anywhere on the page
  const target = { x: 0, y: 0 };
  const fine = !opts.debug && window.matchMedia("(pointer: fine)").matches;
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

  // ---- the scroll lift-off (lib/motion/portrait-bridge): the real glasses rise straight up off
  // the eyes, tilt back a little and come towards the camera until they are above the viewport;
  // the dots fade. The canvas covers the page meanwhile so they can leave the box. The bust turns
  // back to the front as it starts. Phones: the glasses also fade as they rise.
  let lift = 0;
  /** the rise, in world units, that puts the glasses above the top of the viewport */
  const riseFor = (r: number) => {
    const box = container.getBoundingClientRect();
    const px = box.top + (sprite.y + sprite.h) * box.height + 48; // from the frame's bottom edge to the top, plus a margin
    const u = unitsAcrossBox / Math.max(1, box.height);
    return (px * u * (CAMERA_Z - (glassesRest.z + APPROACH))) / CAMERA_Z * r;
  };

  // where the picture on the frame lands in the box at rest (fractions of its width and height;
  // scripts/write-glasses-sprite.mjs reads it from window.__portrait)
  const sprite = (() => {
    head.updateMatrixWorld(true);
    const cam = new THREE.PerspectiveCamera(FOV, container.clientWidth / container.clientHeight, 0.5, 10);
    cam.position.copy(camera.position);
    cam.updateMatrixWorld(true);
    const box = new THREE.Box2();
    const pos = glasses.face.geometry.getAttribute("position") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(glasses.face.matrixWorld).project(cam);
      box.expandByPoint(new THREE.Vector2((v.x + 1) / 2, (1 - v.y) / 2));
    }
    return { x: box.min.x, y: box.min.y, w: box.max.x - box.min.x, h: box.max.y - box.min.y };
  })();
  /** the frame's box on screen right now, in viewport pixels (scripts/check-glasses-path.mjs) */
  const screenRect = () => {
    // through the canvas's CSS box, wherever it is (in the box, or over the page)
    const c = canvas.getBoundingClientRect();
    const W = c.width;
    const H = c.height;
    const ox = c.left;
    const oy = c.top;
    const box = new THREE.Box2();
    const pos = glasses.face.geometry.getAttribute("position") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(glasses.face.matrixWorld).project(camera);
      box.expandByPoint(new THREE.Vector2(ox + ((v.x + 1) / 2) * W, oy + ((1 - v.y) / 2) * H));
    }
    return { left: box.min.x, top: box.min.y, right: box.max.x, bottom: box.max.y };
  };

  /** the dots' bounding box on screen, in viewport px: projected through the camera and mapped onto
   *  the canvas's CSS box, which is what the browser shows (it stretches the drawing to that box) */
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const bustRect = () => {
    const c = canvas.getBoundingClientRect();
    group.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const v = new THREE.Vector3();
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
      v.set(x, y, z).applyMatrix4(group.matrixWorld).project(camera);
      const sx = c.left + ((v.x + 1) / 2) * c.width;
      const sy = c.top + ((1 - v.y) / 2) * c.height;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  };

  // ---- loop
  const timer = new THREE.Timer();
  timer.connect(document);
  // checks (and the still): no breathing, and unless keepTurn, no turn either
  let held = still;
  let keepTurn = false;
  let running = false;
  let live = false;
  let visible = true;
  const start = performance.now();
  const free = { x: 0, y: 0 }; // the turn towards the pointer (or the idle sway)
  const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  const frame = () => {
    timer.update();
    const t = held ? 0 : timer.getElapsed();
    uniforms.uTime.value = t;
    if (intro) {
      // the box may have scrolled or the window changed: keep the portrait on its box
      resize();
    } else if (lifted) {
      // over the page during the lift: the hero scrolls on once its pin ends, so follow the box
      follow();
    }
    if (intro) {
      uniforms.uAssemble.value = Math.min(1, (performance.now() - start) / INTRO_MS);
    }
    const settled = uniforms.uAssemble.value;
    // the glasses grow out of the nose bridge as the last dots land
    const gs = easeOut((settled - 0.72) / 0.28);
    glasses.group.visible = !still && gs > 0.01 && lift < 1;
    glasses.group.scale.setScalar(Math.max(gs, 0.001));
    if (held && !keepTurn) {
      free.x = free.y = 0;
    } else if (fine) {
      free.y += (target.x * YAW * settled - free.y) * 0.05;
      free.x += (-target.y * PITCH * settled - free.x) * 0.05;
    } else if (opts.debug) {
      free.y = ((opts.turn ?? 0) * Math.PI) / 180;
    }
    // the turn follows the pointer only: the scroll (and the lift) never changes it
    group.rotation.y = free.y;
    group.rotation.x = free.x;
    const bump = Math.sin(Math.PI * Math.min(1, lift / 0.8)); // the tilt: none, back, none again near the top
    glasses.group.position.set(glassesRest.x, glassesRest.y + riseFor(lift), glassesRest.z + APPROACH * Math.min(1, lift / 0.6));
    glasses.group.rotation.x = -TILT * bump;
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
  // a page transition is covering the page, which is about to be replaced: stop drawing, so the
  // brush stroke gets every frame (components/transition/run.ts)
  const onCover = () => {
    visible = false;
    stop();
  };
  window.addEventListener("pt:cover", onCover);
  run();

  onLift((st) => {
    lift = st.rise;
    uniforms.uFade.value = st.fade;
    if (opts.phone) glasses.fade(st.rise);
    const over = st.rise > 0 || st.fade > 0;
    if (over !== lifted && !intro) {
      lifted = over;
      if (over) placeOverPage();
      else placeInBox();
      resize();
    }
    if (!running) renderer.render(scene, camera);
  });

  // for checks in a browser: draw calls, point count, the sprite box, and the live state of the
  // glasses and the bust (scripts/check-glasses-path.mjs)
  Object.assign(window, {
    __portrait: {
      renderer,
      count,
      sprite,
      glasses: () => ({ visible: live && glasses.group.visible, opacity: opts.phone ? 1 - lift : 1, rect: screenRect() }),
      bust: () => (live ? 1 - uniforms.uFade.value : 0),
      // scripts/check-hero-stable.mjs: the dots' box on screen, how often the scene has refitted,
      // and the rest frame (no breathing, no turn) for pixel comparisons
      bustRect,
      fits: () => fits,
      hold: (on: boolean, turn = false) => {
        held = on;
        keepTurn = turn;
        if (!running) renderer.render(scene, camera);
      },
    },
  });
  if (still) Object.assign(window, { __portraitStill: () => canvas.toDataURL("image/png") });

  return () => {
    stop();
    onLift(null);
    io.disconnect();
    ro.disconnect();
    timer.dispose();
    window.removeEventListener("resize", onWindowResize);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pt:cover", onCover);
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
