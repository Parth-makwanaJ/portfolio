/**
 * The hero portrait as a point cloud, in plain three.js (loaded as its own chunk).
 *
 * Source: public/portrait/portrait-data.png, a 400 x 375 map built from the photograph by
 * scripts/portrait.py (R = tone, 0 light to 1 dark; G = the glasses' edges; B = the silhouette
 * edge; A = the subject). One point per map pixel, kept with a probability that follows the
 * tone; the tone also sets each dot's grey, opacity and size, so the hair, beard and t-shirt
 * read as dark masses, the skin as mid greys and the eyes stay visible. The silhouette edge is
 * always drawn in ink, so the outline is crisp at any density; the glasses' edges are a few
 * small light-grey dots. Depth comes from the subject's silhouette: each row of the map is
 * treated as the cross-section of a rounded body, so the head and shoulders bulge towards the
 * camera and the figure turns as a solid when the group rotates.
 *
 * Intro (desktop): the dots start scattered over the whole viewport and converge onto the
 * portrait. For that the canvas is fixed over the page and the camera's view offset maps the
 * portrait's box to its place on screen, so when the intro ends the canvas moves back into the
 * box and the picture does not move by a pixel. Phones skip the intro (the scene starts on the
 * first touch) and reduced motion never mounts the scene at all (see Portrait.tsx).
 *
 * Then: the whole figure turns towards the pointer anywhere on the page, dots under the pointer
 * move away and settle back, and everything breathes a little while idle. One draw call. The
 * loop runs only while the portrait is on screen.
 */

import * as THREE from "three";

const MAP = "/portrait/portrait-data.png";
const INK = "#141414";
const LIGHT = "#b0b0aa";
const CAMERA_Z = 2.4;
const FOV = 28;
const INTRO_MS = 1600;

const vertex = /* glsl */ `
  uniform float uAssemble;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uPointerOn;
  uniform float uScale;
  uniform vec2 uScatterC;
  uniform vec2 uScatterS;
  attribute vec3 aRand;
  attribute float aSize;
  attribute float aTone;
  varying float vTone;
  varying float vAlpha;

  float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }

  void main() {
    // Each dot leaves a little after the others: the figure forms over about 1.6 s.
    float delay = aRand.z * 0.3;
    float e = easeOut(clamp((uAssemble - delay) / 0.7, 0.0, 1.0));
    vec3 scatter = vec3(uScatterC + (aRand.xy - 0.5) * uScatterS, (aRand.z - 0.5) * 1.2);
    vec3 p = mix(scatter, position, e);

    // idle breathing
    p.z += sin(uTime * 0.9 + aRand.x * 6.2832) * 0.010 * e;
    p.x += sin(uTime * 0.5 + aRand.y * 6.2832) * 0.004 * e;

    // the pointer pushes nearby dots away and a little towards the camera
    vec2 d = p.xy - uPointer;
    float dist = length(d);
    float push = smoothstep(0.17, 0.0, dist) * uPointerOn * e;
    p.xy += (d / max(dist, 0.001)) * push * 0.085;
    p.z += push * 0.09;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale * (2.4 / -mv.z) * (0.55 + 0.45 * e);
    vTone = aTone;
    vAlpha = (0.55 + 0.45 * aTone) * (0.25 + 0.75 * e);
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
    float a = 1.0 - smoothstep(0.38, 0.5, d);
    if (a < 0.02) discard;
    gl_FragColor = vec4(mix(uLight, uInk, pow(vTone, 0.8)), a * vAlpha);
  }
`;

type Options = { phone: boolean; skipIntro: boolean; onLive: () => void };

function loadMap(): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return reject(new Error("2d"));
      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, c.width, c.height));
    };
    img.onerror = () => reject(new Error("portrait map"));
    img.src = MAP;
  });
}

