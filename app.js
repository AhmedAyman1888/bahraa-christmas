(() => {
const C = window.CONFIG;
const NAME = C.herDisplayName || C.herName;
const $ = (s) => document.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pad = (n) => String(n).padStart(2, "0");
const SVGNS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

/* ================= SNOW ================= */
const snowCv = $("#snow"), sctx = snowCv.getContext("2d");
let flakes = [];
function sizeSnow() {
  snowCv.width = innerWidth; snowCv.height = innerHeight;
  const n = Math.min(160, Math.floor(innerWidth / 8));
  flakes = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 2.6 + .6, s: Math.random() * .8 + .3, w: Math.random() * 2 * Math.PI, heart: Math.random() < .35 }));
}
function snowLoop() {
  sctx.clearRect(0, 0, snowCv.width, snowCv.height);
  sctx.fillStyle = "#fff";
  for (const f of flakes) {
    f.y += f.s; f.w += .01; f.x += Math.sin(f.w) * .4;
    if (f.y > snowCv.height + 5) { f.y = -5; f.x = Math.random() * snowCv.width; }
    sctx.globalAlpha = .5 + f.r / 6;
    if (f.heart) { sctx.fillStyle = "#ff7eb3"; sctx.font = (f.r * 5 + 6) + "px serif"; sctx.fillText("♥", f.x, f.y); sctx.fillStyle = "#fff"; }
    else { sctx.beginPath(); sctx.arc(f.x, f.y, f.r + .4, 0, 7); sctx.fill(); }
  }
  sctx.globalAlpha = 1;
  requestAnimationFrame(snowLoop);
}
sizeSnow(); snowLoop(); addEventListener("resize", sizeSnow);

/* ================= CONFETTI ================= */
const cfCv = $("#confetti"), cctx = cfCv.getContext("2d");
let confetti = [], cfRunning = false;
function burst(n = 180) {
  cfCv.width = innerWidth; cfCv.height = innerHeight;
  const colors = ["#ff6fa8", "#ffb3d4", "#ffffff", "#e9c37a", "#c86fb0", "#ff3d8b"];
  for (let i = 0; i < n; i++) confetti.push({
    x: innerWidth / 2, y: innerHeight / 2, vx: (Math.random() - .5) * 16, vy: Math.random() * -16 - 4,
    w: Math.random() * 8 + 4, h: Math.random() * 5 + 3, r: Math.random() * 6, vr: (Math.random() - .5) * .4,
    c: colors[i % colors.length], life: 1
  });
  if (!cfRunning) { cfRunning = true; requestAnimationFrame(cfLoop); }
}
function cfLoop() {
  cctx.clearRect(0, 0, cfCv.width, cfCv.height);
  confetti = confetti.filter((p) => p.y < cfCv.height + 20 && p.life > 0);
  for (const p of confetti) {
    p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= .004;
    cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.r); cctx.fillStyle = p.c; cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cctx.restore();
  }
  if (confetti.length) requestAnimationFrame(cfLoop); else { cfRunning = false; cctx.clearRect(0, 0, cfCv.width, cfCv.height); }
}

/* ================= TIME HELPERS ================= */
function tzOffset(date, tz) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(date).forEach((x) => (p[x.type] = x.value));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - date.getTime();
}
function zonedToUtc({ year, month, day, hour = 0, minute = 0 }, tz) {
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  let t = naive;
  for (let i = 0; i < 3; i++) t = naive - tzOffset(new Date(t), tz);
  return t;
}
const UNLOCK = zonedToUtc(C.unlock, C.herTimeZone);
const preview = new URLSearchParams(location.search).get("preview") === C.previewKey;

/* ================= ROUTER ================= */
let loggedIn = false; localStorage.removeItem("xmas_auth");
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("#" + id).classList.add("active");
  scrollTo(0, 0);
}
function route() {
  if (!loggedIn) return show("login"); // name + password are asked every time the site opens
  if (Date.now() < UNLOCK && !preview) return startCountdown();
  show("gift");
}

