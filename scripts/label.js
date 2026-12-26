// Draws one matchbox label in the browser: a 3D object on a sun-ray label, printed in dots.
// Run through scripts/prints.mjs. Objects only: no people and nothing tied to one faith.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const subject = location.hash.slice(1);
const W = 1200, H = 860;
let seed = 11; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
await document.fonts.load("80px Allura");

/* ---- textures ---- */
const tex = (w, h, draw, srgb = true) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const wood = tex(1024, 1024, (c, w, h) => {
  c.fillStyle = "#7a4120"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) { const y = rnd(0, h), a = rnd(2, 16), f = rnd(0.002, 0.006), p = rnd(0, 6); c.strokeStyle = rnd() > 0.45 ? `rgba(40,16,6,${rnd(0.05, 0.38)})` : `rgba(206,128,66,${rnd(0.04, 0.26)})`; c.lineWidth = rnd(0.5, 3.4); c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * f + p) * a + Math.sin(x * f * 3.1 + p) * a * 0.2); c.stroke(); }
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(30,12,4,${rnd(0.1, 0.4)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(5, 24), 1); }
});
const cloth = (bump) => tex(512, 512, (c, w, h) => { for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const o = ((x + y) / 8) % 2, l = rnd(-10, 10); c.fillStyle = bump ? (o ? "#ddd" : "#555") : o ? `rgb(${206 + l},${170 + l},${112 + l})` : `rgb(${150 + l},${108 + l},${62 + l})`; c.fillRect(x, y, 8, 8); if (bump) { c.fillStyle = "#111"; c.fillRect(x, y, 8, 1); c.fillRect(x, y, 1, 8); } } }, !bump);

const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, W / H, 0.1, 100);
const studio = new T.Scene(); studio.background = new T.Color("#2a1d16");
for (const [col, pow, x, y, z, w, h] of [["#fff0da", 9, -6, 5, 5, 4, 6], ["#ffdcb0", 4, 7, 4, 3, 3, 7], ["#ffb878", 5, 1, 5, -7, 9, 2], ["#ffffff", 3, 0, 9, 0, 6, 6]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(pow), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); }
scene.environment = new T.PMREMGenerator(renderer).fromScene(studio, 0.03).texture; scene.environmentIntensity = 0.75;
const key = new T.SpotLight("#fff0d8", 3.4, 0, 0.5, 1, 0); key.position.set(-5, 9, 8); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 9; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0003; scene.add(key, key.target);
const rim = new T.DirectionalLight("#ffb46a", 1.6); rim.position.set(6, 5, -6); scene.add(rim);
const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const std = (o) => new T.MeshPhysicalMaterial(o);
const brass = std({ color: "#d9a950", metalness: 1, roughness: 0.24 }), chrome = std({ color: "#dcd8d0", metalness: 1, roughness: 0.16 });
const floor = add(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.5 })); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

const group = (x = 0, y = 0, z = 0, p = scene) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
const box = (w, h, d, r, m, x, y, z, p) => add(new RoundedBoxGeometry(w, h, d, 6, r), m, x, y, z, p);
const ball = (r, m, x, y, z, p) => add(new T.SphereGeometry(r, 48, 32), m, x, y, z, p);
const ring = (r, t, m, x, y, z, p) => { const o = add(new T.TorusGeometry(r, t, 16, 96), m, x, y, z, p); o.rotation.x = Math.PI / 2; return o; };
const tube = (pts, r, m, p) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))), pts.length * 20, r, 20), m, 0, 0, 0, p);
const lathe = (pts, m, p) => { m.side = T.DoubleSide; return add(new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), 128), m, 0, 0, 0, p); };
const grain = tex(512, 512, (c, w, h) => { c.fillStyle = "#888"; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = rnd(70, 190) | 0; c.fillStyle = `rgba(${v},${v},${v},.5)`; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(1, 4), 0, 7); c.fill(); } }, false);
const leaf = (x, y, z, len, p, rz) => { const q = new T.PlaneGeometry(len, len * 0.34, 40, 12), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / len + 0.5, v = a.getY(i) / (len * 0.17); a.setXYZ(i, u * len, v * len * 0.17 * Math.sin(Math.PI * u ** 0.8), Math.abs(v) * len * 0.05 - u * u * len * 0.18); } q.computeVertexNormals(); const o = add(q, std({ color: "#3f7a34", roughness: 0.4, clearcoat: 0.3, side: T.DoubleSide }), x, y, z, p); o.rotation.set(-0.5, 0, rz); return o; };

