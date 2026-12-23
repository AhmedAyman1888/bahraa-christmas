// Pink 3D Christmas tree. Photos hide inside closed golden ornaments — each opens only when she taps it.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeBack = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function glowTexture(inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(.3, outer); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const TREE_H = 4.3;
const treeR = (y) => Math.max(.08, 1.95 * (1 - y / (TREE_H + .15)));

function create(canvas, { photos = [], onPick } = {}) {
  seed = 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
  camera.position.set(0, 2.6, 9.2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 2, 0); controls.enableDamping = true; controls.enablePan = false;
  controls.autoRotate = true; controls.autoRotateSpeed = 1.1; controls.minDistance = 4.5; controls.maxDistance = 13;
  controls.minPolarAngle = .5; controls.maxPolarAngle = 1.75;
  canvas.parentElement.addEventListener("wheel", (e) => e.stopPropagation(), { capture: true });

  scene.add(new THREE.HemisphereLight("#fff3f8", "#c46a92", 1.3));
  const key = new THREE.DirectionalLight("#ffffff", 2); key.position.set(3, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight("#ffc1dc", 1.4); rim.position.set(-4, 3, -4); scene.add(rim);

  const tree = new THREE.Group(); scene.add(tree);
  const m4 = new THREE.Matrix4();

  // snowy ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .9 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const snowBumps = new THREE.InstancedMesh(new THREE.SphereGeometry(.18, 10, 8), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), 60);
  for (let i = 0; i < 60; i++) { const a = rnd() * 6.28, r = 1.2 + rnd() * 2; const s = .6 + rnd() * 1.4; m4.makeScale(s, s * .35, s).setPosition(Math.cos(a) * r, 0, Math.sin(a) * r); snowBumps.setMatrixAt(i, m4); }
  scene.add(snowBumps);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, .8, 16), new THREE.MeshStandardMaterial({ color: "#8a5a44", roughness: .9 }));
  trunk.position.y = .35; tree.add(trunk);

  // tiers of soft pink branches with snowy tips
  const tiers = [[.55, 2.0, 1.55], [1.25, 1.65, 1.35], [1.95, 1.3, 1.2], [2.6, .98, 1.05], [3.2, .68, .9], [3.7, .4, .75]];
  const deep = new THREE.Color("#e8579a"), light = new THREE.Color("#ffb6d3"), snow = new THREE.Color("#ffffff");
  const tierMeshes = [];
  tiers.forEach(([y, r, h], k) => {
    const g = new THREE.ConeGeometry(r, h, 72, 6, true);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = (yy + h / 2) / h;
      const scallop = Math.pow(Math.abs(Math.sin(a * (7 + k))), .6);
      const droop = (1 - t) * (.12 * scallop);
      const push = 1 + (1 - t) * (.1 * Math.sin(a * 23 + k) + .06 * Math.sin(a * 41));
      p.setXYZ(i, x * push, yy - droop, z * push);
      c.copy(deep).lerp(light, clamp(t * .9 + rnd() * .15));
      if (t < .18) c.lerp(snow, (.18 - t) / .18 * .85);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }));
    mesh.position.y = y + h / 2; tree.add(mesh); tierMeshes.push(mesh);
  });

  // gold garland spiral
  const pts = []; for (let i = 0; i <= 220; i++) { const u = i / 220, y = .7 + u * 3.1, a = u * Math.PI * 2 * 4.2; const r = treeR(y) * 1.02 + .03; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, .025, 6), new THREE.MeshPhysicalMaterial({ color: "#f3cf86", metalness: .9, roughness: .25 })));

  // twinkling fairy lights
  const NL = 90;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.045, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), NL);
  const lightCols = ["#fff2b3", "#ffffff", "#ffb3d9", "#b3e5ff", "#ffd27a"].map((h) => new THREE.Color(h));
  const bulbBase = [], glowTex = glowTexture("rgba(255,255,255,1)", "rgba(255,200,230,.5)"), glows = [];
  for (let i = 0; i < NL; i++) {
    const u = i / NL, y = .75 + u * 3.05, a = u * Math.PI * 2 * 4.2 + .25; const r = treeR(y) * 1.02 + .06;
    const pos = new THREE.Vector3(Math.cos(a) * r, y - .03, Math.sin(a) * r);
    m4.makeTranslation(pos.x, pos.y, pos.z); bulbs.setMatrixAt(i, m4);
    const c = lightCols[i % lightCols.length]; bulbs.setColorAt(i, c); bulbBase.push({ c, ph: rnd() * 6.28, sp: 1.5 + rnd() * 2.5 });
    if (i % 2 === 0) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7 })); s.position.copy(pos); s.scale.setScalar(.38); tree.add(s); glows.push({ s, i }); }
  }
  tree.add(bulbs);

  // golden star
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .13 : .32; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? shape.lineTo(x, y) : shape.moveTo(x, y); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 }),
    new THREE.MeshPhysicalMaterial({ color: "#ffd77a", emissive: "#ffb43a", emissiveIntensity: .6, metalness: .7, roughness: .25 }));
  star.geometry.center(); star.position.y = TREE_H + .18; tree.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,240,190,1)", "rgba(255,190,120,.45)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  starGlow.position.copy(star.position); starGlow.scale.setScalar(1.6); tree.add(starGlow);

  // presents
  [[-1.2, .9, "#ff8fbf", "#ffffff"], [1.15, .7, "#ffffff", "#e8559a"], [.35, .55, "#c86fb0", "#ffd77a"], [-.4, .45, "#ffd3e4", "#e8559a"]].forEach(([x, s, c1, c2], i) => {
    const g = new THREE.Group(); g.position.set(x, s / 2, 1.1 + (i % 2) * .5); g.rotation.y = rnd() - .5;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: c1, roughness: .6 })));
    const rib = new THREE.MeshStandardMaterial({ color: c2, roughness: .35 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * .16), rib));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s * .16, s * 1.02, s * 1.02), rib));
    [-1, 1].forEach((d) => { const l = new THREE.Mesh(new THREE.TorusGeometry(s * .16, s * .05, 8, 20), rib); l.position.set(d * s * .14, s / 2 + s * .08, 0); l.rotation.z = d * .5; g.add(l); });
    scene.add(g);
  });

  // ---------- photo ornaments: closed golden balls until tapped ----------
  const loader = new THREE.TextureLoader();
  const pickables = [], orns = [];
  const N = Math.max(1, photos.length);
  const sparkleTex = glowTexture("rgba(255,255,240,1)", "rgba(255,215,120,.6)");
  photos.forEach((ph, i) => {
    const u = N === 1 ? .5 : i / (N - 1);
    const y = 3.45 - u * 2.55, a = i * 2.39996 + .6;
    const r = treeR(y) * 1.03 + .26;
    const o = new THREE.Group(); o.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    o.lookAt(o.position.x * 3, y, o.position.z * 3);
    const R = .34;
    const goldMat = new THREE.MeshPhysicalMaterial({ color: "#f5c75a", metalness: .8, roughness: .18, clearcoat: 1, clearcoatRoughness: .1, emissive: "#ff9d2e", emissiveIntensity: .25 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 22), goldMat); ball.scale.z = .72; o.add(ball);
    const band = new THREE.Mesh(new THREE.TorusGeometry(R * .99, .022, 8, 48), new THREE.MeshPhysicalMaterial({ color: "#e8559a", metalness: .3, roughness: .3 }));
    band.rotation.x = Math.PI / 2; band.scale.y = .72; o.add(band);
    // little white heart on the closed front
    const hs = new THREE.Shape(); hs.moveTo(0, -.09); hs.bezierCurveTo(-.15, .02, -.07, .12, 0, .05); hs.bezierCurveTo(.07, .12, .15, .02, 0, -.09);
    const heart = new THREE.Mesh(new THREE.ShapeGeometry(hs), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, transparent: true }));
    heart.position.z = R * .73; o.add(heart);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6 })); halo.scale.setScalar(1.15); o.add(halo);
    // the photo face — hidden until opened
    const frame = new THREE.Mesh(new THREE.TorusGeometry(R * .8, .032, 10, 40), new THREE.MeshPhysicalMaterial({ color: "#ffd77a", metalness: .9, roughness: .2 }));
    frame.position.z = R * .74; frame.visible = false; o.add(frame);
    const photoMat = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, transparent: true, opacity: 0 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(R * .78, 40), photoMat); face.position.z = R * .76; face.visible = false; o.add(face);
    if (ph.src) loader.load(ph.src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace; const ar = tex.image.width / tex.image.height;
      if (ar > 1) { tex.repeat.set(1 / ar, 1); tex.offset.set((1 - 1 / ar) / 2, 0); } else { tex.repeat.set(1, ar); tex.offset.set(0, (1 - ar) / 2); }
      photoMat.map = tex; photoMat.needsUpdate = true;
    });
    const capMat = new THREE.MeshPhysicalMaterial({ color: "#ffd77a", metalness: .9, roughness: .25 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .07, 12), capMat); cap.position.y = R + .02; o.add(cap);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(.04, .008, 6, 16), capMat); hook.position.y = R + .08; o.add(hook);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .22), new THREE.MeshBasicMaterial({ color: "#f3cf86" })); string.position.y = R + .2; o.add(string);
    [ball, band, heart, halo].forEach((m) => { m.userData.idx = i; pickables.push(m); });
    o.userData = { base: o.position.clone(), ph: rnd() * 6.28 };
    o.scale.setScalar(.001); tree.add(o);
    orns.push({ o, ball, face, frame, heart, halo, goldMat, opened: false, spin: 0, pop: 0 });
  });

  // sparkle burst
  const bursts = Array.from({ length: 60 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(.13); scene.add(s); s.userData = { life: 0, v: new THREE.Vector3() }; return s; });
  let bI = 0;
  const sparkAt = (p, n = 26) => { for (let k = 0; k < n; k++) { const s = bursts[bI++ % bursts.length]; s.position.copy(p); s.userData.life = .9; s.userData.v.set((Math.random() - .5) * 2.4, Math.random() * 2 + .3, (Math.random() - .5) * 2.4); } };

  // falling snow
  const SN = 400, snowPos = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) { snowPos[i * 3] = (rnd() - .5) * 12; snowPos[i * 3 + 1] = rnd() * 8; snowPos[i * 3 + 2] = (rnd() - .5) * 12; }
  const snowG = new THREE.BufferGeometry(); snowG.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  scene.add(new THREE.Points(snowG, new THREE.PointsMaterial({ size: .09, map: glowTexture("#ffffff", "rgba(255,255,255,.6)"), transparent: true, depthWrite: false })));

  // ---------- interaction ----------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, hover = -1, shake = 0, flash = 0;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hitO = ray.intersectObjects(pickables, false)[0]; if (hitO) return { orn: hitO.object.userData.idx };
    const hitT = ray.intersectObjects(tierMeshes, false)[0]; return hitT ? { tree: hitT.point } : null;
  };
  canvas.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
    const h = pick(e); if (!h) return;
    if (h.orn !== undefined) {
      const O = orns[h.orn]; O.spin = 1; O.pop = 1;
      sparkAt(O.o.getWorldPosition(new THREE.Vector3()));
      if (!O.opened) { O.opened = true; setTimeout(() => { O.face.visible = O.frame.visible = true; O.heart.visible = false; O.goldMat.emissiveIntensity = .05; }, 450); }
      setTimeout(() => onPick && onPick(h.orn), 650);
    } else { shake = 1; flash = 1; sparkAt(h.tree, 14); } // tap the tree: it wiggles and the lights flash
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const h = pick(e); hover = h && h.orn !== undefined ? h.orn : -1; canvas.style.cursor = hover >= 0 ? "pointer" : "grab"; });

  // ---------- loop ----------
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(canvas); resize();
  renderer.compile(scene, camera);
  let visible = false, started = false, elapsed = 0;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (es[0].intersectionRatio > .5) started = true; }, { threshold: [0, .5] }).observe(canvas);
  const clock = new THREE.Clock(), tmpC = new THREE.Color();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 1 / 30); if (!visible) return;
    const now = performance.now() / 1000;
    if (started) elapsed += dt;
    orns.forEach((O, i) => {
      const p = clamp((elapsed - .3 - i * .22) / .5);
      const s = Math.max(.001, easeBack(p)) * (hover === i ? 1.22 : 1) * (1 + O.pop * .35);
      O.o.scale.setScalar(O.o.scale.x + (s - O.o.scale.x) * .3);
      O.o.position.y = O.o.userData.base.y + Math.sin(now * 1.6 + O.o.userData.ph) * .02;
      O.o.rotation.z = Math.sin(now * 1.2 + O.o.userData.ph) * .05;
      O.spin = Math.max(0, O.spin - dt * 1.6); O.pop = Math.max(0, O.pop - dt * 2.5);
      O.o.rotation.y = O.spin * Math.PI * 4;
      O.halo.material.opacity = O.opened ? .15 : .4 + .35 * Math.sin(now * 3 + i);
      O.halo.scale.setScalar(O.opened ? .9 : 1.1 + .2 * Math.sin(now * 3 + i));
      if (!O.opened) O.goldMat.emissiveIntensity = .25 + .2 * Math.sin(now * 3 + i);
      if (O.face.visible) O.face.material.opacity = Math.min(1, O.face.material.opacity + dt * 2.5);
    });
    flash = Math.max(0, flash - dt * 1.5); shake = Math.max(0, shake - dt * 1.8);
    tree.rotation.z = Math.sin(now * 28) * .02 * shake; tree.rotation.x = Math.cos(now * 23) * .012 * shake;
    bulbBase.forEach((b, i) => { const k = .45 + .55 * Math.max(0, Math.sin(now * b.sp + b.ph)); bulbs.setColorAt(i, tmpC.copy(b.c).multiplyScalar(.35 + k * .9 + flash * 1.2)); });
    bulbs.instanceColor.needsUpdate = true;
    glows.forEach(({ s, i }) => (s.material.opacity = .25 + .6 * Math.max(0, Math.sin(now * bulbBase[i].sp + bulbBase[i].ph)) + flash * .5));
    star.rotation.y = now * .8; starGlow.material.opacity = .75 + Math.sin(now * 2) * .2;
    bursts.forEach((s) => { const d = s.userData; if (d.life > 0) { d.life -= dt; d.v.y -= dt * 3; s.position.addScaledVector(d.v, dt); s.material.opacity = clamp(d.life / .9); } else s.material.opacity = 0; });
    const sp = snowG.attributes.position.array;
    for (let i = 0; i < SN; i++) { sp[i * 3 + 1] -= dt * (.35 + (i % 7) * .05); sp[i * 3] += Math.sin(now + i) * .002; if (sp[i * 3 + 1] < 0) sp[i * 3 + 1] = 8; }
    snowG.attributes.position.needsUpdate = true;
    controls.autoRotate = hover < 0; controls.update(); renderer.render(scene, camera);
  })();
  return {};
}

window.Tree3D = { create };
window.dispatchEvent(new Event("tree3d-ready"));