/* ================= LOGIN ================= */
const norm = (s) => s.trim().toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
let fails = 0;
const wrongMsgs = ["لأ يا قلبي، فكّري تاني 😏", "قريبة… بس لأ 🙈", "متأكدة إنك انتي؟ 🤨", "ركّزي معايا شوية 😂"];
$("#loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = norm($("#nameInput").value), pass = $("#passInput").value.trim();
  const okName = [C.herName, ...(C.nameAliases || [])].some((n) => norm(n) === name);
  const digits = (x) => String(x).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
  const pw = digits(C.password), pd = digits(pass);
  const okPass = pd === pw || (pw.length === 8 && pd === pw.slice(0, 4) + pw.slice(6)) || pass === String(C.password);
  if (okName && okPass) {
    loggedIn = true;
    $("#loginMsg").textContent = `أهلاً يا ${NAME} 🎀`;
    setTimeout(route, 700);
  } else {
    fails++;
    const card = $(".card-login"); card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
    $("#loginMsg").textContent = !okName ? "الاسم ده مش اسمك يا قمر 🤭" : wrongMsgs[(fails - 1) % wrongMsgs.length];
    if (fails >= 2 && C.passwordHint) $("#loginMsg").textContent += " — تلميح: " + C.passwordHint;
  }
});

/* ================= COUNTDOWN ================= */
let cdTimer;
function startCountdown() {
  show("countdown");
  $("#hello").textContent = `أهلاً يا ${NAME} 🎀`;
  const at = new Intl.DateTimeFormat("ar-EG", { timeZone: C.herTimeZone, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(UNLOCK));
  $("#cdNote").textContent = `هيتفتح ${at} بتوقيتك انتي 🎄`;
  const tick = () => {
    const d = UNLOCK - Date.now();
    if (d <= 0) { clearInterval(cdTimer); burst(120); show("gift"); return; }
    const s = Math.floor(d / 1000);
    $("#cdDays").textContent = pad(Math.floor(s / 86400));
    $("#cdHours").textContent = pad(Math.floor(s % 86400 / 3600));
    $("#cdMin").textContent = pad(Math.floor(s % 3600 / 60));
    $("#cdSec").textContent = pad(s % 60);
  };
  tick(); cdTimer = setInterval(tick, 1000);
}

/* ================= GIFT ================= */
const song = $("#song"), musicBtn = $("#musicBtn");
let songOk = !!C.song;
if (C.song) { song.src = C.song; song.volume = .55; song.addEventListener("error", () => { songOk = false; musicBtn.classList.add("hidden"); }); }
function setMusic(on) {
  if (!songOk) return;
  if (on) song.play().then(() => musicBtn.classList.add("on")).catch(() => {});
  else { song.pause(); musicBtn.classList.remove("on"); }
}
musicBtn.addEventListener("click", () => setMusic(song.paused));

$("#giftBox").addEventListener("click", () => {
  const g = $("#giftBox"); if (g.classList.contains("open")) return;
  g.classList.add("open"); burst(220);
  setMusic(true);
  setTimeout(() => { show("main"); burst(160); if (songOk) musicBtn.classList.remove("hidden"); buildMain(); }, 1300);
});

/* ================= MAIN ================= */
let built = false;
function buildMain() {
  if (built) return; built = true;
  $("#heroName").innerHTML = ""; $("#heroName").append(NAME + " "); $("#heroName").append(el("span", "bow-emoji", "🎀"));
  buildCounters(); buildTree(); buildMap(); buildVoice(); buildEnvelopes(); buildJar(); buildQuiz(); buildLantern(); buildLetterAndBouquet();
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll(".reveal").forEach((r) => io.observe(r));
}

/* ---- counters ---- */
function buildCounters() {
  const since = new Date(C.togetherSince).getTime();
  const next = C.nextMeeting ? new Date(C.nextMeeting).getTime() : 0;
  if (next && next > Date.now()) $("#nextMeetWrap").classList.remove("hidden");
  const tick = () => {
    const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
    $("#tgDays").textContent = Math.floor(s / 86400).toLocaleString("en");
    $("#tgHours").textContent = pad(Math.floor(s % 86400 / 3600));
    $("#tgMin").textContent = pad(Math.floor(s % 3600 / 60));
    $("#tgSec").textContent = pad(s % 60);
    if (next) {
      const n = Math.max(0, Math.floor((next - Date.now()) / 1000));
      $("#nmDays").textContent = Math.floor(n / 86400); $("#nmHours").textContent = pad(Math.floor(n % 86400 / 3600)); $("#nmMin").textContent = pad(Math.floor(n % 3600 / 60));
    }
    const fmt = (tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date());
  };
  tick(); setInterval(tick, 1000);
}

/* ---- tree ---- */
let memIdx = 0, MEMS = [];
// finds photos/1.jpg, photos/2.png ... in order (any common extension), stops at the first missing number
const EXTS = ["jpg", "jpeg", "png", "webp", "JPG", "JPEG", "PNG", "heic"];
const tryImg = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(src); im.onerror = no; im.src = src; });
async function findPhotos() {
  const out = [];
  for (let n = 1; n <= 60; n++) {
    let src = null;
    try { src = await Promise.any(EXTS.map((e) => tryImg(`photos/${n}.${e}`))); } catch (e) { break; }
    const m = (C.memories || [])[n - 1] || {};
    out.push({ src, date: m.date || "", caption: m.caption || "" });
  }
  return out;
}
async function buildTree() {
  MEMS = await findPhotos();
  if (!MEMS.length) MEMS = (C.memories || []).map((m) => ({ src: null, date: m.date || "", caption: m.caption || "" }));
  const opened = [];
  const updateCount = () => {
    $("#treeCount").textContent = opened.length >= MEMS.length
      ? `فتحتي كل الذكريات 🎄🤍 (${MEMS.length} من ${MEMS.length})`
      : `فتحتي ${opened.length} من ${MEMS.length} ✨`;
  };
  updateCount();
  const onPick = (i) => {
    if (!opened.includes(i)) { opened.push(i); opened.sort((a, b) => a - b); updateCount(); if (opened.length === MEMS.length) burst(200); }
    openMemory(i);
  };
  const init = () => window.Tree3D.create($("#tree3d"), { photos: MEMS, onPick });
  if (window.Tree3D) init(); else addEventListener("tree3d-ready", init, { once: true });
  // the arrows only move between photos she has already opened — no peeking at the others
  window.__openedMems = opened;
}
function openMemory(i) {
  memIdx = i; const m = MEMS[i];
  const img = $("#pmImg"), fb = $("#pmFallback");
  fb.classList.add("hidden"); img.classList.remove("hidden");
  img.onerror = () => { img.classList.add("hidden"); fb.classList.remove("hidden"); };
  if (m.src) img.src = m.src; else img.onerror();
  $("#pmDate").textContent = m.date || ""; $("#pmCap").textContent = m.caption || "";
  const op = window.__openedMems || [];
  $("#pmIdx").textContent = `فتحتي ${op.length} من ${MEMS.length}`;
  $("#photoModal").classList.remove("hidden");
}

