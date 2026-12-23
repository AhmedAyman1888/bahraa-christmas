// 3D wish lantern — she writes a wish, it appears on the paper, the flame lights and it floats up into the night sky.
import * as THREE from "three";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
let seed = 21; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function glowTexture(inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(.25, outer); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean), lines = []; let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}

function create(canvas, { name = "" } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 200);
  const CAM = new THREE.Vector3(0, 1.3, 7.4);
  camera.position.copy(CAM); camera.lookAt(0, 1, 0);

  scene.add(new THREE.HemisphereLight("#b9a7ff", "#3a1030", .9));
  const moonLight = new THREE.DirectionalLight("#ffd9ec", .9); moonLight.position.set(-3, 5, 4); scene.add(moonLight);

  // ---------- real night sky ----------
  seed = 21;
  const skyU = { uTime: { value: 0 } };
  const NOISE = `
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z); }
    float fbm(vec3 p){ float v = 0.0, a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= .5; } return v; }`;
  // Milky Way runs diagonally across the sky
  const BAND = new THREE.Vector3(.75, .55, .1).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(95, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...skyU, uBand: { value: BAND } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uBand; ${NOISE}
      void main(){
        float h = vDir.y;
        vec3 horizon = vec3(.20,.08,.22), mid = vec3(.035,.040,.12), zenith = vec3(.006,.008,.028);
        vec3 col = mix(horizon, mid, smoothstep(-.08, .30, h));
        col = mix(col, zenith, smoothstep(.25, .95, h));
        // milky way: soft glowing band with dark dust lanes
        float d = dot(vDir, uBand);
        float band = exp(-d * d * 22.0);
        float cloud = fbm(vDir * 5.0 + 1.7);
        float dust = smoothstep(.50, .78, fbm(vDir * 11.0 + 7.3));
        col += band * (.04 + .34 * cloud * cloud) * vec3(.72, .70, 1.0);
        col += band * band * .10 * vec3(1.0, .82, .9);
        col -= band * dust * .09;
        // faint airglow / city glow at the horizon (pink, romantic)
        col += vec3(.50, .15, .34) * exp(-max(h + .02, 0.0) * 10.0) * .30;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`
  }));
  scene.add(sky);

  // thousands of stars, more of them inside the Milky Way, twinkling at their own pace
  const N_STARS = 9000;
  const sp = new Float32Array(N_STARS * 3), ss = new Float32Array(N_STARS), sc = new Float32Array(N_STARS * 3), sph = new Float32Array(N_STARS);
  const tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
  const palette = ["#ffffff", "#cfe0ff", "#aac4ff", "#fff1d6", "#ffd9b0", "#ffe9f3"];
  for (let i = 0; i < N_STARS; i++) {
    let v;
    if (i < N_STARS * .4) { // in the band
      const a = rnd() * Math.PI * 2, off = (rnd() - .5) * (rnd() * .5);
      const t1 = new THREE.Vector3(-BAND.z, 0, BAND.x).normalize(), t2 = new THREE.Vector3().crossVectors(BAND, t1);
      v = t1.clone().multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a)).addScaledVector(BAND, off).normalize();
    } else { v = tmpV.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().clone(); }
    if (v.y < -.12) v.y = -v.y;
    v.multiplyScalar(90);
    sp.set([v.x, v.y, v.z], i * 3);
    const big = Math.pow(rnd(), 9);
    ss[i] = 1.6 + rnd() * 2.2 + big * 10;
    tmpC.set(palette[Math.floor(rnd() * palette.length)]); sc.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    sph[i] = rnd() * 100;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  sg.setAttribute("size", new THREE.BufferAttribute(ss, 1));
  sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  sg.setAttribute("phase", new THREE.BufferAttribute(sph, 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: { ...skyU, uPR: { value: Math.min(2, devicePixelRatio || 1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute float phase; attribute vec3 color; uniform float uTime; uniform float uPR; varying vec3 vC; varying float vA;
      void main(){ vC = color; float tw = .62 + .38 * sin(uTime * (1.2 + fract(phase) * 2.6) + phase);
        vA = tw * smoothstep(-.10, .12, normalize(position).y);
        gl_PointSize = size * uPR * (.8 + .2 * tw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){ vec2 p = gl_PointCoord - .5; float r = length(p);
        float core = smoothstep(.5, .0, r); float glow = exp(-r * r * 30.0);
        float spike = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 2.2) + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
        float a = (glow * 1.1 + core * .45 + spike * .3) * vA; if (a < .01) discard;
        gl_FragColor = vec4(vC * a, a); }`
  }));
  scene.add(stars);

  // the moon, with a soft halo
  const mc = document.createElement("canvas"); mc.width = mc.height = 256; const mx = mc.getContext("2d");
  const mg = mx.createRadialGradient(110, 108, 10, 128, 128, 120); mg.addColorStop(0, "#fffaf0"); mg.addColorStop(.85, "#f3e6d6"); mg.addColorStop(1, "#d9c9b8");
  mx.fillStyle = mg; mx.beginPath(); mx.arc(128, 128, 120, 0, 7); mx.fill();
  for (let i = 0; i < 26; i++) { const x = 40 + rnd() * 176, y = 40 + rnd() * 176, r = 5 + rnd() * 22; if (Math.hypot(x - 128, y - 128) + r > 118) continue; mx.fillStyle = `rgba(150,135,125,${.10 + rnd() * .16})`; mx.beginPath(); mx.arc(x, y, r, 0, 7); mx.fill(); }
  const moonTex = new THREE.CanvasTexture(mc); moonTex.colorSpace = THREE.SRGBColorSpace;
  const moonDir = new THREE.Vector3(-.42, .36, -.83).normalize().multiplyScalar(85);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, depthWrite: false, fog: false })); moon.position.copy(moonDir); moon.scale.setScalar(5.5); scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,240,230,.55)", "rgba(200,170,255,.18)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  moonGlow.position.copy(moonDir).multiplyScalar(.99); moonGlow.scale.setScalar(34); scene.add(moonGlow);

  // hills on the horizon (two layers for depth)
  function hills(z, y, color, amp, seedOff) {
    const s = new THREE.Shape(); s.moveTo(-140, -40);
    for (let x = -140; x <= 140; x += 2) s.lineTo(x, y + Math.sin(x * .045 + seedOff) * amp + Math.sin(x * .13 + seedOff * 2) * amp * .35 + Math.sin(x * .31) * amp * .12);
    s.lineTo(140, -40); s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, fog: false })); m.position.z = z; scene.add(m); return m;
  }
  hills(-60, -19, "#0c0719", 3.6, 1.3);
  hills(-30, -11.2, "#05030b", 1.8, 4.1);

  // shooting stars
  const streakC = document.createElement("canvas"); streakC.width = 256; streakC.height = 8; const stx = streakC.getContext("2d");
  const sgd = stx.createLinearGradient(0, 0, 256, 0); sgd.addColorStop(0, "rgba(255,255,255,0)"); sgd.addColorStop(.85, "rgba(255,240,250,.9)"); sgd.addColorStop(1, "rgba(255,255,255,1)");
  stx.fillStyle = sgd; stx.fillRect(0, 2, 256, 4);
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(9, .12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(streakC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  scene.add(streak);
  let shoot = { t: -1, next: 2.5, from: new THREE.Vector3(), dir: new THREE.Vector3() };

  // distant lanterns drifting up
  const farTex = glowTexture("rgba(255,236,200,1)", "rgba(255,140,120,.55)");
  const far = [];
  for (let i = 0; i < 34; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: farTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: i % 3 ? "#ffb08a" : "#ff8fc0" }));
    s.position.set((rnd() - .5) * 40, rnd() * 26 - 6, -12 - rnd() * 30); s.userData.v = .25 + rnd() * .35; s.userData.ph = rnd() * 6;
    const k = .7 + rnd() * .9; s.scale.set(k, k * 1.25, 1); scene.add(s); far.push(s);
  }

  // ---------- the lantern ----------
  const lantern = new THREE.Group(); scene.add(lantern);
  const prof = [[.5, 0], [.6, .25], [.7, .65], [.77, 1.05], [.77, 1.3], [.68, 1.55], [.48, 1.74], [.24, 1.83], [0, 1.86]].map(([x, y]) => new THREE.Vector2(x, y));

  const tc = document.createElement("canvas"); tc.width = 1024; tc.height = 512; const tx = tc.getContext("2d");
  const paperTex = new THREE.CanvasTexture(tc); paperTex.colorSpace = THREE.SRGBColorSpace;
  paperTex.wrapS = THREE.RepeatWrapping; paperTex.anisotropy = 4;
  function drawPaper(wish) {
    tx.fillStyle = "#ffe6ee"; tx.fillRect(0, 0, 1024, 512);
    tx.strokeStyle = "rgba(214,80,130,.18)"; tx.lineWidth = 3;
    for (let x = 0; x < 1024; x += 64) { tx.beginPath(); tx.moveTo(x, 0); tx.lineTo(x, 512); tx.stroke(); }
    // little hearts band near the top
    tx.fillStyle = "rgba(232,85,154,.35)"; tx.font = "28px serif"; tx.textAlign = "center";
    for (let x = 32; x < 1024; x += 64) tx.fillText("♥", x, 110);
    if (wish) {
      tx.fillStyle = "#b0245f"; tx.direction = "rtl"; tx.textBaseline = "middle";
      tx.font = "700 40px Cairo, sans-serif";
      const lines = wrapLines(tx, wish, 300).slice(0, 4);
      const y0 = 300 - (lines.length - 1) * 26;
      lines.forEach((l, i) => tx.fillText(l, 512, y0 + i * 52));
      tx.font = "700 30px 'Aref Ruqaa', serif"; tx.fillStyle = "#d6337a"; tx.fillText("— " + name + " 🎀", 512, 430);
    } else {
      tx.fillStyle = "rgba(214,51,122,.55)"; tx.direction = "rtl"; tx.textBaseline = "middle";
      tx.font = "700 46px 'Aref Ruqaa', serif"; tx.fillText("2027 ✨", 512, 300);
    }
    paperTex.needsUpdate = true;
  }
  drawPaper(""); document.fonts && document.fonts.ready.then(() => { if (state === "idle") drawPaper(""); });

  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, emissiveMap: paperTex, emissive: new THREE.Color("#ffb070"), emissiveIntensity: .08, side: THREE.DoubleSide, transparent: true, opacity: .96, roughness: .9 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), paperMat);
  body.rotation.y = Math.PI; lantern.add(body);
  // bamboo ring + wires + fuel cell
  const wireMat = new THREE.MeshStandardMaterial({ color: "#7a4a35", roughness: .8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .022, 8, 48), wireMat); ring.rotation.x = Math.PI / 2; lantern.add(ring);
  for (let i = 0; i < 2; i++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1), wireMat); w.rotation.z = Math.PI / 2; w.rotation.y = i * Math.PI / 2; lantern.add(w); }
  const fuel = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .05, 16), new THREE.MeshStandardMaterial({ color: "#f3e3c8" })); lantern.add(fuel);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0 }));
  flame.scale.set(1, 1.8, 1); flame.position.y = .12; lantern.add(flame);
  const inner = new THREE.PointLight("#ffab70", 0, 6, 1.5); inner.position.y = .7; lantern.add(inner);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("rgba(255,220,180,1)", "rgba(255,120,150,.45)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.scale.set(4.2, 4.8, 1); halo.position.y = .9; lantern.add(halo);

  // sparks that trail behind while it rises
  const sparkTex = glowTexture("#fff3d6", "rgba(255,160,120,.7)");
  const sparks = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(.12); scene.add(s); s.userData.life = 0; return s; });
  let sparkI = 0;

  // ---------- state ----------
  let state = "idle", t0 = 0, onDone = null, lit = 0;
  function setLit(v) {
    lit = v;
    paperMat.emissiveIntensity = .08 + v * 1.9;
    inner.intensity = v * 9; flame.material.opacity = v; halo.material.opacity = v * .85;
  }
  function launch(wish, done) {
    if (state !== "idle") return false;
    drawPaper(wish); onDone = done; state = "launching"; t0 = performance.now(); return true;
  }
  function reset() {
    state = "appearing"; t0 = performance.now(); drawPaper(""); setLit(0);
    lantern.position.set(0, -.2, 0); lantern.rotation.set(0, 0, 0); lantern.scale.setScalar(.001); paperMat.opacity = .96;
  }

  function update(now, dt) {
    const t = (now - t0) / 1000;
    // background life
    far.forEach((s) => { s.position.y += s.userData.v * dt; s.position.x += Math.sin(now / 1500 + s.userData.ph) * .003; s.material.opacity = .65 + Math.sin(now / 300 + s.userData.ph) * .15; if (s.position.y > 22) s.position.y = -8; });
    skyU.uTime.value = now / 1000;
    // a shooting star every few seconds
    shoot.next -= dt;
    if (shoot.next <= 0 && shoot.t < 0) {
      shoot.t = 0; shoot.next = 4 + Math.random() * 5;
      shoot.from.set((Math.random() - .3) * 50, 18 + Math.random() * 14, -55);
      shoot.dir.set(-(.6 + Math.random() * .5), -(.35 + Math.random() * .3), 0).normalize();
      streak.rotation.z = Math.atan2(shoot.dir.y, shoot.dir.x);
    }
    if (shoot.t >= 0) {
      shoot.t += dt; const u = shoot.t / .9;
      streak.position.copy(shoot.from).addScaledVector(shoot.dir, u * 26);
      streak.material.opacity = Math.sin(Math.min(1, u) * Math.PI) * .95;
      if (u >= 1) { shoot.t = -1; streak.material.opacity = 0; }
    }
    sparks.forEach((s) => { if (s.userData.life > 0) { s.userData.life -= dt; s.position.y -= dt * .25; s.position.x += s.userData.vx * dt; s.material.opacity = clamp(s.userData.life / 1.4) * .9; } });

    if (state === "idle") {
      lantern.position.y = Math.sin(now / 1200) * .06; lantern.rotation.y = Math.sin(now / 2500) * .12;
      camera.position.copy(CAM); camera.lookAt(0, 1, 0);
    } else if (state === "appearing") {
      const u = easeOut(clamp(t / .8)); lantern.scale.setScalar(Math.max(.001, u)); lantern.position.y = -.2 + u * .2;
      camera.position.copy(CAM); camera.lookAt(0, 1, 0);
      if (t > .8) state = "idle";
    } else if (state === "launching") {
      // 1) light up with a flicker
      const ign = clamp(t / 1.3); setLit(ign * (0.85 + Math.sin(now / 45) * .08 + Math.sin(now / 97) * .07));
      flame.scale.set(1, 1.6 + Math.sin(now / 60) * .3, 1);
      // 2) rise and drift away
      const r = Math.max(0, t - 1.3);
      lantern.position.set(Math.sin(r * .9) * .35 * Math.min(1, r), Math.pow(r, 1.55) * .85, -r * 1.6);
      lantern.rotation.y = r * .35; lantern.rotation.z = Math.sin(r * 1.3) * .06;
      camera.position.set(0, CAM.y + Math.min(r, 4) * .35, CAM.z); camera.lookAt(lantern.position.x * .5, 1 + lantern.position.y * .55, lantern.position.z * .4);
      if (r > 0 && Math.random() < .5) {
        const s = sparks[sparkI++ % sparks.length]; s.userData.life = 1.4; s.userData.vx = (Math.random() - .5) * .3;
        s.position.set(lantern.position.x + (Math.random() - .5) * .2, lantern.position.y + .05, lantern.position.z);
      }
      // 3) shrink into a far-away star
      const fade = clamp((r - 6.5) / 1.8); paperMat.opacity = .96 * (1 - fade); halo.material.opacity = (1 - fade * .3) * .85 * lit; flame.material.opacity = 1 - fade;
      if (r > 8.6) { state = "gone"; lantern.scale.setScalar(.001); onDone && onDone(); }
    } else if (state === "gone") {
      camera.position.lerp(CAM, .03); camera.lookAt(0, 1, 0);
    }
  }

  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(canvas); resize();
  setLit(1); renderer.compile(scene, camera); renderer.render(scene, camera); setLit(0);
  let visible = true; new IntersectionObserver((es) => (visible = es[0].isIntersecting)).observe(canvas);
  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 1 / 30);
    if (!visible) { t0 += dt * 1000; return; } // pause the timeline while off screen
    update(performance.now(), dt); renderer.render(scene, camera);
  })();
  return { launch, reset, get state() { return state; } };
}

window.Lantern3D = { create };
window.dispatchEvent(new Event("lantern3d-ready"));
