// Axie Park: a terrarium section inside the store page. The buyable Axies (priced, unsold, not lent out) roam,
// hop, nap, play together, swim (Aquatic) and race for berries. Tapping one opens a card whose "Add to team" uses
// the store's own toggle(), so the bottom tray, the grid and checkout all stay in step.
// Loaded after app.js and uses its globals: AXIES, available, team, toggle, showCards, toast, peso, esc, img, cv.
(() => {
  const sec = document.getElementById("park"), pk = document.getElementById("pk"), world = document.getElementById("pkWorld");
  const deco = document.getElementById("pkDeco"), hint = document.getElementById("pkHint");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const cdn = id => `https://axiecdn.axieinfinity.com/axies/${id}/axie/axie-full-transparent.png`;
  const pool = () => AXIES.filter(available);
  if (!pool().length) return;   // nothing for sale: no park
  const hiddenPref = () => { try { return localStorage.getItem("axieParkHidden") === "1"; } catch (e) { return false; } };
  const setHidden = h => { try { localStorage.setItem("axieParkHidden", h ? "1" : "0"); } catch (e) {} sec.hidden = h; document.getElementById("pkShow").hidden = !h; if (!h) start(); };
  document.getElementById("pkHide").onclick = () => setHidden(true);
  document.getElementById("pkShow").onclick = () => { setHidden(false); sec.scrollIntoView({ behavior: "smooth", block: "start" }); };

  /* ---------- scenery ---------- */
  const G = { top: .52, bottom: .93, left: .04, right: .96 };
  const pond = { x: .74, y: .74, rx: .13, ry: .07 };
  let Wd = 0, Ht = 0;
  const inPond = (x, y) => ((x / Wd - pond.x) / pond.rx) ** 2 + ((y / Ht - pond.y) / pond.ry) ** 2 < 1;
  function scenery(){
    const tree = (x, y, s, c) => `<svg style="position:absolute;left:${x}%;top:${y}%;width:${s}px;transform:translate(-50%,-100%)" viewBox="0 0 60 90" aria-hidden="true">
      <rect x="26" y="50" width="8" height="38" rx="3" fill="#8B5A2B"/><circle cx="30" cy="34" r="26" fill="${c}"/><circle cx="18" cy="42" r="15" fill="${c}"/><circle cx="43" cy="41" r="15" fill="${c}"/>
      <circle cx="22" cy="26" r="6" fill="#fff" opacity=".18"/></svg>`;
    const flowers = Array.from({ length: 22 }, () => `<span style="position:absolute;left:${rnd(2, 98)}%;top:${rnd(56, 97)}%;font-size:${rnd(9, 14)}px;opacity:.9">${pick(["🌼", "🌸", "🌷", "🌱"])}</span>`).join("");
    deco.innerHTML = tree(7, 52, 80, "#4F9A3A") + tree(16, 49, 62, "#5DAA45") + tree(90, 50, 86, "#4A8F36") + tree(58, 48, 52, "#63B04A") + tree(37, 49, 44, "#56A13F")
      + `<div style="position:absolute;left:${(pond.x - pond.rx) * 100}%;top:${(pond.y - pond.ry) * 100}%;width:${pond.rx * 200}%;height:${pond.ry * 200}%;border-radius:50%;
         background:radial-gradient(ellipse at 40% 35%,#9FE3F5,#3FA7CF 60%,#2B86AE);box-shadow:inset 0 -6px 0 rgba(0,0,0,.12),0 0 0 4px #A8D98A"></div>
         <span style="position:absolute;left:${(pond.x + .05) * 100}%;top:${(pond.y - .02) * 100}%;font-size:16px">🪷</span>` + flowers;
    document.getElementById("pkClouds").innerHTML = [[8, 80, 42], [20, 120, 58], [14, 64, 75], [30, 100, 95]].map(([t, w, d], i) =>
      `<div class="pk-cloud" style="top:${t}%;width:${w}px;animation-duration:${d}s;animation-delay:-${i * 17}s"></div>`).join("");
  }

  /* ---------- day / dusk / night: Philippine time, or the button ---------- */
  let forced = null;
  const phase = () => { if (forced) return forced; const h = new Date(Date.now() + 8 * 3600e3).getUTCHours(); return h >= 6 && h < 17 ? "day" : h >= 17 && h < 19 ? "dusk" : "night"; };
  function applyTime(){ const p = phase(); pk.classList.toggle("dusk", p === "dusk"); pk.classList.toggle("night", p === "night"); document.getElementById("pkTime").textContent = p === "night" ? "☀️ Day" : "🌙 Night"; }
  document.getElementById("pkTime").onclick = () => { forced = phase() === "night" ? "day" : "night"; applyTime(); };

  /* ---------- Axies ---------- */
  let actors = [], foods = [];
  // every buyable Axie comes out; the more there are, the smaller they get so the crowd fits the grass
  let size = 112;
  const SIZE = () => size;
  const fitSize = n => { const ground = Wd * Ht * (G.bottom - G.top) * (G.right - G.left); size = Math.round(Math.max(Wd < 600 ? 50 : 60, Math.min(Wd < 600 ? 84 : 112, Math.sqrt(ground / Math.max(1, n)) * 1.7))); };
  const depth = y => (Wd < 600 ? .75 : .6) + (Wd < 600 ? .45 : .55) * Math.max(0, Math.min(1, (y / Ht - G.top) / (G.bottom - G.top)));
  let swimChance = .55;   // with many Aquatic Axies only a few swim at once, so the pond doesn't overflow
  function spot(aquatic){
    if (aquatic && Math.random() < swimChance) { const t = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random()) * .7; return [(pond.x + Math.cos(t) * pond.rx * r) * Wd, (pond.y + Math.sin(t) * pond.ry * r) * Ht + 10]; }
    for (let i = 0; i < 20; i++) { const x = rnd(G.left, G.right) * Wd, y = rnd(G.top, G.bottom) * Ht; if (!inPond(x, y)) return [x, y]; }
    return [Wd * .3, Ht * .8];
  }
  function emote(x, e, z){
    x.el.querySelectorAll(".pk-emo").forEach(n => n.remove());
    const s = document.createElement("span"); s.className = "pk-emo" + (z ? " z" : ""); s.textContent = e;
    x.el.querySelector(".pk-b").appendChild(s); if (!z) setTimeout(() => s.remove(), 1900);
  }
  function setState(x, st, ms){
    x.state = st; x.until = performance.now() + (ms || 0);
    x.el.classList.remove("idle", "walk", "hop", "sleep"); x.el.classList.add(st === "go" ? "walk" : st);
    if (st !== "sleep") x.el.querySelectorAll(".pk-emo.z").forEach(n => n.remove());
  }
  const walkTo = (x, tx, ty, then) => { x.tx = tx; x.ty = ty; x.then = then || null; setState(x, "go"); };
  function decide(x){
    const r = Math.random();
    if (phase() === "night" && r < .55) { setState(x, "sleep", rnd(6000, 14000)); emote(x, "💤", true); return; }
    if (r < .12) { setState(x, "hop", 1100); if (Math.random() < .5) emote(x, pick(["✨", "🎵", "😆", "⚡"])); return; }
    if (r < .26) {
      const f = actors.filter(o => o !== x && (o.state === "idle" || o.state === "go") && !o.swim).sort((a, b) => Math.hypot(a.x - x.x, a.y - x.y) - Math.hypot(b.x - x.x, b.y - x.y))[0];
      if (f) {
        walkTo(x, f.x + (f.x > x.x ? -1 : 1) * SIZE() * .75 * f.s, f.y + rnd(-6, 6), () => {
          x.flip = f.x > x.x; f.flip = x.x > f.x; x.el.classList.toggle("flip", x.flip); f.el.classList.toggle("flip", f.flip);
          const e = pick(["❤️", "🎵", "😆", "🤝", "⚽", "✨"]); emote(x, e); setTimeout(() => emote(f, e), 300);
          setState(x, "hop", 1100); if (f.state !== "go") setState(f, "hop", 1100);
        });
        return;
      }
    }
    if (r < .62) { const [tx, ty] = spot(x.a.cls === "Aquatic"); walkTo(x, tx, ty); return; }
    setState(x, "idle", rnd(1500, 4500));
  }
  function place(x){
    x.s = depth(x.y); x.swim = inPond(x.x, x.y - 10); x.el.classList.toggle("swim", x.swim);
    x.el.style.transform = `translate(${x.x}px,${x.y}px) scale(${x.s * SIZE() / 120})`; x.el.style.zIndex = Math.round(x.y);
  }
  const markPicked = () => actors.forEach(x => x.el.classList.toggle("picked", team.includes(x.a.id)));
  function spawn(){
    closeCard(); world.innerHTML = ""; actors = []; foods = [];
    Wd = pk.clientWidth; Ht = pk.clientHeight;
    const chosen = pool().sort(() => Math.random() - .5).slice(0, 200), n = chosen.length;
    G.top = Wd < 600 ? .47 : .52;   // phones: more grass for the crowd
    swimChance = Math.min(.55, 7 / Math.max(1, chosen.filter(a => a.cls === "Aquatic").length));
    fitSize(n);
    for (const a of chosen) {
      const el = document.createElement("div");
      el.className = "pk-ax idle"; el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", `${a.name}, ${a.cls}, ${peso(a.price)}`);
      el.innerHTML = `<div class="pk-sh"></div><div class="pk-b"><img alt="" src="${img(a.id)}" onerror="this.onerror=null;this.src='${cdn(a.id)}'"></div><span class="pk-tag">${peso(a.price)}</span>`;
      world.appendChild(el);
      const [x, y] = spot(a.cls === "Aquatic");
      const ac = { a, el, x, y, s: 1, flip: Math.random() < .5, state: "idle", until: 0 };
      el.classList.toggle("flip", ac.flip);
      el.addEventListener("click", e => { e.stopPropagation(); openCard(ac); });
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(ac); } });
      place(ac); actors.push(ac); setState(ac, "idle", rnd(200, 2500));
    }
    markPicked();
  }
  document.getElementById("pkShuffle").onclick = spawn;

  /* ---------- berries: tap the grass ---------- */
  world.addEventListener("click", e => {
    if (e.target !== world) return;
    if (card) { closeCard(); return; }
    const r = pk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y < G.top * Ht || inPond(x, y)) return;
    if (foods.length >= 3) { toast("Let them finish the berries first 🍓"); return; }
    const el = document.createElement("span"); el.className = "pk-berry"; el.textContent = pick(["🍓", "🫐", "🍒", "🍎"]);
    el.style.left = x + "px"; el.style.top = y + "px"; el.style.zIndex = Math.round(y); world.appendChild(el);
    const f = { x, y, el, eaten: false }; foods.push(f);
    actors.filter(a => a.state !== "sleep" || Math.random() < .3).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, 2).forEach(a => {
      walkTo(a, x + (a.x < x ? -1 : 1) * 24 * a.s, y, () => {
        if (f.eaten) { emote(a, "😢"); setState(a, "idle", 1500); return; }
        f.eaten = true; f.el.remove(); foods = foods.filter(o => o !== f); emote(a, "😋"); setState(a, "hop", 1100);
      });
    });
    hideHint();
  });

  /* ---------- the Axie's card: price + Add to team (the store's own tray) ---------- */
  let card = null;
  function closeCard(){ if (card) { card.remove(); card = null; } }
  function openCard(x){
    hideHint(); closeCard(); emote(x, "👋");
    const a = x.a, inTeam = team.includes(a.id);
    card = document.createElement("div"); card.className = "pk-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", a.name);
    card.innerHTML = `<button class="x" type="button" aria-label="Close">×</button>
      <img src="${img(a.id)}" onerror="this.onerror=null;this.src='${cdn(a.id)}'" alt="${esc(a.cls)} Axie ${a.id}">
      <div class="nm">${esc(a.name)}</div>
      <div class="meta"><span class="cls" style="background:${cv(a.cls)}">${esc(a.cls)}</span><span>#${a.id}</span><span>SPD <b>${a.stats.speed}</b></span><span>HP <b>${a.stats.hp}</b></span><span>Breeds <b>${a.breeds}/7</b></span></div>
      <div class="price">${peso(a.price)}</div>
      <div class="acts"><button class="btn${inTeam ? " ghost" : ""}" type="button" data-t>${inTeam ? "Remove from team" : "Add to team"}</button>
        <button class="btn ghost" type="button" data-c>View cards</button></div>`;
    card.addEventListener("click", e => e.stopPropagation());
    card.querySelector(".x").onclick = closeCard;
    card.querySelector("[data-c]").onclick = () => showCards(a.id);
    card.querySelector("[data-t]").onclick = () => {
      const had = team.includes(a.id), full = !had && team.length >= 3;
      toggle(a.id);                       // the store's own add/remove: updates grid, tray, toasts
      if (!had && !full && team.includes(a.id)) emote(x, "❤️");
      markPicked(); openCard(x);
    };
    pk.appendChild(card);
  }

  let hinted = false;
  function hideHint(){ if (!hinted) { hinted = true; hint.style.opacity = 0; } }
  setTimeout(hideHint, 6000);

  /* ---------- loop: runs only while the park is on screen ---------- */
  let last = performance.now(), visible = true, running = false;
  function tick(now){
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const x of actors) {
      if (x.state === "go") {
        const dx = x.tx - x.x, dy = x.ty - x.y, d = Math.hypot(dx, dy), sp = (x.a.stats.speed || 40) * 1.6 * x.s * (x.swim ? .5 : 1);
        if (Math.abs(dx) > 2) { const fl = dx > 0; if (fl !== x.flip) { x.flip = fl; x.el.classList.toggle("flip", fl); } }
        if (d < 3) { x.x = x.tx; x.y = x.ty; const t = x.then; x.then = null; setState(x, "idle", rnd(1200, 3500)); if (t) t(); }
        else { const k = Math.min(1, sp * dt / d); x.x += dx * k; x.y += dy * k; }
        place(x);
      } else if (now > x.until) decide(x);
    }
    if (visible && !sec.hidden) requestAnimationFrame(tick); else running = false;
  }
  function run(){ if (!running && !reduce && visible && !sec.hidden) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; run(); }).observe(pk);

  let started = false;
  function start(){ if (!started) { started = true; scenery(); applyTime(); setInterval(applyTime, 60000); spawn(); } run(); }
  // keep the park's picked marks in step when the buyer changes the tray from the grid
  const tray = document.getElementById("slots"); if (tray) new MutationObserver(markPicked).observe(tray, { childList: true });
  addEventListener("resize", () => { clearTimeout(spawn.t); spawn.t = setTimeout(() => { if (started && Math.abs(pk.clientWidth - Wd) > 80) spawn(); }, 300); });

  if (hiddenPref()) { sec.hidden = true; document.getElementById("pkShow").hidden = false; }
  else { sec.hidden = false; start(); }
  if (location.hash === "#park") { if (sec.hidden) setHidden(false); setTimeout(() => sec.scrollIntoView({ block: "start" }), 50); }
})();