/* ---- modals ---- */
document.querySelectorAll(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m || e.target.hasAttribute("data-close")) m.classList.add("hidden"); }));
addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden"));
});

/* ---- map ---- */
function buildMap() {
  const m = $("#map"), W = 600, H = 340;
  const toRad = (d) => d * Math.PI / 180;
  const a = C.me, b = C.her;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const km = Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
  // count-up
  const kmEl = $("#kmNum"); let started = false;
  new IntersectionObserver((es, o) => es.forEach((e) => {
    if (e.isIntersecting && !started) { started = true; o.disconnect(); const t0 = performance.now();
      const step = (t) => { const u = Math.min(1, (t - t0) / 2000); kmEl.textContent = Math.round(km * (1 - (1 - u) ** 3)).toLocaleString("en"); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  })).observe(kmEl);

  // stars
  for (let i = 0; i < 90; i++) m.appendChild(svg("circle", { cx: Math.random() * W, cy: Math.random() * H, r: Math.random() * 1.2 + .2, fill: "#fff", opacity: Math.random() * .7 + .1 }));
  // graticule
  for (let i = 1; i < 6; i++) m.appendChild(svg("line", { x1: 0, y1: i * H / 6, x2: W, y2: i * H / 6, stroke: "rgba(255,255,255,.05)" }));
  for (let i = 1; i < 10; i++) m.appendChild(svg("line", { x1: i * W / 10, y1: 0, x2: i * W / 10, y2: H, stroke: "rgba(255,255,255,.05)" }));

  // project (equirectangular, fitted)
  const x0 = Math.min(a.lng, b.lng), x1 = Math.max(a.lng, b.lng), y0 = Math.min(a.lat, b.lat), y1 = Math.max(a.lat, b.lat);
  const spanX = Math.max(x1 - x0, .5), spanY = Math.max(y1 - y0, .5);
  const sc = Math.min((W - 200) / spanX, (H - 140) / spanY);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const P = (p) => [W / 2 + (p.lng - cx) * sc, H / 2 + 15 - (p.lat - cy) * sc];
  const [ax, ay] = P(a), [bx, by] = P(b);
  const mx = (ax + bx) / 2, my = (ay + by) / 2, dist = Math.hypot(bx - ax, by - ay) || 1;
  const nx = -(by - ay) / dist, ny = (bx - ax) / dist, lift = Math.min(110, dist * .45) * (ny > 0 ? -1 : 1);
  const d = `M${ax} ${ay} Q${mx + nx * lift} ${my + ny * lift} ${bx} ${by}`;
  m.appendChild(svg("path", { d, stroke: "rgba(243,207,134,.25)", "stroke-width": 6, fill: "none" }));
  const route = svg("path", { id: "route", d, stroke: "#f3cf86", "stroke-width": 2, fill: "none", "stroke-dasharray": "6 8" });
  route.innerHTML = `<animate attributeName="stroke-dashoffset" from="0" to="-28" dur="1s" repeatCount="indefinite"/>`;
  m.appendChild(route);
  const pin = (x, y, label, color, emoji) => {
    const g = svg("g");
    g.innerHTML = `<circle cx="${x}" cy="${y}" r="8" fill="${color}" opacity=".35"><animate attributeName="r" values="8;22;8" dur="2.2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".45;0;.45" dur="2.2s" repeatCount="indefinite"/></circle>
      <circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#fff" stroke-width="2"/>
      <text x="${x}" y="${y + 30}" text-anchor="middle" fill="#fff" font-family="Cairo" font-size="16" font-weight="700"></text>
      <text x="${x}" y="${y - 16}" text-anchor="middle" font-size="18">${emoji}</text>`;
    g.querySelectorAll("text")[0].textContent = label;
    m.appendChild(g);
  };
  pin(ax, ay, a.city + " (أنا)", "#7ad7ff", "🧑");
  pin(bx, by, b.city + " (انتي)", "#ff6b7d", "❤️");
  const plane = svg("g");
  plane.innerHTML = `<path d="M14 0 L-4 -3 L-9 -13 L-13 -13 L-10 -3 L-15 -3 L-18 -8 L-20 -8 L-18 0 L-20 8 L-18 8 L-15 3 L-10 3 L-13 13 L-9 13 L-4 3 Z" fill="#fff" stroke="#f3cf86" stroke-width="1"/>
    <animateMotion dur="5s" repeatCount="indefinite" rotate="auto"><mpath href="#route"/></animateMotion>`;
  m.appendChild(plane);
  $("#travelLine").textContent = C.travelLine || "";
}

/* ---- voice ---- */
function buildVoice() {
  const sec = $("#voiceSec"), au = $("#voiceAudio"), btn = $("#voiceBtn");
  if (!C.voiceNote) { sec.remove(); return; }
  $("#voiceTitle").textContent = C.voiceNoteTitle || "سجلتلك حاجة 🎧";
  au.src = C.voiceNote; au.preload = "metadata";
  au.addEventListener("error", () => sec.remove());
  let resumeSong = false;
  btn.addEventListener("click", () => {
    if (au.paused) { resumeSong = !song.paused; setMusic(false); au.play(); } else au.pause();
  });
  au.addEventListener("play", () => { btn.classList.add("playing"); btn.querySelector(".vb-icon").textContent = "❚❚"; });
  const stop = () => { btn.classList.remove("playing"); btn.querySelector(".vb-icon").textContent = "▶"; };
  au.addEventListener("pause", stop);
  au.addEventListener("ended", () => { stop(); if (resumeSong) setMusic(true); });
}

/* ---- scratch cards ---- */
function buildEnvelopes() {
  const grid = $("#scratchGrid");
  localStorage.removeItem("xmas_scratched"); // cards start covered on every visit
  (C.scratchCards || []).forEach((card, i) => {
    const wrap = el("div", "scratch-card");
    const under = el("div", "scratch-under");
    under.appendChild(el("div", "sc-emoji", card.emoji || "🎀"));
    under.appendChild(el("p", "sc-text", card.text));
    wrap.appendChild(el("span", "sc-num", `كارت ${i + 1}`));
    wrap.appendChild(under);
    grid.appendChild(wrap);

    const cv = el("canvas", "scratch-cover"); wrap.appendChild(cv);
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1), finished = false;
    const paint = () => {
      const r = wrap.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#ffb3d4"); g.addColorStop(.5, "#ff7eb3"); g.addColorStop(1, "#e8559a");
      ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // shiny foil stripes
      ctx.globalAlpha = .18; ctx.fillStyle = "#fff";
      for (let x = -H; x < W; x += 34) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.lineTo(x + H + 12, 0); ctx.lineTo(x + 12, H); ctx.fill(); }
      ctx.globalAlpha = .55; ctx.font = "16px serif";
      for (let y = 18; y < H; y += 30) for (let x = 12 + (y % 60 ? 15 : 0); x < W; x += 30) ctx.fillText("♥", x, y);
      ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "800 20px Cairo, sans-serif"; ctx.fillText("اخربشي هنا 🎀", W / 2, H / 2 - 4);
      ctx.font = "600 13px Cairo, sans-serif"; ctx.fillText(`كارت ${i + 1}`, W / 2, H / 2 + 22);
    };
    paint();
    document.fonts && document.fonts.ready.then(() => { if (!finished && !scratched) paint(); });
    let drawing = false, last = null, scratched = 0, moves = 0;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const scratch = (x, y) => {
      ctx.globalCompositeOperation = "destination-out"; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 34;
      ctx.beginPath(); if (last) ctx.moveTo(last[0], last[1]); else ctx.moveTo(x - .1, y); ctx.lineTo(x, y); ctx.stroke();
      last = [x, y]; scratched++;
      if (++moves % 8 === 0) check();
    };
    const check = () => {
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, n = 0;
      for (let k = 3; k < d.length; k += 4 * 24) { n++; if (d[k] < 40) clear++; }
      if (clear / n > .5) finish();
    };
    const finish = () => {
      if (finished) return; finished = true;
      wrap.classList.add("revealed"); cv.classList.add("gone");
      setTimeout(() => cv.remove(), 700);
      burst(90);
    };
    cv.addEventListener("pointerdown", (e) => { drawing = true; last = null; cv.setPointerCapture(e.pointerId); scratch(...pos(e)); });
    cv.addEventListener("pointermove", (e) => { if (drawing) scratch(...pos(e)); });
    const up = () => { drawing = false; last = null; if (!finished) check(); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  });
}

/* ---- jar ---- */
function buildJar() {
  const total = C.reasons.length;
  let taken = Math.min(total, +localStorage.getItem("xmas_jar") || 0), jar = null;
  const count = $("#reasonCount");
  const showEmpty = () => {
    $("#jarHint").style.display = "none";
    count.innerHTML = "";
    count.appendChild(el("b", "", "البرطمان فضي… بس حبي ليكي عمره ما هيخلص 🤍"));
    count.appendChild(el("br"));
    const btn = el("button", "btn ghost", "املي البرطمان تاني 🫙🎀");
    btn.onclick = () => {
      if (!jar) return;
      btn.disabled = true; count.textContent = "بنملاه… ⏳";
      localStorage.setItem("xmas_jar", 0);
      jar.refill(() => { count.textContent = `البرطمان اتملى تاني 🎀 فيه ${total} ورقات… دوسي عليه`; });
    };
    count.appendChild(btn);
  };
  if (taken >= total) showEmpty();
  else if (taken) count.textContent = `فاضل ${total - taken} ورق في البرطمان 🎀`;
  const init = () => {
    jar = window.Jar3D.create($("#jar3d"), {
      reasons: C.reasons, taken,
      onReveal: (idx, n) => {
        $("#jarHint").style.display = "none";
        if (idx === null) return showEmpty();
        localStorage.setItem("xmas_jar", n);
        if (n >= total) return showEmpty();
        count.textContent = `ورقة ${n} من ${total}، فاضل ${total - n} 🎀 دوسي على الورقة عشان تطلّعي اللي بعدها`;
      }
    });
  };
  if (window.Jar3D) init(); else addEventListener("jar3d-ready", init, { once: true });
}

/* ---- quiz ---- */
function buildQuiz() {
  const box = $("#quiz"); let qi = 0, score = 0;
  const render = () => {
    box.innerHTML = "";
    if (qi >= C.quiz.length) {
      const perfect = score === C.quiz.length;
      if (perfect) { burst(220); buildPrize(box); return; }
      const r = el("div", "q-result");
      const fill = (t) => (t || "").replace("{score}", score).replace("{total}", C.quiz.length);
      r.appendChild(el("p", "", fill(score >= C.quiz.length - 2 ? C.quizClose : C.quizLow)));
      box.appendChild(r);
      { const b = el("button", "btn", "حاولي تاني"); b.style.marginTop = "16px"; b.onclick = () => { qi = 0; score = 0; render(); }; box.appendChild(b); }
      return;
    }
    const q = C.quiz[qi];
    box.appendChild(el("div", "q-progress", `سؤال ${qi + 1} من ${C.quiz.length}`));
    box.appendChild(el("h3", "", q.q));
    const opts = el("div", "q-opts");
    q.options.forEach((o, i) => {
      const b = el("button", "q-opt"); setOptLabel(b, o);
      b.onclick = () => {
        opts.querySelectorAll("button").forEach((x) => (x.disabled = true));
        if (i === q.answer) { b.classList.add("right"); score++; } else { b.classList.add("wrong"); opts.children[q.answer].classList.add("right"); }
        if (q.reveal) setOptLabel(opts.children[q.answer], q.reveal);
        setTimeout(() => { qi++; render(); }, 1100);
      };
      opts.appendChild(b);
    });
    box.appendChild(opts);
  };
  render();
}

/* flag emojis -> small flag images (Windows can't draw flag emojis) */
function setOptLabel(btn, text) {
  btn.textContent = "";
  const re = /([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/gu;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) btn.append(text.slice(last, m.index));
    const code = [m[1], m[2]].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join("");
    const img = el("img", "flag"); img.src = `https://flagcdn.com/w40/${code}.png`; img.alt = code.toUpperCase();
    btn.append(img); last = re.lastIndex;
  }
  if (last < text.length) btn.append(text.slice(last));
}

/* ---- prize ---- */
function buildPrize(box) {
  const P = C.prize || { amount: 200 };
  const claimed = localStorage.getItem("xmas_prize");
  const card = el("div", "prize");
  card.appendChild(el("div", "prize-trophy", "🏆"));
  card.appendChild(el("h3", "prize-title", `برافو يا ${NAME} 🎀`));
  card.appendChild(el("p", "prize-msg", `جبتي ${C.quiz.length} من ${C.quiz.length}… يعني full mark 🏆`));
  const ticket = el("div", "prize-ticket");
  ticket.appendChild(el("small", "", "جايزتك"));
  ticket.appendChild(el("b", "", `${P.amount} جنيه 💸`));
  card.appendChild(ticket);
  const body = el("div", "prize-body"); card.appendChild(body);
  box.appendChild(card);

  const doneView = (num) => {
    body.innerHTML = "";
    body.appendChild(el("div", "prize-ok", "✅"));
    body.appendChild(el("p", "prize-msg", `تم يا مزة 😌 الـ ${P.amount} جنيه في الطريق لرقمك 💸`));
    if (num) body.appendChild(el("small", "prize-num", num));
  };
  if (claimed) return doneView(claimed);

  body.appendChild(el("p", "prize-msg", "عشان تاخدي جايزتك اكتبي رقمك يا مزة 😌"));
  const inp = el("input", "prize-input"); inp.type = "tel"; inp.placeholder = "رقم إنستا باي (01xxxxxxxxx)"; inp.dir = "ltr";
  const btn = el("button", "btn", "استلمي جايزتك 🎁");
  const err = el("p", "prize-err", "");
  body.append(inp, btn, err);

  const toLatin = (s) => s.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  btn.onclick = async () => {
    const raw = toLatin(inp.value.trim());
    const num = raw.replace(/[\s-]/g, "");
    const valid = /^(\+?20|0020)?0?1[0125]\d{8}$/.test(num) || /^[\w.\-]+@instapay$/i.test(num);
    if (!valid) { err.textContent = "الرقم ده مش مظبوط 🤭 اكتبيه تاني (11 رقم يبدأ بـ 01)"; inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake"); return; }
    err.textContent = ""; btn.disabled = true; btn.textContent = "ثواني… ⏳";
    try {
      await sendTelegram(`🏆 ${NAME} جابت الـ full mark في الكويز!\n\n💸 ابعتلها ${P.amount} جنيه على إنستا باي\n📱 رقمها: ${num}`);
      localStorage.setItem("xmas_prize", num);
      burst(260); doneView(num);
    } catch (e) {
      btn.disabled = false; btn.textContent = "استلمي جايزتك 🎁";
      err.textContent = "النت فصل ثانية 🙈 جربي تاني، ولو منفعش صوّري الشاشة دي وابعتيهالي";
    }
  };
}

/* ---- telegram ---- */
async function sendTelegram(text) {
  const P = C.prize || {};
  if (!P.telegramToken || !P.telegramChatId) throw new Error("no bot");
  const res = await fetch(`https://api.telegram.org/bot${P.telegramToken}/sendMessage`, { method: "POST", body: new URLSearchParams({ chat_id: P.telegramChatId, text }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(res.status);
}

/* ---- wish lantern ---- */
function buildLantern() {
  const inp = $("#wishInput"), btn = $("#wishBtn"), msg = $("#wishMsg"), box = $("#wishBox");
  let lantern = null, count = +localStorage.getItem("xmas_wishes") || 0;
  const init = () => { lantern = window.Lantern3D.create($("#lantern3d"), { name: NAME }); };
  if (window.Lantern3D) init(); else addEventListener("lantern3d-ready", init, { once: true });

  const send = async (wish) => { // try a few times quietly — she never sees this part
    for (let i = 0; i < 3; i++) { try { await sendTelegram(`🏮 ${NAME} طلّعت أمنية للسما:\n\n«${wish}»`); return; } catch (e) { await new Promise((r) => setTimeout(r, 2000)); } }
  };
  btn.onclick = () => {
    const wish = inp.value.trim().replace(/\s+/g, " ");
    if (!wish) { msg.textContent = "اكتبي أمنيتك الأول 🥺"; inp.focus(); return; }
    if (!lantern || !lantern.launch(wish, () => {
      msg.textContent = "أمنيتك طارت للسما ✨ ويارب تتحقق 🤍";
      const again = el("button", "btn ghost", "اطلقي أمنية تانية 🏮");
      again.onclick = () => { again.remove(); msg.textContent = ""; lantern.reset(); box.classList.remove("hidden"); inp.value = ""; };
      msg.appendChild(el("br")); msg.appendChild(again);
    })) return;
    send(wish);
    localStorage.setItem("xmas_wishes", ++count);
    box.classList.add("hidden");
    msg.textContent = "بنولّع الفانوس… 🔥";
    setTimeout(() => { if (msg.textContent.startsWith("بنولّع")) msg.textContent = "وطار… 🏮✨"; }, 1600);
  };
}

/* ---- bouquet + letter ---- */
function buildLetterAndBouquet() {
  const frame = $("#bouquetFrame"), cv = $("#bouquet");
  const init = () => {
    const bq = window.Bouquet3D.create(cv, { name: NAME, onDone: () => typeText($("#bouquetMsg"), C.bouquetMessage, 55) });
    // start only once most of the bouquet is on screen, like pressing the replay button
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => bq.play(), 350); } }), { threshold: .75 }).observe(frame);
    $("#replayBouquet").onclick = () => { $("#bouquetMsg").textContent = ""; bq.play(); };
  };
  if (window.Bouquet3D) init(); else addEventListener("bouquet3d-ready", init, { once: true });

  $("#finaleName").textContent = `يا ${NAME} 🎀🎄`;
  $("#signature").textContent = `— ${C.myName}`;
  new IntersectionObserver((es, o) => es.forEach((e) => {
    if (e.isIntersecting) { o.disconnect(); typeText($("#letterText"), C.finalLetter.replace(/\{days\}/g, Math.floor((Date.now() - new Date(C.togetherSince).getTime()) / 86400000)), 42, () => { document.querySelector(".letter .caret").remove(); $("#finale").classList.remove("hidden"); burst(260); }); }
  }), { threshold: .4 }).observe($("#letterSec .letter"));
}
function typeText(node, text, speed, done) {
  node.textContent = ""; let i = 0; const chars = Array.from(text);
  const step = () => {
    node.textContent += chars[i++];
    if (i < chars.length) setTimeout(step, chars[i - 1] === "\n" ? speed * 6 : chars[i - 1] === "،" || chars[i - 1] === "." ? speed * 4 : speed);
    else done && done();
  };
  if (chars.length) step();
}

route();
})();
