// 3D bouquet — roses + stargazer lilies that bloom, wrapped in paper with a satin bow.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---------- petal geometry ---------- */
// base at origin, grows along +y, outer face +z. profile: 'rose' (rounded) | 'lily' (pointed) | 'leaf'
function petalGeometry(w, h, { profile = "rose", cup = .25, curl = .15, colors }) {
  const g = new THREE.PlaneGeometry(1, 1, 12, 18);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i) + .5, xn = (u - .5) * 2;
    let width;
    if (profile === "rose") width = w * Math.pow(Math.sin(Math.PI * clamp(Math.pow(v, .75) * .93 + .03)), .55);
    else width = w * Math.pow(Math.sin(Math.PI * v), profile === "leaf" ? .8 : 1.05) * (profile === "lily" ? (1 - .25 * v) : 1);
    const x = xn * width / 2, y = v * h;
    let z = -cup * h * xn * xn * Math.sin(Math.PI * clamp(v * 1.1)) + curl * h * v * v;
    if (profile !== "rose") z -= .035 * h * (1 - Math.abs(xn)) * Math.sin(Math.PI * v); // mid rib
    if (profile === "rose") z += .05 * h * Math.sin(xn * 5 + v * 3) * v; // little ruffle
    p.setXYZ(i, x, y, z);
    colors(c, Math.abs(xn), v); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- rose ---------- */
const ROSE_PALETTES = [
  ["#b8235a", "#f06a9b", "#ffc2d6"], // hot pink
  ["#d9577f", "#f7a8c2", "#ffe6ee"], // blush
  ["#e8b7a0", "#fff0e8", "#ffffff"], // cream
  ["#8f1a3c", "#d83a6c", "#ff8fb1"]  // deep rose
];
function makeRose(palIdx) {
  const pal = ROSE_PALETTES[palIdx].map((h) => new THREE.Color(h));
  const head = new THREE.Group(), petals = [];
  const N = 24;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, metalness: 0 });
  for (let i = 0; i < N; i++) {
    const layer = i / (N - 1);
    const w = .38 + .62 * layer, h = .42 + .5 * layer;
    const geo = petalGeometry(w, h, {
      profile: "rose", cup: .28 - .1 * layer, curl: .05 + .32 * layer * layer,
      colors: (c, ax, v) => { c.copy(pal[0]).lerp(pal[1], clamp(v * 1.6)).lerp(pal[2], clamp((v - .55) * 1.6 + ax * .25) * .85); }
    });
    const pivot = new THREE.Group(); pivot.rotation.y = i * 2.39996;
    const m = new THREE.Mesh(geo, mat); m.position.z = .02 + .12 * layer;
    pivot.add(m); head.add(pivot);
    petals.push({ m, layer, closed: .05 + .15 * layer, open: .12 + 1.25 * Math.pow(layer, 1.25) });
  }
  // sepals
  const sMat = new THREE.MeshStandardMaterial({ color: "#3f7d3a", side: THREE.DoubleSide, roughness: .7 });
  for (let i = 0; i < 5; i++) {
    const geo = petalGeometry(.16, .5, { profile: "leaf", cup: .1, curl: .3, colors: (c) => c.set("#3f7d3a") });
    const pv = new THREE.Group(); pv.rotation.y = i * 1.2566;
    const m = new THREE.Mesh(geo, sMat); m.rotation.x = 2.1; m.position.y = .02; pv.add(m); head.add(pv);
  }
  return {
    head,
    apply(p) {
      const s = easeBack(clamp(p / .45));
      head.scale.setScalar(Math.max(.001, s));
      petals.forEach((pt) => { const lp = easeOut(clamp(p * 1.35 - (1 - pt.layer) * .35)); pt.m.rotation.x = lerp(pt.closed, pt.open, lp); });
    }
  };
}