/** Samples the map into point attributes. Height is 1 unit; width follows the map's ratio. */
function buildGeometry(map: ImageData, density: number) {
  const { width: W, height: H, data } = map;
  const ratio = W / H;
  // per-row silhouette for the depth
  const rowL = new Int16Array(H).fill(-1);
  const rowR = new Int16Array(H).fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data[(y * W + x) * 4 + 3] > 128) {
        if (rowL[y] < 0) rowL[y] = x;
        rowR[y] = x;
      }
    }
  }
  // a deterministic generator so every visit draws the same portrait
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const pos: number[] = [];
  const rand: number[] = [];
  const size: number[] = [];
  const tone: number[] = [];
  for (let y = 0; y < H; y++) {
    if (rowL[y] < 0) continue;
    const cx = (rowL[y] + rowR[y]) / 2;
    const rx = Math.max(1, (rowR[y] - rowL[y]) / 2);
    const depthR = Math.min(rx / H, 0.21);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (data[i + 3] <= 128) continue;
      const edge = data[i + 2] > 128; // silhouette: always drawn, in ink
      const frame = data[i + 1] > 128; // the glasses' edges: small, light, most of them
      const t = edge ? 1 : frame ? 0.3 : data[i] / 255;
      const keep = edge ? 1 : frame ? 0.7 : density * (0.15 + 0.85 * t);
      if (rnd() > keep) continue;
      const nx = (x + rnd() - 0.5 - W / 2) / H; // units: height = 1
      const ny = 0.5 - (y + rnd() - 0.5) / H;
      const dx = (x - cx) / rx;
      const bulge = Math.sqrt(Math.max(0, 1 - dx * dx));
      const nz = bulge * depthR * 1.3 + (rnd() - 0.5) * 0.02;
      pos.push(nx, ny, nz);
      rand.push(rnd(), rnd(), rnd());
      size.push(edge ? 2.4 : frame ? 1.6 : 1.6 + 2.0 * t);
      tone.push(t);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 3));
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute("aTone", new THREE.Float32BufferAttribute(tone, 1));
  return { geometry: g, ratio, count: size.length };
}

export async function mountPortrait(container: HTMLElement, opts: Options): Promise<() => void> {
  const map = await loadMap();
  const { geometry } = buildGeometry(map, opts.phone ? 0.25 : 0.405);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.phone ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 10);
  camera.position.set(0, 0, CAMERA_Z);
  // world units visible across the box's height at z = 0
  const unitsAcrossBox = 2 * CAMERA_Z * Math.tan((FOV / 2) * (Math.PI / 180));

  const uniforms = {
    uAssemble: { value: opts.skipIntro ? 1 : 0 },
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2(9, 9) },
    uPointerOn: { value: 0 },
    uScale: { value: 1 },
    uScatterC: { value: new THREE.Vector2(0, 0) },
    uScatterS: { value: new THREE.Vector2(2.6, 1.8) },
    uInk: { value: new THREE.Color(INK) },
    uLight: { value: new THREE.Color(LIGHT) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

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
    uniforms.uScale.value = (bw / 520) * renderer.getPixelRatio();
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

  // ---- pointer: the figure turns towards it anywhere on the page; dots move only under it
  const target = { x: 0, y: 0 };
  const fine = window.matchMedia("(pointer: fine)").matches;
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const ray = new THREE.Raycaster();
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  let pointerOn = 0;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = -((e.clientY / window.innerHeight) * 2 - 1);
    if (intro) return;
    const r = container.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    pointerOn = inside ? 1 : 0;
    if (inside) {
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        group.worldToLocal(hit);
        uniforms.uPointer.value.set(hit.x, hit.y);
      }
    }
  };
  const onLeave = () => {
    pointerOn = 0;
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
    if (fine) {
      group.rotation.y += (target.x * 0.32 * settled - group.rotation.y) * 0.06;
      group.rotation.x += (-target.y * 0.16 * settled - group.rotation.x) * 0.06;
    } else {
      group.rotation.y = Math.sin(t * 0.45) * 0.14;
      group.rotation.x = Math.sin(t * 0.3) * 0.04;
    }
    uniforms.uPointerOn.value += (pointerOn - uniforms.uPointerOn.value) * 0.12;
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
    renderer.dispose();
    canvas.remove();
  };
}
