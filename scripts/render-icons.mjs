// Renders the process stepper's five icons (ear, brain, code brackets, check mark, bar chart) once,
// offline: simple three.js models in a matte silver look, plus a blue-accented version for the
// active step, as transparent 192px PNGs (shown at 96px). The page does not ship any runtime 3D
// for them. Run: node scripts/render-icons.mjs  (needs Chrome; writes public/process/*.png, then
// scripts/webp.py converts them to WebP).
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "public", "process");
fs.mkdirSync(outDir, { recursive: true });

const page_html = /* html */ `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:transparent}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<canvas id="c" width="192" height="192"></canvas>
<script type="module">
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(192, 192, false);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0.9, 1.1, 4.2);
camera.lookAt(0, 0, 0);
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(2, 3, 3);
scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd0d0d8, 0.5));

const silver = () => new THREE.MeshStandardMaterial({ color: 0xc9cbd1, metalness: 0.85, roughness: 0.34 });
const blue = () => new THREE.MeshStandardMaterial({ color: 0x2f4bff, metalness: 0.6, roughness: 0.3 });

const tube = (points, r = 0.13, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, "centripetal", 0.6), 64, r, 16, closed));
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const icons = {
  // the outer curve of an ear plus the inner fold
  ear(mat) {
    const g = new THREE.Group();
    const outer = tube([V(-0.55, -0.9), V(-0.75, -0.3), V(-0.6, 0.55), V(-0.1, 0.95), V(0.5, 0.75), V(0.7, 0.1), V(0.45, -0.4), V(0.1, -0.7), V(-0.1, -1.0), V(-0.4, -1.05)], 0.16);
    const inner = tube([V(-0.3, 0.45), V(0.1, 0.55), V(0.3, 0.2), V(0.1, -0.1), V(-0.15, -0.05)], 0.11);
    outer.material = mat(); inner.material = mat();
    g.add(outer, inner);
    return g;
  },
  // two lobes with a few folds on top
  brain(mat) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 24), mat());
      lobe.scale.set(0.8, 1, 1.05);
      lobe.position.set(s * 0.46, 0, 0);
      g.add(lobe);
      for (const [y, z, r] of [[0.35, 0.15, 0.22], [-0.05, 0.45, 0.2], [0.1, -0.4, 0.2], [-0.4, 0.1, 0.22]]) {
        const fold = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat());
        fold.position.set(s * (0.5 + r * 0.9), y, z);
        g.add(fold);
      }
    }
    return g;
  },
  // angle brackets with a slash
  code(mat) {
    const g = new THREE.Group();
    g.add(tube([V(-0.45, 0.7), V(-1.0, 0), V(-0.45, -0.7)], 0.14), tube([V(0.45, 0.7), V(1.0, 0), V(0.45, -0.7)], 0.14), tube([V(0.22, 0.85), V(-0.22, -0.85)], 0.11));
    g.children.forEach((m) => (m.material = mat()));
    return g;
  },
  // a check mark
  check(mat) {
    const g = new THREE.Group();
    const m = tube([V(-0.95, 0.05), V(-0.3, -0.65), V(0.95, 0.75)], 0.17);
    m.material = mat();
    g.add(m);
    return g;
  },
  // three bars, rising
  chart(mat) {
    const g = new THREE.Group();
    [[-0.62, 0.55], [0, 0.95], [0.62, 1.45]].forEach(([x, h]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), mat());
      b.position.set(x, h / 2 - 0.72, 0);
      g.add(b);
    });
    return g;
  },
};

window.renderIcon = (name, accent) => {
  scene.children.filter((c) => c.isGroup).forEach((c) => scene.remove(c));
  const g = icons[name](accent ? blue : silver);
  g.rotation.set(0.1, -0.35, 0.05);
  scene.add(g);
  renderer.render(scene, camera);
  return canvas.toDataURL("image/png");
};
window.ready = true;
</script>`;

const server = http.createServer((req, res) => {
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page_html);
  const file = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(root) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": "text/javascript" }).end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 200, height: 200 } });
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => window.ready);
for (const name of ["ear", "brain", "code", "check", "chart"]) {
  for (const accent of [false, true]) {
    const data = await page.evaluate(([n, a]) => window.renderIcon(n, a), [name, accent]);
    const file = path.join(outDir, `${name}${accent ? "-active" : ""}.png`);
    fs.writeFileSync(file, Buffer.from(data.split(",")[1], "base64"));
    console.log("wrote", path.relative(root, file));
  }
}
await browser.close();
server.close();