/* ---------- lily ---------- */
function makeLily() {
  const head = new THREE.Group(), petals = [];
  const core = new THREE.Color("#b0124f"), mid = new THREE.Color("#ee4f8e"), edge = new THREE.Color("#fff4f8"), spot = new THREE.Color("#7a0b35");
  for (let k = 0; k < 6; k++) {
    const outer = k % 2 === 0, h = outer ? 1.35 : 1.25, w = outer ? .42 : .5;
    const spots = Array.from({ length: 7 }, () => [rnd() * .5, .15 + rnd() * .4]);
    const geo = petalGeometry(w, h, {
      profile: "lily", cup: .12, curl: .55,
      colors: (c, ax, v) => {
        c.copy(core).lerp(mid, clamp(v * 1.8)).lerp(edge, clamp(Math.pow(ax, 2.2) * .9 + Math.pow(v, 4) * .35) * .8);
        if (v < .1) c.lerp(new THREE.Color("#c9e08a"), 1 - v * 10);
        for (const [sx, sy] of spots) if (Math.abs(ax - sx) < .07 && Math.abs(v - sy) < .03) c.lerp(spot, .8);
      }
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .45 });
    const pv = new THREE.Group(); pv.rotation.y = k * Math.PI / 3 + (outer ? 0 : .06);
    const m = new THREE.Mesh(geo, mat); pv.add(m); head.add(pv);
    petals.push({ m, closed: .12, open: outer ? 1.05 : 1.15 });
  }
  // stamens
  const stamens = new THREE.Group();
  const filMat = new THREE.MeshStandardMaterial({ color: "#d8ecb0", roughness: .6 });
  const antMat = new THREE.MeshStandardMaterial({ color: "#c2410c", roughness: .8 });
  for (let k = 0; k < 7; k++) {
    const a = k * Math.PI * 2 / 6 + .3, pistil = k === 6;
    const end = pistil ? new THREE.Vector3(0, .95, .05) : new THREE.Vector3(Math.cos(a) * .32, .78, Math.sin(a) * .32);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(end.x * .3, end.y * .6, end.z * .3), end);
    stamens.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, pistil ? .02 : .013, 5), filMat));
    const ant = new THREE.Mesh(new THREE.SphereGeometry(pistil ? .045 : .06, 10, 8), pistil ? filMat : antMat);
    ant.scale.set(pistil ? 1 : .6, pistil ? 1 : .4, pistil ? 1 : 1.6); ant.position.copy(end); stamens.add(ant);
  }
  head.add(stamens);
  return {
    head,
    apply(p) {
      head.scale.setScalar(Math.max(.001, easeBack(clamp(p / .4))));
      const op = easeOut(clamp((p - .1) / .9));
      petals.forEach((pt) => (pt.m.rotation.x = lerp(pt.closed, pt.open, op)));
      stamens.scale.setScalar(Math.max(.001, .72 * easeOut(clamp((p - .45) / .55))));
    }
  };
}

/* ---------- leaf ---------- */
function makeLeaf() {
  const dark = new THREE.Color("#1f5a2c"), light = new THREE.Color("#5fa152");
  const geo = petalGeometry(.38, 1.3 + rnd() * .5, { profile: "leaf", cup: .15, curl: .3, colors: (c, ax, v) => c.copy(dark).lerp(light, clamp(v * .9 + ax * .2)) });
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 }));
}

/* ---------- wrapping paper ---------- */
const APEX_Y = -3.25, TOP_Y = .35, TOP_R = 1.95, BOT_R = .22;
const coneR = (y) => BOT_R + (y - APEX_Y) / (TOP_Y - APEX_Y) * (TOP_R - BOT_R);
function makeWrap(r, height, theta0, thetaLen, color, folds, ruffle) {
  const g = new THREE.CylinderGeometry(r, BOT_R, height, 96, 10, true, theta0, thetaLen);
  g.translate(0, height / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), t = y / height;
    const k = 1 + .045 * Math.sin(a * folds) * t + (t > .85 ? ruffle * Math.sin(a * 11) * (t - .85) / .15 : 0);
    p.setXYZ(i, x * k, y + (t > .9 ? .08 * Math.sin(a * 7) : 0), z * k);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: .75, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: .5, side: THREE.DoubleSide }));
}

