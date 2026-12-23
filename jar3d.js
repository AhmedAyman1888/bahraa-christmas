// 3D "reasons" jar — tap it: the lid pops, a rolled slip rises out, flies to you and unrolls.
import * as THREE from "three";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const PASTELS = ["#ffc2d6", "#fff1c1", "#d6f5e3", "#d9e8ff", "#f3d9ff", "#ffe0c7", "#ffd6f0"];

function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/), lines = []; let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}

function create(canvas, { reasons, title = "بحبك عشان…", onReveal, taken = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
  camera.position.set(0, 1.5, 6.4); camera.lookAt(0, .75, 0);

  scene.add(new THREE.HemisphereLight("#fff4f8", "#d67aa2", 1.5));
  const key = new THREE.DirectionalLight("#ffffff", 2.4); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight("#ffb3d1", 1.4); rim.position.set(-4, 3, -3); scene.add(rim);

  const jar = new THREE.Group(); scene.add(jar);

  // glass body (lathe)
  const prof = [];
  const R = 1.0, H = 1.9;
  prof.push(new THREE.Vector2(0, 0));
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; prof.push(new THREE.Vector2(R - .18 + Math.sin(a) * .18, .18 - Math.cos(a) * .18)); }
  prof.push(new THREE.Vector2(R, H - .35));
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; prof.push(new THREE.Vector2(R - Math.sin(a) * .26, H - .35 + Math.sin(a) * .25)); }
  prof.push(new THREE.Vector2(R - .26, H + .05));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), new THREE.MeshPhysicalMaterial({
    color: "#ffffff", transparent: true, opacity: .22, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide, depthWrite: false
  }));
  glass.renderOrder = 2; jar.add(glass);
  // glass highlight strip
  const shine = new THREE.Mesh(new THREE.PlaneGeometry(.09, 1.2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: .45, depthWrite: false }));
  shine.position.set(.55, .95, .82); shine.rotation.y = .6; shine.renderOrder = 3; jar.add(shine);

  // label
  const lc = document.createElement("canvas"); lc.width = 512; lc.height = 200; const lx = lc.getContext("2d");
  const labelTex = new THREE.CanvasTexture(lc); labelTex.colorSpace = THREE.SRGBColorSpace;
  const drawLabel = () => {
    lx.clearRect(0, 0, 512, 200);
    lx.fillStyle = "#fffafc"; lx.strokeStyle = "#ff7eb3"; lx.lineWidth = 8;
    lx.beginPath(); lx.roundRect(10, 10, 492, 180, 60); lx.fill(); lx.stroke();
    lx.fillStyle = "#d6337a"; lx.textAlign = "center"; lx.textBaseline = "middle"; lx.direction = "rtl";
    lx.font = "700 72px 'Aref Ruqaa', serif"; lx.fillText(title + " 🎀", 256, 104);
    labelTex.needsUpdate = true;
  };
  drawLabel(); document.fonts && document.fonts.ready.then(drawLabel);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(R + .012, R + .012, .55, 48, 1, true, -.75, 1.5),
    new THREE.MeshStandardMaterial({ map: labelTex, transparent: true, side: THREE.FrontSide, roughness: .8 }));
  label.position.y = .95; label.renderOrder = 4; jar.add(label);

  // lid + bow
  const lid = new THREE.Group(); lid.position.y = H + .05; jar.add(lid);
  const lidMat = new THREE.MeshPhysicalMaterial({ color: "#ff8fbf", roughness: .35, clearcoat: .6 });
  const lidBody = new THREE.Mesh(new THREE.CylinderGeometry(R - .2, R - .2, .26, 48), lidMat); lidBody.position.y = .13; lid.add(lidBody);
  const lidRim = new THREE.Mesh(new THREE.TorusGeometry(R - .2, .05, 10, 48), lidMat); lidRim.rotation.x = Math.PI / 2; lidRim.position.y = .26; lid.add(lidRim);
  const satin = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: .3, sheen: 1, sheenColor: new THREE.Color("#ffd1e4"), clearcoat: .5 });
  [-1, 1].forEach((s) => {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(.22, .06, 10, 32), satin);
    loop.scale.set(1.2, .65, .5); loop.position.set(s * .25, .34, 0); loop.rotation.z = s * .4; lid.add(loop);
  });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), satin); knot.position.y = .32; lid.add(knot);

  // slips inside
  seed = 5;
  const slipGeo = new THREE.CylinderGeometry(.09, .09, .62, 16);
  const slips = [];
  const N = reasons.length;
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(slipGeo, new THREE.MeshStandardMaterial({ color: PASTELS[i % PASTELS.length], roughness: .7 }));
    const a = i * 1.05 + rnd() * .4, r = .2 + rnd() * .38, layer = Math.floor(i / 4);
    m.position.set(Math.cos(a) * r, .14 + layer * .14 + rnd() * .08, Math.sin(a) * r);
    m.rotation.set(Math.PI / 2 + (rnd() - .5) * .8, rnd() * 3, (rnd() - .5) * .8);
    m.userData.home = { p: m.position.clone(), r: m.rotation.clone() };
    jar.add(m); slips.push(m);
  }

  // the unrolled paper
  const pc = document.createElement("canvas"); pc.width = 1024; pc.height = 620; const px = pc.getContext("2d");
  const paperTex = new THREE.CanvasTexture(pc); paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.anisotropy = 4;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.27, 24, 1), new THREE.MeshBasicMaterial({ map: paperTex, side: THREE.DoubleSide, toneMapped: false }));
  paper.visible = false; scene.add(paper);
  const paperBase = paper.geometry.attributes.position.array.slice();
  function drawPaper(text, color, idx, total) {
    px.clearRect(0, 0, 1024, 620);
    px.fillStyle = color; px.fillRect(0, 0, 1024, 620);
    px.fillStyle = "rgba(255,255,255,.55)"; px.fillRect(28, 28, 968, 564);
    px.strokeStyle = "rgba(214,51,122,.25)"; px.lineWidth = 2;
    for (let y = 150; y < 560; y += 70) { px.beginPath(); px.moveTo(70, y); px.lineTo(954, y); px.stroke(); }
    px.fillStyle = "#d6337a"; px.textAlign = "center"; px.direction = "rtl"; px.textBaseline = "middle";
    px.font = "700 54px 'Aref Ruqaa', serif"; px.fillText("بحبك عشان… 🎀", 512, 95);
    px.fillStyle = "#5b2342"; px.font = "700 50px Cairo, sans-serif";
    const lines = wrapLines(px, text, 860).slice(0, 5);
    const y0 = 330 - (lines.length - 1) * 38;
    lines.forEach((l, i) => px.fillText(l, 512, y0 + i * 76));
    px.fillStyle = "#c27a9c"; px.font = "600 30px Cairo, sans-serif"; px.fillText(`${idx} / ${total}`, 512, 565);
    paperTex.needsUpdate = true;
  }
  function setUnroll(t) { // t: 0 rolled -> 1 flat ; curls the left part into a roll
    const a = paper.geometry.attributes.position.array;
    const W = 2.1, rollR = .09;
    for (let i = 0; i < a.length; i += 3) {
      const x0 = paperBase[i], u = (x0 + W / 2) / W; // 0..1 left->right
      const flatUntil = t; // portion of paper that is flat (from right)
      const d = (1 - u) - flatUntil;
      if (d <= 0) { a[i] = x0; a[i + 2] = 0; }
      else { const ang = d * W / rollR, cx = W / 2 - flatUntil * W; a[i] = cx - Math.sin(ang) * rollR; a[i + 2] = rollR - Math.cos(ang) * rollR; }
    }
    paper.geometry.attributes.position.needsUpdate = true; paper.geometry.computeVertexNormals();
  }

  // sparkles
  const sc = document.createElement("canvas"); sc.width = sc.height = 64; const sx = sc.getContext("2d");
  const gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "#fff"); gr.addColorStop(.35, "rgba(255,190,220,.8)"); gr.addColorStop(1, "rgba(255,190,220,0)");
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const sp = new Float32Array(160 * 3); for (let i = 0; i < 160; i++) { sp[i * 3] = (rnd() - .5) * 7; sp[i * 3 + 1] = rnd() * 4 - .5; sp[i * 3 + 2] = (rnd() - .5) * 5; }
  const spg = new THREE.BufferGeometry(); spg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const sparkles = new THREE.Points(spg, new THREE.PointsMaterial({ size: .13, map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  scene.add(sparkles);

  // ---------- state machine ----------
  let pool = [], shown = 0, anim = null, state = "idle", current = null, refillDone = null;
  // in order: first reason comes out first; already-taken slips are gone
  taken = Math.min(taken, reasons.length);
  pool = reasons.map((_, i) => i).slice(taken).reverse(); shown = taken;
  slips.slice(reasons.length - taken).forEach((s) => (s.visible = false));
  const PAPER_POS = new THREE.Vector3(0, 1.35, 2.7);

  function pull() {
    if (!pool.length) { onReveal && onReveal(null); return; }
    const idx = pool.pop(); shown++;
    // pick the highest visible slip
    const s = slips.filter((x) => x.visible).sort((a, b) => b.position.y - a.position.y)[0];
    current = { s, idx, from: s.position.clone(), fromR: s.rotation.clone(), color: s.material.color.getStyle() };
    drawPaper(reasons[idx], "#" + s.material.color.getHexString(), shown, reasons.length);
    state = "pulling"; anim = performance.now();
  }
  function dismiss() { state = "leaving"; anim = performance.now(); }
  canvas.addEventListener("click", () => {
    if (state === "idle") pull();
    else if (state === "shown") dismiss();
  });

  const tmp = new THREE.Vector3(), worldTop = new THREE.Vector3(0, H + .9, 0);
  function update(now) {
    const t = anim ? (now - anim) / 1000 : 0;
    // idle sway
    jar.rotation.y = Math.sin(now / 2600) * .25;
    jar.position.y = Math.sin(now / 1400) * .03;
    if (state === "pulling") {
      const lidT = clamp(t / .35), lidBack = clamp((t - 1.4) / .4);
      lid.position.y = H + .05 + easeOut(lidT) * .55 - easeInOut(lidBack) * .55;
      lid.rotation.z = easeOut(lidT) * .55 - easeInOut(lidBack) * .55;
      lid.position.x = easeOut(lidT) * .45 - easeInOut(lidBack) * .45;
      const s = current.s;
      // rise out of the jar (in jar space), then fly to the camera (world)
      const rise = easeInOut(clamp((t - .2) / .7));
      if (t < 1.0) {
        s.position.lerpVectors(current.from, new THREE.Vector3(0, H + .7, 0), rise);
        s.rotation.set(lerp(current.fromR.x, 0, rise), current.fromR.y + rise * 4, lerp(current.fromR.z, 0, rise));
      } else {
        const fly = easeInOut(clamp((t - 1.0) / .55));
        jar.localToWorld(tmp.set(0, H + .7, 0));
        s.visible = false;
        paper.visible = true;
        paper.position.lerpVectors(tmp, PAPER_POS, fly);
        paper.rotation.set(0, (1 - fly) * 1.2, (1 - fly) * Math.PI / 2);
        paper.scale.setScalar(lerp(.35, 1, fly));
        setUnroll(0);
        if (t > 1.55) { const u = easeOut(clamp((t - 1.55) / .8)); setUnroll(u); paper.rotation.z = Math.sin(u * Math.PI) * .04; }
        if (t > 2.4) { setUnroll(1); state = "shown"; onReveal && onReveal(current.idx, shown, reasons.length); }
      }
    } else if (state === "shown") {
      paper.position.y = PAPER_POS.y + Math.sin(now / 900) * .03;
      paper.rotation.y = Math.sin(now / 1500) * .06;
    } else if (state === "refilling") {
      const open = easeOut(clamp(t / .35)), close = easeInOut(clamp((t - (.5 + slips.length * .16)) / .4));
      lid.position.y = H + .05 + (open - close) * .6; lid.position.x = (open - close) * .5; lid.rotation.z = (open - close) * .6;
      slips.forEach((s, i) => {
        const u = clamp((t - .3 - i * .16) / .55), h = s.userData.home;
        // fall with a little bounce
        const b = u < 1 ? 1 - easeOut(u) : 0;
        s.position.set(h.p.x, h.p.y + b * 3 + Math.sin(u * Math.PI) * .05, h.p.z);
        s.rotation.set(h.r.x + b * 3, h.r.y + b * 2, h.r.z);
      });
      if (t > .9 + slips.length * .16) { state = "idle"; lid.position.set(0, H + .05, 0); lid.rotation.z = 0; refillDone && refillDone(); }
    } else if (state === "leaving") {
      const u = easeInOut(clamp(t / .7));
      paper.position.set(lerp(0, -3.5, u), PAPER_POS.y + u * 1.2, PAPER_POS.z - u * 1.5);
      paper.rotation.z = u * .8; paper.scale.setScalar(1 - u * .5);
      if (t > .7) { paper.visible = false; state = "idle"; }
    }
    sparkles.rotation.y += .0015;
  }

  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(canvas); resize();
  let visible = true; new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);
  (function loop(now) { requestAnimationFrame(loop); if (!visible) return; update(now || 0); renderer.render(scene, camera); })();
  function refill(done) {
    if (state === "pulling" || state === "refilling") return;
    paper.visible = false;
    pool = reasons.map((_, i) => i).reverse(); shown = 0;
    slips.forEach((s) => { s.visible = true; s.position.copy(s.userData.home.p); s.position.y += 3; s.rotation.copy(s.userData.home.r); });
    refillDone = done; state = "refilling"; anim = performance.now();
  }
  return { pull, refill };
}

window.Jar3D = { create };
window.dispatchEvent(new Event("jar3d-ready"));