const build = {
  radio() {
    const g = new T.Group(); g.rotation.y = -0.36; scene.add(g);
    const w2 = wood.clone(); w2.repeat.set(0.45, 0.3);
    const walnut = std({ map: w2, roughness: 0.36, clearcoat: 0.75, clearcoatRoughness: 0.16 });
    add(new RoundedBoxGeometry(4.1, 2.6, 1.5, 10, 0.26), walnut, 0, 1.46, 0, g);
    const dark = std({ color: "#20130c", roughness: 0.6 });
    for (const x of [-1.6, 1.6]) for (const z of [-0.45, 0.45]) add(new T.CylinderGeometry(0.13, 0.1, 0.18, 24), dark, x, 0.09, z, g);
    const frame = (x, y, w, h) => { add(new RoundedBoxGeometry(w + 0.1, h + 0.1, 0.1, 6, 0.045), brass, x, y, 0.735, g); };
    frame(-0.72, 1.5, 2.2, 1.98);
    const cl = cloth(false), cb = cloth(true); cl.repeat.set(1.3, 1.2); cb.repeat.set(1.3, 1.2);
    add(new RoundedBoxGeometry(2.2, 1.98, 0.1, 6, 0.04), std({ map: cl, bumpMap: cb, bumpScale: 2.4, roughness: 0.95 }), -0.72, 1.5, 0.75, g);
    for (let i = 0; i < 5; i++) add(new T.CapsuleGeometry(0.026, 2.1, 6, 12), brass, -0.72, 0.84 + i * 0.33, 0.83, g).rotation.z = Math.PI / 2;
    frame(1.19, 2.08, 1.3, 0.8);
    const dial = tex(1040, 640, (c, w, h) => { const q = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 640); q.addColorStop(0, "#fff3c4"); q.addColorStop(1, "#e6a84a"); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = "#3b1d10"; c.textAlign = "center"; c.font = "600 58px Georgia"; [["FM", 170, [88, 92, 96, 100, 104, 108]], ["MW", 370, [53, 70, 90, 110, 130, 160]]].forEach(([n, y, v]) => { c.lineWidth = 4; c.beginPath(); c.moveTo(70, y + 40); c.lineTo(w - 70, y + 40); c.stroke(); for (let i = 0; i <= 40; i++) { c.fillRect(100 + i * 21, y + (i % 8 ? 22 : 6), 4, i % 8 ? 18 : 34); } v.forEach((t, i) => c.fillText(t, 102 + i * 168, y - 14)); }); c.font = "italic 60px Georgia"; c.fillText("All Band", w / 2, 560); });
    add(new T.PlaneGeometry(1.26, 0.76), new T.MeshStandardMaterial({ map: dial, emissiveMap: dial, emissive: "#ffffff", emissiveIntensity: 0.42, roughness: 0.5 }), 1.19, 2.08, 0.792, g);
    add(new T.BoxGeometry(0.018, 0.68, 0.012), std({ color: "#c4201a", roughness: 0.3 }), 1.36, 2.08, 0.81, g);
    add(new RoundedBoxGeometry(1.28, 0.78, 0.03, 4, 0.014), std({ color: "#fff", transparent: true, opacity: 0.16, roughness: 0.04, clearcoat: 1 }), 1.19, 2.08, 0.835, g);
    for (const x of [0.86, 1.54]) { const k = new T.Group(); k.position.set(x, 1.12, 0.77); k.rotation.x = Math.PI / 2; g.add(k); add(new T.CylinderGeometry(0.31, 0.33, 0.06, 64), brass, 0, 0.02, 0, k); const s = new T.Shape(); for (let i = 0; i <= 144; i++) { const a = (i / 144) * 6.2832, r = 0.255 + (i % 4 < 2 ? 0.011 : 0); s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const e = add(new T.ExtrudeGeometry(s, { depth: 0.22, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 4 }), std({ color: "#2a1710", roughness: 0.28, clearcoat: 0.8 }), 0, 0.27, 0, k); e.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.17, 0.17, 0.02, 48), brass, 0, 0.3, 0, k); add(new T.BoxGeometry(0.022, 0.015, 0.14), std({ color: "#f5e8c8" }), 0, 0.3, x > 1 ? -0.19 : 0.19, k); }
    for (let i = 0; i < 4; i++) add(new RoundedBoxGeometry(0.22, 0.13, 0.12, 5, 0.03), std({ color: "#efe0be", roughness: 0.3, clearcoat: 0.7 }), 0.78 + i * 0.275, 0.62, 0.79, g);
    const an = new T.Group(); an.position.set(1.6, 2.72, -0.4); an.rotation.z = -0.5; g.add(an); [[0.036, 0.7], [0.026, 0.65], [0.017, 0.6]].reduce((y, [r, l]) => { add(new T.CylinderGeometry(r, r, l, 20), chrome, 0, y + l / 2, 0, an); return y + l; }, 0); add(new T.SphereGeometry(0.05, 24, 24), chrome, 0, 1.97, 0, an); an.children.forEach((m) => { m.castShadow = false; });
    cam.position.set(0, 3.2, 14); cam.lookAt(0.05, 1.72, 0);
  },
  salary() {
    const paper = tex(1200, 760, (c, w, h) => { c.fillStyle = "#cf9f63"; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = rnd() > 0.5 ? `rgba(90,54,20,${rnd(0.03, 0.2)})` : `rgba(255,226,170,${rnd(0.03, 0.2)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 9), 1.4); } c.fillStyle = "#38241c"; c.font = "170px Allura"; c.textAlign = "center"; c.save(); c.translate(w / 2, 420); c.rotate(-0.04); c.fillText("First salary", 0, 0); c.restore(); c.strokeStyle = "rgba(56,36,28,.5)"; c.lineWidth = 3; c.beginPath(); c.moveTo(270, 480); c.lineTo(930, 462); c.stroke(); });
    const plain = tex(600, 600, (c, w, h) => { c.fillStyle = "#b98a50"; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(80,46,16,${rnd(0.03, 0.18)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 8), 1.4); } });
    const note = (a, b) => tex(1200, 560, (c, w, h) => { c.fillStyle = b; c.fillRect(0, 0, w, h); c.strokeStyle = a; c.globalAlpha = 0.5; c.lineWidth = 1.6; for (let k = 0; k < 26; k++) { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, h / 2 + Math.sin(x * 0.021 + k * 0.24) * (30 + k * 8.5)); c.stroke(); } for (let k = 0; k < 40; k++) { c.beginPath(); c.ellipse(w / 2, h / 2, 150, 60, (k / 40) * Math.PI, 0, 7); c.stroke(); } c.globalAlpha = 1; c.lineWidth = 14; c.strokeRect(26, 26, w - 52, h - 52); c.lineWidth = 3; c.strokeRect(46, 46, w - 92, h - 92); c.fillStyle = a; c.font = "700 104px Georgia"; c.textAlign = "left"; c.fillText("100", 78, 152); c.textAlign = "right"; c.fillText("100", w - 78, h - 74); });
    const g = new T.Group(); g.rotation.set(-0.16, 0.3, 0.05); g.position.set(-0.35, 0.02, 0); scene.add(g);
    const sheet = (w, h, m, bulge, x, y, z, rz = 0, p = g) => { const q = new T.PlaneGeometry(w, h, 60, 40), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / w * 2, v = a.getY(i) / h * 2; a.setZ(i, bulge * (1 - u * u) * (0.55 + 0.45 * v) + Math.sin(u * 5 + rz * 20) * bulge * 0.08); } q.computeVertexNormals(); const o = add(q, m, x, y, z, p); o.rotation.z = rz; return o; };
    const kraft = (map) => std({ map, roughness: 0.92, side: T.DoubleSide });
    sheet(3.8, 2.4, kraft(plain), -0.05, 0, 1.2, -0.42);
    [["#2f6a58", "#cfe0cc", 0.16, -0.62, 2.35], ["#8b3f34", "#efd3bd", 0.05, -0.2, 2.42], ["#3f4f8a", "#d3d8ea", -0.06, 0.2, 2.36], ["#84621d", "#efe0b2", -0.17, 0.55, 2.2]].forEach(([a, b, r, x, y], i) => sheet(2.9, 1.36, std({ map: note(a, b), roughness: 0.8, side: T.DoubleSide }), 0.09, x, y, -0.34 + i * 0.1, r));
    sheet(3.8, 2.36, kraft(paper), 0.2, 0, 1.18, 0.13);
    const gold = std({ color: "#e9b04a", metalness: 0.55, roughness: 0.36, clearcoat: 0.4 });
    const coin = (x, y, z, rx = 0, rz = 0) => { const k = new T.Group(); k.position.set(x, y, z); k.rotation.set(rx, rnd(0, 6), rz); scene.add(k); const s = new T.Shape(); for (let i = 0; i <= 240; i++) { const a = (i / 240) * 6.2832, r = 0.4 + (i % 4 < 2 ? 0.007 : 0); s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const e = add(new T.ExtrudeGeometry(s, { depth: 0.062, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2 }), gold, 0, 0.04, 0, k); e.rotation.x = Math.PI / 2; const t = add(new T.TorusGeometry(0.345, 0.016, 12, 80), gold, 0, 0.048, 0, k); t.rotation.x = Math.PI / 2; for (let i = 0; i < 8; i++) { const l = add(new T.SphereGeometry(0.075, 16, 12), gold, Math.cos(i * 0.7854) * 0.16, 0.046, Math.sin(i * 0.7854) * 0.16, k); l.scale.set(1, 0.16, 0.42); l.rotation.y = -i * 0.7854; } };
    for (let i = 0; i < 6; i++) coin(2.1 + rnd(-0.04, 0.04), 0.04 + i * 0.082, 0.75 + rnd(-0.04, 0.04)); for (let i = 0; i < 3; i++) coin(1.35 + rnd(-0.03, 0.03), 0.04 + i * 0.082, 1.35); coin(0.3, 0.04, 1.65); coin(2.45, 0.3, 1.36, 1.15, 0.1);
    cam.position.set(0, 4.1, 14); cam.lookAt(0.25, 1.5, 0);
  },
  wedding() {
    const cup = (x, z, ry, glaze, band) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      const skin = tex(2048, 512, (c, w, h) => { c.fillStyle = glaze; c.fillRect(0, 0, w, h); c.fillStyle = "#f6ecd6"; c.fillRect(0, h * 0.42, w, h * 0.27); c.strokeStyle = "#c99a3e"; c.lineWidth = 7; for (const y of [0.42, 0.69]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(w, h * y); c.stroke(); } for (let i = 0; i < 16; i++) { c.save(); c.translate(64 + i * 128, h * 0.555); for (let j = 0; j < 8; j++) { c.rotate(Math.PI / 4); c.fillStyle = j % 2 ? band : glaze; c.beginPath(); c.ellipse(0, -28, 10, 24, 0, 0, 7); c.fill(); } c.fillStyle = "#c99a3e"; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.restore(); } });
      const china = std({ map: skin, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }), white = std({ color: "#f7efdf", roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, side: T.DoubleSide });
      const lathe = (pts, m) => add(new T.LatheGeometry(new T.SplineCurve(pts.map(([a, b]) => new T.Vector2(a, b))).getPoints(70), 128), m, 0, 0, 0, g);
      lathe([[0.42, 0.2], [0.5, 0.24], [0.78, 0.5], [0.95, 0.9], [1.04, 1.34]], china); lathe([[1.0, 1.34], [0.91, 0.9], [0.74, 0.52], [0.4, 0.28], [0.001, 0.26]], white); lathe([[0.4, 0.09], [0.43, 0.14], [0.42, 0.2]], white);
      add(new T.TorusGeometry(1.02, 0.026, 16, 128), brass, 0, 1.345, 0, g).rotation.x = Math.PI / 2;
      add(new T.CircleGeometry(0.965, 96), std({ color: "#8a4215", roughness: 0.06, clearcoat: 1 }), 0, 1.16, 0, g).rotation.x = -Math.PI / 2;
      const sc = std({ color: glaze, roughness: 0.18, clearcoat: 1, side: T.DoubleSide }); lathe([[0.001, 0.08], [0.55, 0.08], [0.72, 0.07], [1.2, 0.13], [1.58, 0.25]], sc); lathe([[0.55, 0.0], [0.72, 0.03], [1.2, 0.09], [1.58, 0.24]], white); add(new T.TorusGeometry(1.58, 0.022, 12, 128), brass, 0, 0.25, 0, g).rotation.x = Math.PI / 2;
      const hc = new T.CatmullRomCurve3([[0.96, 1.14], [1.22, 1.26], [1.5, 1.08], [1.46, 0.76], [1.16, 0.56], [0.8, 0.54]].map(([a, b]) => new T.Vector3(a, b, 0))); const hg = new T.TubeGeometry(hc, 90, 0.075, 20); add(hg, std({ color: glaze, roughness: 0.16, clearcoat: 1 }), 0, 0, 0, g);
    };
    cup(-1.68, 0, Math.PI + 0.35, "#1f6a70", "#d9793a"); cup(1.68, 0, -0.35, "#b5452f", "#2f6f73");
    const spoon = new T.Group(); spoon.position.set(0.05, 0.05, 2.05); spoon.rotation.y = 0.35; scene.add(spoon); const bowl = add(new T.SphereGeometry(0.2, 32, 20), chrome, -0.7, 0.03, 0, spoon); bowl.scale.set(1.45, 0.24, 1); const st = add(new T.CapsuleGeometry(0.032, 1.25, 8, 16), chrome, 0.15, 0.04, 0, spoon); st.rotation.z = Math.PI / 2; add(new T.SphereGeometry(0.075, 20, 16), chrome, 0.82, 0.04, 0, spoon).scale.set(1.6, 0.5, 1);
    cam.position.set(0, 5.6, 15.5); cam.lookAt(0, 1.0, 0.2);
  },
  mango() {
    const bark = std({ map: wood, roughness: 0.6, clearcoat: 0.25 });
    const g = group(-1.0, 0, -0.2); g.rotation.set(-0.1, 0.3, 0.16);
    tube([[0, 0.05, 0], [0.03, 0.9, 0], [0, 1.75, 0]], 0.2, bark, g); tube([[0, 1.55, 0], [-0.32, 2.05, 0], [-0.82, 2.55, 0], [-0.9, 3.35, 0]], 0.16, bark, g); tube([[0, 1.55, 0], [0.32, 2.05, 0], [0.82, 2.55, 0], [0.9, 3.35, 0]], 0.16, bark, g);
    ball(0.2, bark, 0, 0.06, 0, g); for (const x of [-0.9, 0.9]) ball(0.165, bark, x, 3.35, 0, g);
    const rubber = std({ color: "#b5402c", roughness: 0.55 }), twine = std({ color: "#e8d3a0", roughness: 1 });
    for (const x of [-0.9, 0.9]) { for (let i = 0; i < 4; i++) ring(0.175, 0.026, twine, x, 3.08 + i * 0.05, 0, g); tube([[x, 3.15, 0.14], [x * 0.62, 2.45, 0.6], [x * 0.2, 1.9, 0.85]], 0.05, rubber, g); }
    ball(0.3, std({ color: "#5a3018", roughness: 0.7 }), 0, 1.86, 0.88, g).scale.set(1, 0.62, 0.35);
    const fruit = (x, z, k, rz, low, mid, top) => {
      const q = new T.SphereGeometry(0.85, 96, 72), a = q.attributes.position, col = [], A = new T.Color(low), B = new T.Color(mid), C = new T.Color(top);
      for (let i = 0; i < a.count; i++) { const y = a.getY(i) / 0.85, s = 1 + 0.12 * y; a.setXYZ(i, a.getX(i) * s + 0.2 * y * y, a.getY(i) * 1.28, a.getZ(i) * s * 0.86); const t = (y + 1) / 2 + 0.14 * Math.sin(a.getX(i) * 3 + a.getZ(i) * 2), h = t < 0.5 ? A.clone().lerp(B, Math.max(0, t) * 2) : B.clone().lerp(C, Math.min(1, t * 2 - 1)); col.push(h.r, h.g, h.b); }
      q.setAttribute("color", new T.Float32BufferAttribute(col, 3)); q.computeVertexNormals();
      const f = group(x, 0.8 * k, z); f.rotation.z = rz; f.scale.setScalar(k); add(q, std({ vertexColors: true, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.3 }), 0, 0, 0, f);
      tube([[0.2, 1.04, 0], [0.22, 1.2, 0], [0.32, 1.36, 0]], 0.04, bark, f); leaf(0.3, 1.26, 0, 1.25, f, -0.6); leaf(0.3, 1.26, 0.05, 1.05, f, 0.75);
    };
    fruit(1.0, 0, 1.08, -0.35, "#e2952c", "#e9b23a", "#c4452c"); fruit(2.45, 0.35, 0.86, -1.05, "#8fae3c", "#6d9a35", "#4f8330"); fruit(0.35, 1.25, 0.78, 1.15, "#a9b840", "#7fa53a", "#558a34");
    ball(0.13, std({ color: "#8d8378", roughness: 0.85 }), -0.6, 0.12, 1.55); ball(0.1, std({ color: "#a59a8a", roughness: 0.85 }), -0.95, 0.09, 1.75);
    cam.position.set(0, 3.6, 14); cam.lookAt(0.35, 1.6, 0);
  },
  scooter() {
    const bag = (w, h, d, y, color, trim, p) => {
      const g = group(0, y, 0, p), skin = std({ color, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4, bumpMap: grain, bumpScale: 1.4 }), edge = std({ color: trim, roughness: 0.55, bumpMap: grain, bumpScale: 1.2 });
      box(w, h, d, 0.16, skin, 0, h / 2, 0, g); box(w + 0.03, 0.06, d + 0.03, 0.025, brass, 0, h * 0.62, 0, g);
      for (const x of [-1, 1]) for (const v of [0, 1]) box(0.46, 0.46, d + 0.06, 0.15, edge, x * (w / 2 - 0.2), v ? h - 0.2 : 0.2, 0, g);
      for (const x of [-w * 0.27, w * 0.27]) { box(0.26, h + 0.07, d + 0.09, 0.05, edge, x, h / 2, 0, g); box(0.36, 0.3, 0.05, 0.02, brass, x, h * 0.42, d / 2 + 0.06, g); box(0.2, 0.14, 0.06, 0.02, edge, x, h * 0.42, d / 2 + 0.07, g); }
      for (const x of [-0.42, 0.42]) { box(0.26, 0.34, 0.07, 0.03, brass, x, h * 0.62, d / 2 + 0.03, g); ball(0.045, chrome, x, h * 0.57, d / 2 + 0.08, g); }
      tube([[-0.42, h, 0], [-0.4, h + 0.24, 0], [0, h + 0.31, 0], [0.4, h + 0.24, 0], [0.42, h, 0]], 0.065, edge, g);
      return g;
    };
    const all = group(-0.2, 0, 0); all.rotation.y = -0.3;
    bag(4.1, 2.05, 1.35, 0, "#8a4526", "#4a2214", all); const small = bag(2.9, 1.2, 1.05, 2.1, "#c08a34", "#6a3a1c", all); small.rotation.y = 0.12; small.position.x = -0.2;
    const sticker = (draw, x, y, w, h, rz) => { const m = add(new T.PlaneGeometry(w, h), std({ map: tex(400, Math.round(400 * h / w), draw), roughness: 0.75, transparent: true }), x, y, 0.692, all); m.rotation.z = rz; m.castShadow = false; };
    sticker((c, w, h) => { c.fillStyle = "#efe0b8"; c.beginPath(); c.arc(w / 2, h / 2, 196, 0, 7); c.fill(); c.fillStyle = "#2b6b78"; c.beginPath(); c.arc(w / 2, h / 2, 172, 0, 7); c.fill(); c.fillStyle = "#f0c86a"; c.beginPath(); c.moveTo(60, 270); c.lineTo(160, 130); c.lineTo(215, 200); c.lineTo(260, 150); c.lineTo(340, 270); c.fill(); }, 0.02, 0.62, 0.78, 0.78, -0.15);
    sticker((c, w, h) => { c.fillStyle = "#efe0b8"; c.fillRect(0, 0, w, h); c.fillStyle = "#b03a2c"; c.fillRect(14, 14, w - 28, h - 28); c.fillStyle = "#efe0b8"; c.font = "700 74px Georgia"; c.textAlign = "center"; c.fillText("BON", w / 2, 116); c.fillText("VOYAGE", w / 2, 210); }, 1.62, 1.42, 0.72, 0.46, 0.14);
    const ticket = (x, z, ry, color) => { const t = tex(900, 420, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = "#4a2818"; c.lineWidth = 8; c.strokeRect(24, 24, w - 48, h - 48); c.font = "700 120px Georgia"; c.fillText("TICKET", 70, 180); c.font = "50px Georgia"; c.fillText("No. 04217", 74, 270); c.fillText("One journey", 74, 345); for (let i = 0; i < 9; i++) c.fillRect(w - 170, 50 + i * 38, 4, 20); c.fillRect(w - 120, 90, 50, 240); }); const m = box(1.35, 0.63, 0.025, 0.01, std({ map: t, roughness: 0.85 }), x, 0.36, z); m.material = std({ color: "#e8d5a6", roughness: 0.9 }); const f = add(new T.PlaneGeometry(1.35, 0.63), std({ map: t, roughness: 0.85 }), 0, 0, 0.014, m); f.castShadow = false; m.rotation.set(-0.5, ry, 0); };
    ticket(1.35, 1.45, -0.25, "#eed9a2"); ticket(0.45, 1.75, 0.2, "#e9b9a0");
    cam.position.set(0, 3.7, 14.4); cam.lookAt(0, 1.72, 0);
  },
  hostel() {
    const g = group(-0.5, 0, 0); g.rotation.y = 0.34;
    const pages = tex(512, 256, (c, w, h) => { c.fillStyle = "#ecdcb4"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { c.fillStyle = `rgba(110,74,36,${rnd(0.1, 0.5)})`; c.fillRect(0, y, w, 1.2); } });
    let y = 0; [["#7d2b2a", 0.52, 3.5, 2.3, 0.05], ["#1f5a5e", 0.4, 3.2, 2.15, -0.12], ["#c98a2e", 0.58, 3.3, 2.2, 0.1], ["#3b3f72", 0.36, 2.8, 1.95, -0.06]].forEach(([color, h, w, d, ry]) => {
      const b = group(0, y, 0, g); b.rotation.y = ry; const cover = std({ color, roughness: 0.62, bumpMap: grain, bumpScale: 0.8, clearcoat: 0.15 });
      box(w, 0.06, d, 0.025, cover, 0, 0.03, 0, b); box(w, 0.06, d, 0.025, cover, 0, h - 0.03, 0, b); box(w - 0.12, h - 0.1, d - 0.16, 0.02, std({ map: pages, roughness: 0.95 }), 0, h / 2, -0.04, b);
      // The spine faces us, with gold bands.
      const s = add(new T.CylinderGeometry(h / 2, h / 2, w, 40, 1, false, -Math.PI / 2, Math.PI), cover, 0, h / 2, d / 2 - 0.08, b); s.rotation.set(Math.PI / 2, 0, Math.PI / 2, "ZYX"); s.rotation.set(0, 0, Math.PI / 2); s.scale.set(1, 1, 0.45);
      for (const x of [-0.42, -0.36, 0.36, 0.42]) { const r = add(new T.CylinderGeometry(h / 2 + 0.008, h / 2 + 0.008, 0.035, 40), brass, x * w, h / 2, d / 2 - 0.08, b); r.rotation.z = Math.PI / 2; r.scale.z = 0.46; }
      const t = box(w * 0.42, h * 0.34, 0.02, 0.008, brass, 0, h / 2, d / 2 - 0.08 + h * 0.225, b); t.castShadow = false; y += h;
    });
    const tea = group(0.1, y, 0.05, g); const glass = std({ color: "#f3fbf6", transparent: true, opacity: 0.3, roughness: 0.04, clearcoat: 1, side: T.DoubleSide, depthWrite: false });
    lathe([[0.3, 0.04], [0.33, 0.4], [0.4, 0.86]], std({ color: "#b8662a", roughness: 0.2 }), tea); add(new T.CircleGeometry(0.4, 64), std({ color: "#c97a38", roughness: 0.15 }), 0, 0.86, 0, tea).rotation.x = -Math.PI / 2; lathe([[0.001, 0.0], [0.34, 0.0], [0.37, 0.4], [0.45, 1.1]], glass, tea); ring(0.45, 0.016, std({ color: "#ffffff", roughness: 0.05 }), 0, 1.1, 0, tea); for (let i = 0; i < 12; i++) { const a = i * 0.5236; tube([[Math.cos(a) * 0.35, 0.04, Math.sin(a) * 0.35], [Math.cos(a) * 0.38, 0.42, Math.sin(a) * 0.38]], 0.018, glass, tea); }
    const pen = group(1.85, 0.12, 1.5); pen.rotation.set(0, 0.5, Math.PI / 2); const ink = std({ color: "#1c1c2e", roughness: 0.15, clearcoat: 1 }); lathe([[0.001, -0.95], [0.08, -0.92], [0.115, -0.5], [0.12, 0.35]], ink, pen); lathe([[0.1, 0.35], [0.09, 0.62], [0.075, 0.7]], ink, pen); ring(0.12, 0.02, brass, 0, 0.35, 0, pen); const nib = add(new T.ConeGeometry(0.075, 0.42, 24), brass, 0, 0.9, 0, pen); nib.scale.z = 0.4;
    const spec = group(-0.9, 0.42, 2.0); spec.rotation.y = 0.25; for (const x of [-0.5, 0.5]) { add(new T.TorusGeometry(0.38, 0.035, 16, 80), brass, x, 0, 0, spec); add(new T.CircleGeometry(0.37, 64), glass, x, 0, 0, spec); tube([[x * 1.76, 0.08, 0], [x * 1.8, 0.05, -0.7], [x * 1.7, -0.36, -1.15]], 0.026, brass, spec); } tube([[-0.13, 0.06, 0], [0, 0.15, 0.03], [0.13, 0.06, 0]], 0.03, brass, spec);
    cam.position.set(0, 4.1, 13.6); cam.lookAt(0.05, 1.4, 0);
  },
  lesson() {
    const g = group(-0.25, 0, 0); g.rotation.y = 0.35; const tin = std({ color: "#b3392c", metalness: 0.35, roughness: 0.32, clearcoat: 0.6 });
    lathe([[0.001, 0], [1.0, 0], [1.08, 0.08], [1.08, 0.5], [0.95, 0.68], [0.6, 0.78], [0.55, 0.95]], tin, g); ring(1.08, 0.035, brass, 0, 0.12, 0, g); ring(1.08, 0.035, brass, 0, 0.48, 0, g);
    lathe([[0.55, 0.92], [0.62, 0.95], [0.62, 1.08], [0.5, 1.12]], brass, g); for (let i = 0; i < 16; i++) { const a = i * 0.3927; ball(0.03, std({ color: "#3a1a0c" }), Math.cos(a) * 0.62, 1.02, Math.sin(a) * 0.62, g); }
    lathe([[0.5, 1.1], [0.72, 1.35], [0.8, 1.7], [0.66, 2.15], [0.46, 2.5]], std({ color: "#fff3d6", transparent: true, opacity: 0.1, roughness: 0.03, clearcoat: 1, side: T.DoubleSide, depthWrite: false }), g).receiveShadow = false;
    const flame = (r, h, color, y) => { const m = add(new T.LatheGeometry(new T.SplineCurve([[0.001, 0], [r, h * 0.28], [r * 0.6, h * 0.62], [0.001, h]].map(([a, b]) => new T.Vector2(a, b))).getPoints(40), 48), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.1) }), 0, y, 0, g); m.castShadow = false; m.scale.z = 0.5; m.position.z = 0.3 - r; }; flame(0.3, 1.1, "#f0640a", 1.2); flame(0.17, 0.62, "#fff2a8", 1.22); box(0.3, 0.16, 0.08, 0.02, brass, 0, 1.17, 0, g);
    const lamp = new T.PointLight("#ffb44d", 7, 9, 1.6); lamp.position.set(-0.25, 1.75, 0.2); scene.add(lamp);
    lathe([[0.46, 2.46], [0.62, 2.52], [0.6, 2.72], [0.4, 2.8], [0.38, 3.0], [0.55, 3.06], [0.5, 3.2], [0.2, 3.36], [0.001, 3.38]], tin, g); ring(0.61, 0.03, brass, 0, 2.55, 0, g);
    for (const x of [-1, 1]) { tube([[x * 0.98, 0.62, 0], [x * 1.12, 1.3, 0], [x * 1.1, 2.2, 0], [x * 0.92, 2.72, 0], [x * 0.5, 2.92, 0]], 0.075, tin, g); }
    for (const y of [1.45, 2.0]) ring(0.84 - (y - 1.45) * 0.12, 0.018, brass, 0, y, 0, g);
    tube([[-1.05, 2.5, 0], [-1.0, 3.4, 0], [-0.4, 4.0, 0], [0.4, 4.0, 0], [1.0, 3.4, 0], [1.05, 2.5, 0]], 0.028, chrome, g); tube([[-0.34, 4.02, 0], [0, 4.1, 0], [0.34, 4.02, 0]], 0.075, std({ map: wood, roughness: 0.5 }), g);
    // A matchbox and one struck match.
    const m = group(1.75, 0.19, 1.05); m.rotation.y = -0.45; box(1.1, 0.36, 0.7, 0.02, std({ color: "#e6c98c", roughness: 0.9 }), 0, 0, 0, m); box(1.0, 0.02, 0.6, 0.005, std({ color: "#17494f", roughness: 0.8 }), 0, 0.185, 0, m); add(new T.CylinderGeometry(0.2, 0.2, 0.012, 40), std({ color: "#e98a3d", roughness: 0.8 }), 0, 0.2, 0, m); box(1.08, 0.24, 0.01, 0.004, std({ color: "#3a201c", roughness: 1 }), 0, 0, 0.352, m);
    const s = group(0.95, 0.05, 1.75); s.rotation.y = 0.3; box(0.95, 0.06, 0.06, 0.01, std({ color: "#ecd49c", roughness: 0.9 }), 0, 0, 0, s); ball(0.065, std({ color: "#9c2a22", roughness: 0.7 }), 0.5, 0, 0, s).scale.x = 1.5;
    cam.position.set(0, 3.7, 14.4); cam.lookAt(0.15, 1.9, 0);
  },
  school() {
    const g = group(-0.35, 0, 0); g.rotation.set(-0.2, 0.26, 0.04); const pine = wood.clone(); pine.repeat.set(0.6, 0.12); const fr = std({ map: pine, color: "#f0c896", roughness: 0.55, clearcoat: 0.3 });
    const board = tex(1300, 900, (c, w, h) => { c.fillStyle = "#26302f"; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(220,226,214,${rnd(0.01, 0.045)})`; c.beginPath(); c.ellipse(rnd(0, w), rnd(0, h), rnd(80, 320), rnd(14, 60), rnd(-0.5, 0.5), 0, 7); c.fill(); } c.fillStyle = "#f2ecdc"; c.textAlign = "center"; c.font = "190px 'Kohinoor Devanagari','Chalkboard SE'"; c.fillText("क  ख  ग", w / 2, 270); c.font = "190px 'Chalkboard SE'"; c.fillText("A  B  C", w / 2, 520); c.fillText("1  2  3", w / 2, 770); c.globalCompositeOperation = "source-atop"; for (let i = 0; i < 16000; i++) { c.fillStyle = `rgba(38,48,47,${rnd(0.2, 0.7)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), 2); } });
    box(3.7, 2.6, 0.08, 0.02, std({ color: "#26302f", roughness: 0.9 }), 0, 1.6, 0, g); add(new T.PlaneGeometry(3.6, 2.5), std({ map: board, roughness: 0.85 }), 0, 1.6, 0.045, g);
    for (const y of [0.2, 3.0]) box(4.2, 0.36, 0.2, 0.06, fr, 0, y, 0, g); for (const x of [-1.95, 1.95]) { const m = box(3.0, 0.36, 0.21, 0.06, fr, x, 1.6, 0, g); m.rotation.z = Math.PI / 2; for (const y of [0.2, 3.0]) ball(0.05, brass, x, y, 0.1, g); }
    const stick = (x, y, z, ry, color, len = 0.85) => { const m = add(new T.CylinderGeometry(0.09, 0.1, len, 28), std({ color, roughness: 0.95 }), x, y, z); m.rotation.set(0, ry, Math.PI / 2, "YXZ"); }; stick(0.75, 0.1, 1.5, 0.35, "#f6f0e2"); stick(1.55, 0.1, 1.75, -0.2, "#f0b9a8"); stick(1.2, 0.1, 1.25, 0.1, "#f3dc8c");
    const pencil = (x, z, ry, color) => { const k = group(x, 0.1, z); k.rotation.set(0, ry, Math.PI / 2, "YXZ"); add(new T.CylinderGeometry(0.095, 0.095, 1.5, 6), std({ color, roughness: 0.3, clearcoat: 0.7 }), 0, 0, 0, k); add(new T.ConeGeometry(0.095, 0.3, 6), std({ color: "#ecc88e", roughness: 0.8 }), 0, 0.9, 0, k); add(new T.ConeGeometry(0.034, 0.105, 12), std({ color: "#2a2422" }), 0, 1.0, 0, k); add(new T.CylinderGeometry(0.1, 0.1, 0.16, 24), brass, 0, -0.8, 0, k); add(new T.CylinderGeometry(0.095, 0.095, 0.16, 24), std({ color: "#d98078", roughness: 0.8 }), 0, -0.95, 0, k); }; pencil(-1.35, 1.6, 0.18, "#c8402e"); pencil(-1.05, 1.95, -0.08, "#2c6e86");
    // An apple for the lunch break.
    const ap = group(2.35, 0, 0.75); lathe(new T.SplineCurve([[0.001, 0.1], [0.28, 0.0], [0.55, 0.28], [0.64, 0.68], [0.48, 1.02], [0.2, 1.07], [0.001, 0.93]].map(([a, b]) => new T.Vector2(a, b))).getPoints(60).map((v) => [Math.max(0.001, v.x), v.y]), std({ color: "#bf2f26", roughness: 0.22, clearcoat: 0.9 }), ap); tube([[0, 0.93, 0], [0.03, 1.12, 0], [0.12, 1.3, 0]], 0.03, std({ color: "#4a2a16" }), ap); leaf(0.06, 1.14, 0, 0.55, ap, -0.7);
    cam.position.set(0, 4.0, 14); cam.lookAt(0.1, 1.55, 0);
  },
  friend() {
    const bottle = (x, z, rz, ry, liquid, label) => {
      const g = group(x, 0, z); g.rotation.set(0, ry, rz); const shape = [[0.44, 0.05], [0.52, 0.12], [0.53, 0.8], [0.46, 1.15], [0.52, 1.5], [0.5, 1.85], [0.3, 2.35], [0.2, 2.75], [0.19, 3.15]];
      lathe([[0.001, 0.06], ...shape.slice(0, 7).map(([a, b]) => [a - 0.035, b + 0.02])], std({ color: liquid, roughness: 0.12, clearcoat: 1, emissive: liquid, emissiveIntensity: 0.16 }), g);
      lathe([[0.001, 0.02], ...shape], std({ color: "#e9fff4", transparent: true, opacity: 0.42, roughness: 0.03, clearcoat: 1, side: T.DoubleSide, depthWrite: false }), g); ring(0.2, 0.045, std({ color: "#dff3e8", transparent: true, opacity: 0.75, roughness: 0.05, clearcoat: 1 }), 0, 3.12, 0, g);
      const t = tex(1600, 320, (c, w, h) => { c.fillStyle = "#f3e6c6"; c.fillRect(0, 0, w, h); c.fillStyle = label; c.fillRect(0, 22, w, h - 44); c.fillStyle = "#f3e6c6"; c.font = "190px Allura"; c.textAlign = "center"; for (const k of [0, 1, 2, 3]) c.fillText("Soda", 200 + k * 400, 215); }); add(new T.CylinderGeometry(0.542, 0.545, 0.62, 80, 1, true), std({ map: t, roughness: 0.5, clearcoat: 0.3 }), 0, 0.48, 0, g);
      const st = tex(64, 256, (c) => { for (let i = -2; i < 10; i++) { c.fillStyle = i % 2 ? "#f6ead0" : label; c.beginPath(); c.moveTo(0, i * 32 + 32); c.lineTo(64, i * 32); c.lineTo(64, i * 32 + 32); c.lineTo(0, i * 32 + 64); c.fill(); } }); st.repeat.set(1, 4); const s = add(new T.CylinderGeometry(0.075, 0.075, 2.3, 24), std({ map: st, roughness: 0.6 }), 0.13, 3.0, 0, g); s.rotation.z = -0.16;
      for (let i = 0; i < 26; i++) { const a = rnd(-1.4, 1.4), y = rnd(1.0, 2.0); ball(rnd(0.012, 0.03), std({ color: "#ffffff", roughness: 0, clearcoat: 1, transparent: true, opacity: 0.8 }), Math.sin(a) * 0.51, y, Math.cos(a) * 0.51, g); }
    };
    bottle(-0.95, 0, -0.1, 0.2, "#c65a1e", "#b0302a"); bottle(0.95, 0.1, 0.1, -0.3, "#a8280f", "#1d5a7a");
    const cap = (x, z, color, rx) => { const s = new T.Shape(); for (let i = 0; i <= 168; i++) { const a = (i / 168) * 6.2832, r = 0.3 + 0.022 * Math.cos(a * 21); s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const g = group(x, 0.16, z); g.rotation.x = rx; const e = add(new T.ExtrudeGeometry(s, { depth: 0.09, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 5 }), std({ color, metalness: 0.4, roughness: 0.3, clearcoat: 0.7 }), 0, 0, 0, g); e.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.17, 0.17, 0.012, 40), std({ color: "#f3e6c6", roughness: 0.4 }), 0, 0.055, 0, g); };
    cap(0.1, 1.7, "#c8402e", 0); cap(2.0, 1.25, "#d9a02e", 0); cap(-2.0, 1.1, "#2c6e86", 0);
    cam.position.set(0, 3.9, 14.6); cam.lookAt(0, 1.95, 0);
  },
  home() {
    const g = group(-0.75, 0, 0); g.rotation.set(-0.05, 0.42, 0); const s = new T.Shape(); s.moveTo(-1.2, 0.2); s.quadraticCurveTo(-1.2, 0, -1, 0); s.lineTo(1, 0); s.quadraticCurveTo(1.2, 0, 1.2, 0.2); s.lineTo(1.2, 1.5); s.quadraticCurveTo(1.2, 2.1, 0.7, 2.15); s.lineTo(-0.7, 2.15); s.quadraticCurveTo(-1.2, 2.1, -1.2, 1.5);
    const old = std({ color: "#c99542", metalness: 0.8, roughness: 0.36, bumpMap: grain, bumpScale: 0.7 }); add(new T.ExtrudeGeometry(s, { depth: 0.7, bevelSize: 0.08, bevelThickness: 0.09, bevelSegments: 6, curveSegments: 24 }), old, 0, 0.08, -0.35, g);
    tube([[-0.72, 2.1, 0], [-0.74, 2.8, 0], [-0.55, 3.35, 0], [0, 3.62, 0], [0.55, 3.35, 0], [0.74, 2.8, 0], [0.72, 2.1, 0]], 0.17, chrome, g);
    add(new T.CylinderGeometry(0.52, 0.55, 0.08, 64), brass, 0, 1.15, 0.47, g).rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.42, 0.42, 0.03, 64), std({ color: "#8a5a22", metalness: 0.7, roughness: 0.5 }), 0, 1.15, 0.51, g).rotation.x = Math.PI / 2;
    const dark = std({ color: "#120a06", roughness: 1 }); add(new T.CylinderGeometry(0.11, 0.11, 0.02, 32), dark, 0, 1.23, 0.53, g).rotation.x = Math.PI / 2; box(0.1, 0.3, 0.02, 0.004, dark, 0, 1.05, 0.53, g); for (const x of [-0.98, 0.98]) for (const y of [0.3, 1.75]) ball(0.075, brass, x, y, 0.44, g);
    const key = (x, z, ry, k, m) => { const q = group(x, 0.13 * k, z); q.rotation.y = ry; q.scale.setScalar(k); ring(0.36, 0.085, m, -1.25, 0, 0, q); ring(0.13, 0.06, m, -1.25, 0, 0, q); const sh = add(new T.CylinderGeometry(0.085, 0.085, 2.0, 28), m, 0.05, 0, 0, q); sh.rotation.z = Math.PI / 2; for (const c of [-0.82, -0.7, 0.55]) { const r = ring(0.1, 0.035, m, c, 0, 0, q); r.rotation.set(0, Math.PI / 2, 0); } box(0.14, 0.09, 0.42, 0.015, m, 0.72, 0, 0.26, q); box(0.14, 0.09, 0.32, 0.015, m, 0.96, 0, 0.21, q); box(0.12, 0.09, 0.12, 0.015, m, 0.84, 0, 0.36, q); };
    key(2.2, 0.75, 0.2, 1.05, old); key(1.35, 2.1, -0.12, 0.85, std({ color: "#a9a29a", metalness: 0.85, roughness: 0.34 }));
    cam.position.set(0, 4.6, 14); cam.lookAt(0.25, 1.55, 0);
  },
  food() {
    const g = group(-0.35, 0, 0); g.rotation.y = 0.5; const steel = std({ color: "#dcdad4", metalness: 0.5, roughness: 0.26 });
    for (let i = 0; i < 3; i++) { const y = 0.06 + i * 0.92; lathe([[0.001, y], [1.0, y], [1.12, y + 0.07], [1.15, y + 0.4], [1.15, y + 0.84]], steel, g); ring(1.155, 0.04, steel, 0, y + 0.84, 0, g); ring(1.155, 0.022, brass, 0, y + 0.3, 0, g); }
    lathe([[1.18, 2.78], [1.18, 2.92], [1.0, 3.04], [0.5, 3.16], [0.001, 3.2]], steel, g); lathe([[0.1, 3.18], [0.08, 3.3], [0.18, 3.38], [0.15, 3.48], [0.001, 3.52]], brass, g);
    for (const x of [-1, 1]) { box(0.1, 3.1, 0.3, 0.03, brass, x * 1.25, 1.6, 0, g); for (const y of [0.5, 1.42, 2.34]) ball(0.055, steel, x * 1.31, y, 0, g); box(0.16, 0.3, 0.4, 0.05, brass, x * 1.27, 2.62, 0, g); }
    tube([[-1.25, 3.05, 0], [-1.2, 3.6, 0], [-0.75, 3.95, 0], [0.75, 3.95, 0], [1.2, 3.6, 0], [1.25, 3.05, 0]], 0.065, brass, g); { const m = add(new T.CapsuleGeometry(0.13, 1.0, 10, 24), std({ map: wood, roughness: 0.4, clearcoat: 0.5 }), 0, 4.0, 0, g); m.rotation.z = Math.PI / 2; }
    // Flatbreads on a plate.
    const p = group(2.15, 0, 1.0); lathe([[0.001, 0.05], [0.9, 0.05], [1.0, 0.1], [1.1, 0.2]], steel, p); ring(1.1, 0.025, steel, 0, 0.2, 0, p);
    const roti = tex(600, 600, (c) => { c.fillStyle = "#e2b870"; c.fillRect(0, 0, 600, 600); for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), d = rnd(0, 270), z = rnd(8, 34), q = c.createRadialGradient(300 + Math.cos(a) * d, 300 + Math.sin(a) * d, 0, 300 + Math.cos(a) * d, 300 + Math.sin(a) * d, z); q.addColorStop(0, `rgba(96,48,14,${rnd(0.4, 0.85)})`); q.addColorStop(1, "rgba(120,64,20,0)"); c.fillStyle = q; c.fillRect(0, 0, 600, 600); } });
    for (let i = 0; i < 4; i++) { const q = new T.CylinderGeometry(0.8, 0.8, 0.07, 72, 1), a = q.attributes.position; for (let j = 0; j < a.count; j++) a.setY(j, a.getY(j) + Math.sin(Math.atan2(a.getZ(j), a.getX(j)) * 3 + i) * 0.035); q.computeVertexNormals(); add(q, std({ map: roti, roughness: 0.9 }), rnd(-0.05, 0.05), 0.14 + i * 0.085, rnd(-0.05, 0.05), p).rotation.y = i * 1.3; }
    const chilli = group(0.65, 0.12, 1.85); chilli.rotation.y = 0.3; for (const k of [0, 1]) { const n = new T.CatmullRomCurve3([[0, 0, k * 0.28], [0.45, 0.06, k * 0.28 + 0.06], [0.95, 0.0, k * 0.28 - 0.08]].map((v) => new T.Vector3(...v))), q = new T.TubeGeometry(n, 60, 0.12, 18), a = q.attributes.position; for (let j = 0; j < a.count; j++) { const u = Math.floor(j / 19) / 60, c0 = n.getPointAt(u), f = Math.max(0.03, Math.sin(Math.PI * Math.min(1, 0.32 + u * 0.68))); a.setXYZ(j, c0.x + (a.getX(j) - c0.x) * f, c0.y + (a.getY(j) - c0.y) * f, c0.z + (a.getZ(j) - c0.z) * f); } q.computeVertexNormals(); add(q, std({ color: k ? "#4f8a30" : "#b92a20", roughness: 0.2, clearcoat: 1 }), 0, 0, 0, chilli); tube([[0.02, 0, k * 0.28], [-0.12, 0.05, k * 0.28], [-0.3, 0.12, k * 0.28 - 0.04]], 0.035, std({ color: "#4a7a2c", roughness: 0.6 }), chilli); }
    cam.position.set(0, 4.7, 14.8); cam.lookAt(0.25, 1.85, 0);
  },
  games() {
    const g = group(-0.75, 0.02, 0); g.rotation.z = -0.2; const lac = (color) => std({ color, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 });
    const profile = new T.SplineCurve([[0.05, 0.28], [0.3, 0.62], [0.78, 1.25], [1.22, 1.95], [1.28, 2.3], [1.02, 2.62], [0.5, 2.76], [0.3, 2.86]].map(([a, b]) => new T.Vector2(a, b))).getPoints(120);
    [[0, 40, "#d8a040"], [40, 58, "#b0302a"], [58, 70, "#f0dca8"], [70, 88, "#1f6a70"], [88, 100, "#f0dca8"], [100, 120, "#b0302a"]].forEach(([a, b, color]) => add(new T.LatheGeometry(profile.slice(a, b + 1), 128), lac(color), 0, 0, 0, g));
    for (let i = 8; i < 40; i += 5) { const q = profile[i]; ring(q.x + 0.006, 0.012, std({ color: "#7a4a1c" }), 0, q.y, 0, g); } add(new T.ConeGeometry(0.075, 0.34, 24), chrome, 0, 0.15, 0, g).rotation.x = Math.PI; lathe([[0.28, 2.84], [0.16, 2.95], [0.14, 3.2], [0.24, 3.34], [0.16, 3.46], [0.001, 3.48]], lac("#d8a040"), g);
    const twine = std({ color: "#ead7a8", roughness: 1 }); tube([[-2.7, 0.05, 1.0], [-2.1, 0.05, 1.75], [-1.1, 0.05, 1.6], [-0.4, 0.05, 1.2], [0.2, 0.05, 1.7], [-0.3, 0.05, 2.2], [-0.9, 0.05, 2.0], [-0.3, 0.06, 1.55], [0.8, 0.05, 1.9]], 0.045, twine);
    const marble = (r, x, z, a, b) => { const t = tex(512, 256, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { c.strokeStyle = k ? b : "#f4ead0"; c.lineWidth = 34 - k * 8; c.beginPath(); for (let y = -10; y <= h + 10; y += 6) c.lineTo(k * (w / 3) + 60 + Math.sin(y * 0.02) * 46 + y * 0.35, y); c.stroke(); } }); ball(r, std({ map: t, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }), x, r, z).rotation.set(1.25, x * 2, 0.9); };
    marble(0.52, 1.35, 0.55, "#c8402e", "#f0c040"); marble(0.42, 2.35, 0.3, "#1f7a8a", "#f3efe0"); marble(0.38, 2.05, 1.35, "#4f8a3a", "#f0a030"); marble(0.3, 1.25, 1.75, "#6a3a8a", "#e8788a");
    cam.position.set(0, 4.3, 13.6); cam.lookAt(0.1, 1.55, 0);
  },
  hard() {
    const g = group(0.15, 0.3, 0); g.rotation.set(0.12, 0.3, -0.24); const R = 2.35, N = 8, A = new T.Color("#b5332b"), B = new T.Color("#ecd9ae"), q = new T.BufferGeometry(), v = [], col = [], idx = [], rows = 26, n = 320;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= n; j++) { const t = i / rows, th = (j / n) * 6.2832, w = Math.abs(Math.sin((th * N) / 2)), rr = R * t * (1 - 0.1 * t * t * w); v.push(Math.cos(th) * rr, 3.75 - 1.25 * t * t - 0.05 * t * w + 0.16 * t ** 5 * w, Math.sin(th) * rr); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    q.setAttribute("position", new T.Float32BufferAttribute(v, 3)); q.setIndex(idx); const flat = q.toNonIndexed(); for (let k = 0; k < idx.length; k += 6) { const p = Math.floor(((k / 6) % n) / (n / N)) % 2 ? B : A; for (let e = 0; e < 6; e++) col.push(p.r, p.g, p.b); } q.computeVertexNormals(); const nn = q.attributes.normal, no = []; idx.forEach((i) => no.push(nn.getX(i), nn.getY(i), nn.getZ(i))); flat.setAttribute("normal", new T.Float32BufferAttribute(no, 3)); flat.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    add(flat, std({ vertexColors: true, side: T.DoubleSide, roughness: 0.5, clearcoat: 0.25, sheen: 0.5 }), 0, 0, 0, g);
    for (let k = 0; k < N; k++) { const th = (k / N) * 6.2832, at = (t, dy) => [Math.cos(th) * R * t, 3.75 - 1.25 * t * t + dy, Math.sin(th) * R * t]; tube([at(0.02, 0.012), at(0.35, 0.012), at(0.7, 0.012), at(1, 0.01)], 0.016, std({ color: "#5a1c18", roughness: 0.6 }), g); tube([[0, 2.1, 0], at(0.55, -0.05)], 0.018, chrome, g); ball(0.045, brass, ...at(1.01, 0), g); }
    add(new T.CylinderGeometry(0.045, 0.045, 3.3, 20), chrome, 0, 2.15, 0, g); add(new T.ConeGeometry(0.07, 0.42, 20), brass, 0, 3.95, 0, g); add(new T.CylinderGeometry(0.1, 0.1, 0.22, 24), brass, 0, 2.1, 0, g); ring(0.075, 0.03, brass, 0, 0.62, 0, g);
    tube([[0, 0.62, 0], [0, 0.1, 0], [0.06, -0.12, 0], [0.28, -0.22, 0], [0.5, -0.1, 0], [0.54, 0.14, 0]], 0.095, std({ map: wood, roughness: 0.3, clearcoat: 0.8 }), g); ball(0.095, std({ map: wood }), 0.54, 0.14, 0, g);
    cam.position.set(0, 2.3, 14.4); cam.lookAt(0, 2.0, 0);
  },
};
build[subject]();
renderer.render(scene, cam);

/* ---- the label ---- */
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const cream = "#f3e3bd";
const [c, ray] = { salary: ["#9c2f2b", "#f0c86a"], radio: ["#17494f", "#f2b04e"], wedding: ["#3a2f63", "#e98a6d"], mango: ["#275a37", "#f0c548"], scooter: ["#1d4a78", "#f0b45c"], hostel: ["#7a2d3f", "#eeb866"], lesson: ["#22294f", "#f2a83e"], school: ["#b0532a", "#f5d489"], friend: ["#1f6660", "#f3c765"], home: ["#5a2b4b", "#eda75e"], food: ["#a83a2a", "#f6c65b"], games: ["#24528a", "#f5a14c"], hard: ["#2f4858", "#e9c27a"] }[subject];
const X = 600, Y = 430;
const frame = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="in" cy=".42"><stop offset="0" stop-color="#fbe7b4"/><stop offset=".55" stop-color="${ray}"/><stop offset="1" stop-color="${c}"/></radialGradient><clipPath id="k"><path d="M38 38h1124v784H38z"/></clipPath></defs><rect width="1200" height="860" fill="${c}"/><g clip-path="url(#k)">${many(28, (i) => { const a = i * 0.2244; return `<path d="M${X} ${Y}L${X + 1100 * Math.cos(a)} ${Y + 1100 * Math.sin(a)}L${X + 1100 * Math.cos(a + 0.112)} ${Y + 1100 * Math.sin(a + 0.112)}z" fill="${ray}" opacity=".42"/>`; })}</g><rect x="38" y="38" width="1124" height="784" fill="none" stroke="${cream}" stroke-width="7"/><rect x="54" y="54" width="1092" height="752" fill="none" stroke="${ray}" stroke-width="4"/>${many(4, (i) => `<g transform="translate(${i % 2 ? 1102 : 98} ${i > 1 ? 762 : 98})">${many(8, (j) => `<ellipse cy="-17" rx="6" ry="15" transform="rotate(${j * 45})" fill="${ray}"/>`)}<circle r="7" fill="${cream}"/></g>`)}<circle cx="${X}" cy="${Y}" r="336" fill="${cream}"/><circle cx="${X}" cy="${Y}" r="326" fill="${c}"/><circle cx="${X}" cy="${Y}" r="314" fill="url(#in)"/></svg>`;
const img = new Image(); img.src = "data:image/svg+xml," + encodeURIComponent(frame); await img.decode();
const out = Object.assign(document.createElement("canvas"), { width: W * 2, height: H * 2 }); out.style = `width:${W}px;height:${H}px`;
const o = out.getContext("2d", { willReadFrequently: true });
o.drawImage(img, 0, 0, W * 2, H * 2);
if (subject === "wedding") { o.save(); o.filter = "blur(9px)"; o.strokeStyle = "rgba(255,250,236,.62)"; o.lineCap = "round"; for (const x of [690, 820, 1580, 1710]) { o.lineWidth = 24; o.beginPath(); o.moveTo(x, 690); o.bezierCurveTo(x - 90, 580, x + 90, 500, x, 360); o.stroke(); } o.restore(); }
if (subject === "hard") { o.strokeStyle = "rgba(255,248,228,.55)"; o.lineCap = "round"; o.lineWidth = 5; for (let i = 0; i < 90; i++) { const x = rnd(120, 2280), y = rnd(120, 1480), l = rnd(40, 90); o.beginPath(); o.moveTo(x, y); o.lineTo(x - l * 0.28, y + l); o.stroke(); } }
o.drawImage(renderer.domElement, 0, 0);

// Three dot screens at different angles, one per ink, like old colour printing.
const d = o.getImageData(0, 0, W * 2, H * 2), p = d.data, w = W * 2;
const screen = (x, y, a) => 0.5 + 0.25 * (Math.cos(((x * Math.cos(a) + y * Math.sin(a)) / 11) * 6.2832) + Math.cos(((y * Math.cos(a) - x * Math.sin(a)) / 11) * 6.2832));
const inks = [[0.26, 26, 222], [1.31, 20, 214], [0.78, 16, 182]];
for (let i = 0; i < p.length; i += 4) {
  const x = (i / 4) % w, y = (i / 4 / w) | 0;
  inks.forEach(([a, low, range], n) => { p[i + n] = low + Math.min(1, Math.floor(Math.pow(p[i + n] / 255, 0.92) * 3.4 + screen(x, y, a)) / 3.4) * range; });
}
o.putImageData(d, 0, 0);
document.body.append(out);
document.body.insertAdjacentHTML("beforeend", `<svg width="${W}" height="${H}"><filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .06 0 0 0 0 .04 0 2.4 0 0 -1.2"/></filter><filter id="wear" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="5" seed="5"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .93 0 0 0 0 .78 0 0 5 0 -3.3"/></filter><radialGradient id="v" r=".8"><stop offset=".6" stop-opacity="0"/><stop offset="1" stop-opacity=".35"/></radialGradient><rect width="1200" height="860" filter="url(#grain)" opacity=".35"/><rect width="1200" height="860" filter="url(#wear)" opacity=".16"/><rect width="1200" height="860" fill="url(#v)"/></svg>`);