/* ---------- ribbon + tag ---------- */
function makeRibbon(name) {
  const g = new THREE.Group(), y = -2.05, r = coneR(y) + .04;
  const satin = new THREE.MeshPhysicalMaterial({ color: "#ff3f8e", roughness: .28, clearcoat: .7, clearcoatRoughness: .3, sheen: 1, sheenColor: new THREE.Color("#ffd1e4") });
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 12, 80), satin); band.rotation.x = Math.PI / 2; band.scale.z = 2.2; band.position.y = y; g.add(band);
  const bow = new THREE.Group(); bow.position.set(0, y, r + .05);
  [-1, 1].forEach((s) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(.3, .075, 12, 40), satin);
    loop.scale.set(1.15, .62, .5); loop.position.set(s * .34, .06, 0); loop.rotation.z = s * .35; bow.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(.13, .75, .03), satin);
    tail.position.set(s * .17, -.38, .02); tail.rotation.z = s * .32; bow.add(tail);
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), satin); knot.scale.set(1, .85, .7); bow.add(knot);
  g.add(bow);

  // name tag
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 300;
  const x = cv.getContext("2d");
  const draw = () => {
    x.clearRect(0, 0, 512, 300);
    x.fillStyle = "#fffafc"; x.strokeStyle = "#ff7eb3"; x.lineWidth = 10;
    x.beginPath(); x.roundRect(14, 14, 484, 272, 40); x.fill(); x.stroke();
    x.beginPath(); x.arc(256, 48, 14, 0, 7); x.fillStyle = "#ffd1e4"; x.fill();
    x.fillStyle = "#d6337a"; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "rtl";
    x.font = "700 92px 'Aref Ruqaa', serif"; x.fillText(name + " 🎀", 256, 168);
    x.font = "600 34px Cairo, sans-serif"; x.fillStyle = "#e88bb3"; x.fillText("Merry Christmas", 256, 250);
    tex.needsUpdate = true;
  };
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  draw(); document.fonts && document.fonts.ready.then(draw);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(.95, .56), new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: .8 }));
  tag.position.set(.55, y - .72, r + .22); tag.rotation.set(-.08, -.15, -.18); g.add(tag);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .5), new THREE.MeshStandardMaterial({ color: "#ff7eb3" }));
  string.position.set(.3, y - .3, r + .14); string.rotation.z = .55; g.add(string);
  return g;
}

