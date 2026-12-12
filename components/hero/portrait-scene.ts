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

type Options = {
  phone: boolean;
  skipIntro: boolean;
  onLive: () => void;
  /** review views: the glasses alone, or the face with the glasses, both still and from the front */
  debug?: "glasses" | "face";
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

/** The outline moved along its normals by d (positive = outward). Points run anticlockwise. */
function offsetOutline(pts: [number, number][], d: number): [number, number][] {
  const n = pts.length;
  // orientation: shoelace area
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % n];
    area += x0 * y1 - x1 * y0;
  }
  const sign = area > 0 ? 1 : -1;
  return pts.map((p, i): [number, number] => {
    const [px, py] = pts[(i + n - 1) % n];
    const [nx, ny] = pts[(i + 1) % n];
    const tx = nx - px;
    const ty = ny - py;
    const len = Math.hypot(tx, ty) || 1;
    // outward normal of an anticlockwise polygon is (ty, -tx)
    return [p[0] + (sign * d * ty) / len, p[1] - (sign * d * tx) / len];
  });
}

/**
 * The trace rounds the outer-bottom corner more than the real rim: the bottom edge of the real
 * frame runs flat to a tight corner. Points along the bottom are put on that flat line and the
 * corner on a 9 mm arc; everything else is the trace.
 */
function flattenBottom(pts: [number, number][]): [number, number][] {
  const yB = Math.min(...pts.map((p) => p[1])); // the flat bottom
  const r = 9;
  const cx = -47.5; // the corner's centre
  const cy = yB + r;
  return pts.map(([x, y]): [number, number] => {
    if (x > -36 || y > -8) return [x, y];
    if (x >= cx) return [x, Math.min(y, yB)];
    if (y >= cy) return [x, y];
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    return [cx + (r * dx) / d, cy + (r * dy) / d];
  });
}

