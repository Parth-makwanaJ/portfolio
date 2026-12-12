// Renders the play board's sweeper once, offline: a small robot vacuum in the site's chrome and
// blue (a brushed disc with a blue bumper ring and a blue button), as a transparent PNG, then a
// WebP. No runtime 3D. Run: node scripts/render-sweeper.mjs  (needs Chrome and Pillow).
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const outDir = path.join(root, "public", "images", "play");
fs.mkdirSync(outDir, { recursive: true });
const W = 416;
const H = 260;

const page_html = /* html */ `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:transparent}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<canvas id="c" width="${W}" height="${H}"></canvas>
<script type="module">
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(${W}, ${H}, false);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(28, ${W} / ${H}, 0.1, 100);
camera.position.set(0.2, 2.6, 5.2);
camera.lookAt(0, -0.1, 0);
const key = new THREE.DirectionalLight(0xffffff, 2.0);
key.position.set(2, 4, 3);
scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd0d0d8, 0.5));
const silver = new THREE.MeshStandardMaterial({ color: 0xcfd2d8, metalness: 0.85, roughness: 0.32 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.5 });
const blue = new THREE.MeshStandardMaterial({ color: 0x1f3dff, metalness: 0.55, roughness: 0.3 });
const g = new THREE.Group();
const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.55, 0.42, 96), silver);
g.add(body);
const bumper = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.09, 24, 128), blue);
bumper.rotation.x = Math.PI / 2;
bumper.position.y = -0.1;
g.add(bumper);
const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.06, 96), dark);
top.position.y = 0.24;
g.add(top);
const button = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 48), blue);
button.position.set(0, 0.3, 0.35);
g.add(button);
const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), silver);
dome.position.set(0, 0.26, -0.45);
g.add(dome);
const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 6), dark);
brush.position.set(-1.1, -0.26, 0.9);
brush.rotation.y = 0.3;
g.add(brush);
const wheels = [-1.0, 1.0].map((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 32), dark); m.rotation.z = Math.PI / 2; m.position.set(x, -0.3, -0.2); return m; });
g.add(...wheels);
g.rotation.y = -0.5;
scene.add(g);
renderer.render(scene, camera);
window.shot = canvas.toDataURL("image/png");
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
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => window.ready);
const data = await page.evaluate(() => window.shot);
const png = path.join(outDir, "sweeper.png");
fs.writeFileSync(png, Buffer.from(data.split(",")[1], "base64"));
await browser.close();
server.close();
execFileSync("python", ["-I", "-c", `from PIL import Image\nim=Image.open(r"${png}").convert("RGBA")\nb=im.getbbox()\nim=im.crop((b[0]-4,b[1]-4,b[2]+4,b[3]+4))\nim.save(r"${path.join(outDir, "sweeper.webp")}", quality=90, method=6)\nprint(im.size)`], { stdio: "inherit" });
fs.unlinkSync(png);
console.log("wrote public/images/play/sweeper.webp");