/* ---------- scene ---------- */
function create(canvas, { name = "", onDone } = {}) {
  seed = 11;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.autoRotate = true; controls.autoRotateSpeed = 1.4;
  controls.minDistance = 4; controls.maxDistance = 14; controls.target.set(0, -.1, 0);
  controls.minPolarAngle = .35; controls.maxPolarAngle = 1.9;

  scene.add(new THREE.HemisphereLight("#fff2f7", "#c46a92", 1.4));
  const key = new THREE.DirectionalLight("#ffffff", 2.2); key.position.set(3, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight("#ffb3d1", 1.6); rim.position.set(-4, 2, -4); scene.add(rim);
  const fill = new THREE.PointLight("#ffd6e7", 6, 12); fill.position.set(0, 1, 4); scene.add(fill);

  const bouquet = new THREE.Group(); scene.add(bouquet);
  const anims = []; // {start, dur, apply}

  // wrapping — outer pink (back + sides) and inner pearl white
  const wrap = new THREE.Group(); wrap.position.y = APEX_Y; bouquet.add(wrap);
  const inner = makeWrap(TOP_R - .1, TOP_Y - APEX_Y, 0, Math.PI * 2, "#fff6f9", 18, .05);
  const outer = makeWrap(TOP_R + .25, TOP_Y - APEX_Y + .2, Math.PI * .55, Math.PI * 1.25, "#f9a8c9", 12, .12);
  const outer2 = makeWrap(TOP_R - .05, TOP_Y - APEX_Y - .75, -Math.PI * .45, Math.PI * .9, "#ffd3e4", 10, .06);
  wrap.add(inner, outer, outer2);
  anims.push({ start: 0, dur: 1.3, apply: (p) => { const e = easeBack(p); wrap.scale.set(lerp(.6, 1, e), Math.max(.001, e), lerp(.6, 1, e)); } });

  // flower heads
  const heads = [
    ["lily", 0, 1.45, .4], ["lily", -1.1, 1.0, .6], ["lily", 1.1, 1.05, .5], ["lily", .25, .75, 1.35], ["lily", -.5, 1.25, -.9], ["lily", 1.0, 1.2, -.85],
    ["rose", -.45, 1.15, .95, 0], ["rose", .6, 1.3, 1.0, 1], ["rose", -1.3, .65, 1.05, 2], ["rose", 1.4, .65, 1.0, 0], ["rose", .45, 1.5, -.25, 3],
    ["rose", -.65, 1.55, .05, 1], ["rose", -1.55, .8, -.35, 3], ["rose", 1.6, .85, -.2, 2], ["rose", .05, 1.05, -1.4, 0], ["rose", -.85, .45, 1.55, 3],
    ["rose", .95, .45, 1.55, 1], ["rose", 0, 1.75, -.7, 2]
  ];
  const origin = new THREE.Vector3(0, -.9, 0), up = new THREE.Vector3(0, 1, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: "#3d7a35", roughness: .7 });
  let rIdx = 0, lIdx = 0;
  heads.forEach(([type, x, y, z, pal]) => {
    const pos = new THREE.Vector3(x * 1.05, y + .5, z * 1.05), dir = pos.clone().sub(origin).normalize();
    const f = type === "rose" ? makeRose(pal) : makeLily();
    const holder = new THREE.Group(); holder.position.copy(pos); holder.quaternion.setFromUnitVectors(up, dir);
    holder.rotateY(rnd() * 6.28);
    const scale = type === "rose" ? .78 + rnd() * .12 : 1.0 + rnd() * .1;
    const inner = new THREE.Group(); inner.scale.setScalar(scale); inner.add(f.head); holder.add(inner);
    bouquet.add(holder);
    // stem
    const end = new THREE.Vector3(0, APEX_Y + .3, 0), mid = pos.clone().lerp(end, .5);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(end, pos.clone().addScaledVector(dir, -.05)), 2, .035, 5), stemMat);
    // stems grow up out of the wrap instead of standing there before the bloom
    const stemG = new THREE.Group(); stemG.position.copy(end); stem.position.sub(end); stemG.add(stem); bouquet.add(stemG);
    stemG.scale.setScalar(.001);
    anims.push({ start: .9, dur: 1.1, apply: (p) => stemG.scale.setScalar(Math.max(.001, easeOut(p))) });
    f.apply(0);
    if (type === "rose") anims.push({ start: 1.6 + (rIdx++) * .16, dur: 2.2, apply: f.apply });
    else anims.push({ start: 2.6 + (lIdx++) * .32, dur: 2.4, apply: f.apply });
  });

  // leaves around the rim
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rnd() * .2;
    const leaf = makeLeaf();
    const pv = new THREE.Group(); pv.position.set(Math.cos(a) * 1.5, .45 + rnd() * .5, Math.sin(a) * 1.5);
    pv.rotation.y = -a + Math.PI / 2; leaf.rotation.x = .9 + rnd() * .4; pv.add(leaf); bouquet.add(pv);
    pv.scale.setScalar(.001);
    anims.push({ start: .8 + i * .04, dur: 1, apply: (p) => pv.scale.setScalar(Math.max(.001, easeBack(p))) });
  }

  // baby's breath + pearls
  const dotGeo = new THREE.SphereGeometry(.045, 8, 6);
  const baby = new THREE.InstancedMesh(dotGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .4, emissive: "#ffe9f2", emissiveIntensity: .25 }), 260);
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3();
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, t = rnd() * .9 + .2, r = 1.7 + rnd() * .35;
    v3.set(Math.cos(a) * r * Math.sin(t + .4), .7 + Math.cos(t) * 1.4, Math.sin(a) * r * Math.sin(t + .4));
    const s = .6 + rnd() * .8; m4.makeScale(s, s, s).setPosition(v3); baby.setMatrixAt(i, m4);
  }
  const babyG = new THREE.Group(); babyG.add(baby); bouquet.add(babyG); babyG.scale.setScalar(.001);
  anims.push({ start: 4.2, dur: 1.2, apply: (p) => babyG.scale.setScalar(Math.max(.001, easeOut(p))) });

  // ribbon
  const ribbon = makeRibbon(name); bouquet.add(ribbon); ribbon.scale.setScalar(.001);
  anims.push({ start: 5.4, dur: 1, apply: (p) => { const s = Math.max(.001, easeBack(p)); ribbon.scale.set(s, s, s); } });

  // sparkles
  const sc = document.createElement("canvas"); sc.width = sc.height = 64; const sx = sc.getContext("2d");
  const gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.3, "rgba(255,200,225,.8)"); gr.addColorStop(1, "rgba(255,200,225,0)");
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const sp = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) { sp[i * 3] = (rnd() - .5) * 9; sp[i * 3 + 1] = (rnd() - .5) * 9; sp[i * 3 + 2] = (rnd() - .5) * 9; }
  const spg = new THREE.BufferGeometry(); spg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const sparkles = new THREE.Points(spg, new THREE.PointsMaterial({ size: .16, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, color: "#ffffff" }));
  scene.add(sparkles);

  const END = Math.max(...anims.map((a) => a.start + a.dur));
  const camFrom = new THREE.Vector3(0, 7, 5.5), camTo = new THREE.Vector3(0, 3, 10.4);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let t0 = null, elapsed = 0, done = false, visible = true, userMoved = false;
  // compile all shaders up-front so the first bloom does not stutter and skip ahead
  anims.forEach((a) => a.apply(1)); renderer.compile(scene, camera); renderer.render(scene, camera); anims.forEach((a) => a.apply(0));
  // the mouse wheel scrolls the page, it does not grab the bouquet (pinch-zoom on phones still works)
  canvas.parentElement.addEventListener("wheel", (e) => e.stopPropagation(), { capture: true });
  // only a real drag/touch on the bouquet stops the intro camera move
  canvas.addEventListener("pointerdown", () => (userMoved = true));
  function play() {
    t0 = performance.now(); elapsed = 0; done = false; userMoved = false;
    camera.position.copy(camFrom); controls.update();
  }
  camera.position.copy(camTo);
  new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 1 / 30); // never jump ahead on a slow frame
    if (!visible) return;
    if (t0 !== null) {
      elapsed += dt; // time only moves while she can see it
      const t = elapsed;
      anims.forEach((a) => a.apply(clamp((t - a.start) / a.dur)));
      if (!userMoved && t < END + 1) camera.position.lerpVectors(camFrom, camTo, easeOut(clamp(t / (END * .8))));
      if (!done && t > END) { done = true; onDone && onDone(); }
    } else anims.forEach((a) => a.apply(0));
    sparkles.rotation.y += dt * .05; sparkles.position.y = Math.sin(performance.now() / 2000) * .1;
    controls.update(); renderer.render(scene, camera);
  }
  loop();
  return { play };
}

window.Bouquet3D = { create };
window.dispatchEvent(new Event("bouquet3d-ready"));