function shapeFrom(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/**
 * My glasses, from the traced outline of the real pair (glasses-outline.ts), in millimetres
 * times `mm` (units per mm): origin at the middle of the bridge at lens-centre height, facing +z.
 * Clear crystal acetate: rims 3.2 mm wide on the face, 4.4 mm deep, a keyhole bridge with no nose
 * pads, end pieces with a silver rivet, clear temples with a silver wire core. On white the
 * acetate reads as translucent cool grey with darker edge lines and sharp highlights.
 */
function buildGlasses(mm: number, phone: boolean, env: THREE.Texture) {
  const RIM = 3.2; // the rim's face width
  const FDEPTH = 4.4; // front to back
  const right = flattenBottom(GLASSES.right);
  const left: [number, number][] = right.map(([x, y]): [number, number] => [-x, y]).reverse();
  const extrude: THREE.ExtrudeGeometryOptions = { depth: FDEPTH, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.5, bevelSegments: 2, curveSegments: 4 };

  const parts: THREE.BufferGeometry[] = [];
  const lensShapes: THREE.Shape[] = [];
  for (const outline of [right, left]) {
    const rim = shapeFrom(offsetOutline(outline, RIM / 2));
    rim.holes.push(shapeFrom(offsetOutline(outline, -RIM / 2).reverse()));
    parts.push(new THREE.ExtrudeGeometry(rim, extrude));
    lensShapes.push(shapeFrom(offsetOutline(outline, -RIM / 2 + 0.3)));
  }
  // measurements off the right lens: its nose side, outer side and top
  const noseX = Math.max(...right.map((p) => p[0])); // negative, nearest the middle
  const outerX = Math.min(...right.map((p) => p[0]));
  const topNearNose = Math.max(...right.filter((p) => p[0] > noseX - 12).map((p) => p[1]));
  const topNearOuter = Math.max(...right.filter((p) => p[0] < outerX + 12).map((p) => p[1]));

  // keyhole bridge: a slim arch across the top of the gap whose underside is the round top of
  // the keyhole (no nose pads; the rims' nose sides are its lower lobes)
  const halfGap = -noseX + RIM / 2; // to the outer face of each rim
  const yTop = topNearNose + RIM / 2;
  const kr = halfGap - 0.4; // the keyhole's radius
  const yc = yTop - 4.2 - kr; // its centre: 4.2 mm of acetate above it
  const W = halfGap + 1.2; // reaches just into the rims
  const key = new THREE.Shape();
  key.moveTo(-W, yc);
  key.lineTo(-W, yTop);
  key.lineTo(W, yTop);
  key.lineTo(W, yc);
  key.lineTo(kr, yc);
  key.absarc(0, yc, kr, 0, Math.PI, false);
  key.lineTo(-W, yc);
  key.closePath();
  parts.push(new THREE.ExtrudeGeometry(key, extrude));

  // end pieces at the outer top corners, and the temples back from them
  const TEMPLE = 38; // the stretch before the head hides it
  const hingeY = topNearOuter - 4.5;
  const hingeX = -outerX + RIM / 2; // mirrored for each side
  for (const side of [-1, 1]) {
    const end = new THREE.BoxGeometry(5.5, 6.5, FDEPTH + 1.2).toNonIndexed();
    end.translate(side * (hingeX - 1.0), hingeY, FDEPTH / 2);
    parts.push(end);
    const temple = new THREE.BoxGeometry(1.6, 4.2, TEMPLE).toNonIndexed();
    temple.translate(0, 0, -TEMPLE / 2);
    temple.rotateY(side * 0.06);
    temple.translate(side * (hingeX + 1.4), hingeY, FDEPTH / 2);
    parts.push(temple);
  }
  const frameGeo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  frameGeo.scale(mm, mm, mm);

  // the silver: a rivet on each end piece and the wire core of each temple
  const metalParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const rivet = new THREE.CylinderGeometry(1.0, 1.0, 0.6, 12).toNonIndexed();
    rivet.rotateX(Math.PI / 2);
    rivet.translate(side * (hingeX - 1.6), hingeY + 0.4, FDEPTH + 0.9);
    metalParts.push(rivet);
    const wire = new THREE.CylinderGeometry(0.4, 0.4, TEMPLE - 2, 8).toNonIndexed();
    wire.rotateX(Math.PI / 2);
    wire.translate(0, 0, -TEMPLE / 2);
    wire.rotateY(side * 0.06);
    wire.translate(side * (hingeX + 1.4), hingeY, FDEPTH / 2);
    metalParts.push(wire);
  }
  const metalGeo = mergeGeometries(metalParts, false);
  metalParts.forEach((p) => p.dispose());
  metalGeo.scale(mm, mm, mm);

  // lenses: flat, just inside the rims; their alpha map is the blue gradient (strong at the
  // top, clear at the bottom), so the eyes are always visible
  const lensGeo = mergeGeometries(
    lensShapes.map((sh) => new THREE.ShapeGeometry(sh, 4)),
    false,
  );
  lensGeo.translate(0, 0, FDEPTH * 0.45);
  const lensBox = new THREE.Box3().setFromBufferAttribute(lensGeo.getAttribute("position") as THREE.BufferAttribute);
  // ShapeGeometry's uvs are the shape coordinates: map lens y onto 0..1 for the gradient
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

  const frameMat = phone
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
  const metalMat = new THREE.MeshStandardMaterial({ color: "#c9cbd1", roughness: 0.28, metalness: 0.95, envMap: env, envMapIntensity: 1.2 });
  // the darker edge lines of clear acetate: the mesh's own edges, drawn thin and dark
  const edgeGeo = new THREE.EdgesGeometry(frameGeo, 28);
  const edgeMat = new THREE.LineBasicMaterial({ color: "#2c3038", transparent: true, opacity: 0.8 });

  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.renderOrder = 4;
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.renderOrder = 5;
  const metal = new THREE.Mesh(metalGeo, metalMat);
  const lenses = new THREE.Mesh(lensGeo, lensMat);
  lenses.renderOrder = 3;
  const g = new THREE.Group();
  g.add(frame, edges, metal, lenses);
  metalMat.transparent = true;
  const base = [frameMat.opacity, 1, 1, edgeMat.opacity];
  const mats = [frameMat, lensMat, metalMat, edgeMat];
  return {
    group: g,
    /** fades the whole pair: 0 = as built, 1 = gone */
    fade: (k: number) => mats.forEach((m, i) => (m.opacity = base[i] * (1 - k))),
    dispose: () => {
      [frameGeo, metalGeo, lensGeo, edgeGeo].forEach((x) => x.dispose());
      [frameMat, lensMat, metalMat, edgeMat].forEach((x) => x.dispose());
      alphaMap.dispose();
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
  const glasses = buildGlasses(mm, opts.phone, env);
  const head = new THREE.Group();
  head.position.copy(bridge);
  head.rotation.set(pitch, yaw, roll, "YXZ");
  // the lens centres sit where they were traced on the photo (a little below the nose-bridge
  // landmark), and the frame sits in front of the skin
  glasses.group.position.set(0, -GLASSES.centreBelowBridgePd * pdUnits + (LIFT_MM * mm) / FIT, 9 * mm);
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

  // ---- the scroll lift: the glasses fade out (the page's picture of them takes over) and the
  // bust turns back to the front as it starts
  let lift = 0;
  onLift((k) => {
    lift = k;
    glasses.fade(k);
  });

  // ---- loop
  const timer = new THREE.Timer();
  timer.connect(document);
  let running = false;
  let live = false;
  let visible = true;
  const start = performance.now();
  const free = { x: 0, y: 0 }; // the turn towards the pointer (or the idle sway)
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
    glasses.group.visible = gs > 0.01 && lift < 1;
    glasses.group.scale.setScalar(Math.max(gs, 0.001));
    if (fine) {
      free.y += (target.x * YAW * settled - free.y) * 0.05;
      free.x += (-target.y * PITCH * settled - free.x) * 0.05;
    } else if (opts.debug) {
      free.y = ((opts.turn ?? 0) * Math.PI) / 180;
    } else {
      free.y = Math.sin(t * 0.4) * YAW * 0.6;
      free.x = Math.sin(t * 0.27) * PITCH * 0.5;
    }
    // the turn is scaled down by the lift, so the glasses face the front as they hand over
    group.rotation.y = free.y * (1 - lift);
    group.rotation.x = free.x * (1 - lift);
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
    onLift(null);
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
