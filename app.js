
const PRICES = window.PRICES || {};
const seenIds = new Set();
// drop repeats and unhatched eggs (no class or parts) so a bad sync can't double or break the grid
let AXIES = (window.AXIES || []).filter(a => a && a.cls && a.parts && a.parts.length && a.stats && !seenIds.has(a.id) && seenIds.add(a.id)).map(a => ({ ...a, price: PRICES[a.id]?.price ?? null, sold: !!PRICES[a.id]?.sold, lent: !!a.lent }));
const byId = () => Object.fromEntries(AXIES.map(a => [a.id, a]));
const CLASS_ORDER = ["Aquatic","Plant","Bird","Beast","Bug","Reptile","Dawn","Dusk","Mech"];
const classes = CLASS_ORDER.filter(c => AXIES.some(a => a.cls === c));
const cv = c => `var(--c-${c}, var(--muted))`;
const peso = n => "₱" + Math.round(n).toLocaleString("en-PH");
const imgFull = id => `https://axiecdn.axieinfinity.com/axies/${id}/axie/axie-full-transparent.png`;
const noThumb = new Set(); // ids with no local thumbnail yet; go straight to the CDN on later renders
const img = id => noThumb.has(id) ? imgFull(id) : `img/${id}.png`;
document.addEventListener("error", e => { const t = e.target; if (t.tagName === "IMG" && t.dataset.ax && !t.dataset.fb) { t.dataset.fb = 1; noThumb.add(t.dataset.ax); t.src = imgFull(t.dataset.ax); } }, true);
const priced = a => typeof a.price === "number" && a.price > 0;
// lent = delegated to someone right now (the Worker checks every 15 min): hidden from buyers, keeps its price
const available = a => priced(a) && !a.sold && !a.lent;
const CARDS = window.CARDS || {};
const lv2 = a => a.parts.filter(p => p[3] === 2).length;

let team = [];
try { ["axieNoAccount","axieBuyerName","axieBuyerRonin"].forEach(k => localStorage.removeItem(k)); } catch(e) {} // old "no account (+₱100)" option, removed
try { const m = byId(); team = JSON.parse(localStorage.getItem("axieTeam") || "[]").filter(id => m[id] && available(m[id])).slice(0,3); } catch(e) {}
let activeClass = null, editing = false, dirty = false;

const $ = s => document.querySelector(s);
const grid = $("#grid"), slots = $("#slots");
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }

function chips(){
  const shown = editing ? AXIES : AXIES.filter(a => !a.sold && !a.lent);
  const all = [`<button class="chip" type="button" data-c="" aria-pressed="${!activeClass}">All <span class="id">${shown.length}</span></button>`];
  classes.forEach(c => {
    const n = shown.filter(a => a.cls === c).length;
    if (n) all.push(`<button class="chip" type="button" data-c="${c}" aria-pressed="${activeClass===c}"><span class="dot" style="background:${cv(c)}"></span>${c} <span class="id">${n}</span></button>`);
  });
  $("#classChips").innerHTML = all.join("");
}

function list(){
  const q = $("#q").value.trim().toLowerCase();
  let items = AXIES.filter(a => (editing || (!a.sold && !a.lent)) && (!activeClass || a.cls === activeClass));
  if (q) items = items.filter(a => (a.name + " " + a.id + " " + a.cls + " " + a.parts.map(p => p[1] + " " + (CARDS[p[4]]?.n || "")).join(" ")).toLowerCase().includes(q));
  const P = a => priced(a) ? a.price : Infinity;
  const f = {
    "price-asc": (a,b) => P(a) - P(b),
    "price-desc": (a,b) => (priced(b) ? b.price : -1) - (priced(a) ? a.price : -1),
    "speed-desc": (a,b) => b.stats.speed - a.stats.speed,
    "breeds-asc": (a,b) => a.breeds - b.breeds || P(a) - P(b),
    "lv2-desc": (a,b) => lv2(b) - lv2(a) || P(a) - P(b),
  }[$("#sort").value];
  return items.sort(f);
}

function card(a){
  const picked = team.includes(a.id);
  const full = team.length >= 3 && !picked;
  const off = !available(a);
  const head = `
    <div class="art"><img data-ax="${a.id}" src="${img(a.id)}" alt="${a.cls} Axie ${a.id}" loading="lazy">${a.sold ? '<span class="stamp">Sold</span>' : a.lent ? '<span class="stamp">Lent out</span>' : ""}</div>
    <div class="top"><div style="min-width:0"><div class="name">${esc(a.name)}</div><div class="id">#${a.id}</div></div>
      <span class="cls" style="background:${cv(a.cls)}">${a.cls}</span></div>
    <div class="meta"><span>SPD <b>${a.stats.speed}</b></span><span>HP <b>${a.stats.hp}</b></span><span>Breeds <b>${a.breeds}/7</b></span>${lv2(a) ? `<span class="lvcount">Lv2 ×${lv2(a)}</span>` : ""}</div>
    <div class="parts">${a.parts.map(p => `<div class="part" title="${p[0]}: ${p[1]} (${p[2]})${p[3] === 2 ? ", level 2" : ""}"><i style="background:${cv(p[2])}"></i><span>${esc(p[1])}</span>${p[3] === 2 ? '<b class="lv2">Lv2</b>' : ""}</div>`).join("")}</div>
    <button class="cardsbtn" type="button" data-cards="${a.id}">View cards</button>`;
  if (editing) {
    return `<article class="card" data-id="${a.id}">${head}
      <div class="ed">
        <div class="peso"><span>₱</span><input type="number" id="p-${a.id}" data-price="${a.id}" min="0" step="1" inputmode="numeric" placeholder="Set price" value="${priced(a) ? a.price : ""}" aria-label="Price in pesos for ${esc(a.name)}"></div>
        <label for="s-${a.id}"><input type="checkbox" id="s-${a.id}" data-sold="${a.id}" ${a.sold ? "checked" : ""}> Sold</label>
      </div></article>`;
  }
  const priceHtml = priced(a) ? `<div class="price">${peso(a.price)}</div>` : `<div class="price none">Price coming soon</div>`;
  const label = picked ? "Remove" : !priced(a) ? "Not yet for sale" : full ? "Team full" : "Add to team";
  return `<article class="card ${picked ? "picked" : ""} ${off ? "off" : ""}" ${off ? "" : 'tabindex="0"'} data-id="${a.id}" aria-label="${esc(a.name)}${priced(a) ? ", " + peso(a.price) : ""}">${head}
    <div class="buy">${priceHtml}<button class="btn ${picked ? "ghost" : ""}" type="button" ${(full || off) && !picked ? "disabled" : ""}>${label}</button></div>
  </article>`;
}

/* ---------- ready-made teams (the seller's picks; buyers fill the tray with one tap) ---------- */
let TEAMS = window.TEAMS || [];
const isSeller = () => !$("#ownerBar").hidden;
function renderTeams(){
  const m = byId();
  const ok = t => t.ids.every(id => m[id] && available(m[id]));
  const shown = isSeller() ? TEAMS : TEAMS.filter(ok);
  $("#readySec").hidden = !shown.length;
  $("#teams").innerHTML = shown.map(t => {
    const mem = t.ids.map(id => m[id]), good = ok(t);
    const picked = good && team.length === 3 && t.ids.every(id => team.includes(id));
    const total = good ? t.ids.reduce((s, id) => s + m[id].price, 0) : 0;
    return `<article class="rteam ${picked ? "picked" : ""} ${good ? "" : "off"}">
      <div class="tn">${esc(t.name)}</div>
      <div class="trio">${mem.map((a, i) => a ? `<div><img data-ax="${a.id}" src="${img(a.id)}" alt="${a.cls} Axie ${a.id}" loading="lazy"><span style="color:${cv(a.cls)}">${POS[i]} · ${a.cls}</span><small>#${a.id}</small></div>`
        : `<div><span>${POS[i]}</span><small>#${t.ids[i]} gone</small></div>`).join("")}</div>
      <div class="tfoot">${good ? `<div class="price">${peso(total)}</div>` : `<span class="why">Hidden from buyers: an Axie is sold, gone, or has no price</span>`}
        ${good ? `<button class="btn ${picked ? "ghost" : ""}" type="button" data-pick="${t.id}">${picked ? "Picked ✓" : "Pick this team"}</button>` : ""}</div>
      ${isSeller() ? `<button class="del" type="button" data-del="${t.id}">Delete this ready-made team</button>` : ""}
    </article>`;
  }).join("");
}
$("#teams").addEventListener("click", e => {
  const d = e.target.closest("[data-del]");
  if (d) {
    const t = TEAMS.find(x => x.id === d.dataset.del);
    if (t && confirm(`Delete the ready-made team "${t.name}"?`)) saveTeams(TEAMS.filter(x => x !== t), "Team deleted.");
    return;
  }
  const b = e.target.closest("[data-pick]"); if (!b) return;
  const t = TEAMS.find(x => x.id === b.dataset.pick); if (!t) return;
  team = [...t.ids]; renderGrid(); renderTray();
  toast(window.CHECKOUT && !window.SHOP_CLOSED ? "Team added. Tap Checkout to buy it." : "Team added. Tap View team to see it.");
});

function renderGrid(){
  document.body.classList.toggle("editing", editing);
  renderTeams();
  const items = list();
  $("#count").textContent = `${items.length} Axie${items.length === 1 ? "" : "s"} shown`;
  grid.innerHTML = items.map(card).join("") || `<p class="count">No Axies match that search.</p>`;
}

function renderTray(){
  const m = byId();
  team = team.filter(id => m[id] && available(m[id]));
  slots.innerHTML = [0,1,2].map(i => {
    const a = m[team[i]];
    if (!a) return `<div class="slot"><span class="empty">Slot ${i+1}<br>empty</span></div>`;
    return `<div class="slot full"><img data-ax="${a.id}" src="${img(a.id)}" alt=""><div class="t"><b>${esc(a.name)}</b><span style="color:${cv(a.cls)};font-weight:700">${a.cls}</span> · ${peso(a.price)}</div><button class="x" type="button" data-rm="${a.id}" aria-label="Remove ${esc(a.name)}">×</button></div>`;
  }).join("");
  const total = team.reduce((s,id) => s + m[id].price, 0);
  $("#sum").textContent = peso(total);
  $("#note").textContent = team.length === 0 ? "Pick 3 Axies" : team.length < 3 ? `${3-team.length} more to pick` : "Team complete";
  $("#copy").disabled = team.length === 0;
  $("#viewTeam").disabled = team.length < 3;
  $("#checkout").disabled = team.length === 0 || !!window.SHOP_CLOSED;
  $("#msgWrap").hidden = true;
  try { localStorage.setItem("axieTeam", JSON.stringify(team)); } catch(e) {}
}

function orderText(){
  const m = byId();
  const lines = team.map((id,i) => { const a = m[id]; return `${i+1}. ${a.name} (#${a.id}, ${a.cls}) - ${peso(a.price)}`; });
  const total = team.reduce((s,id) => s + m[id].price, 0);
  return `Hi! I'd like to buy this Axie team:\n${lines.join("\n")}\nTotal: ${peso(total)}`;
}

function toast(t){ const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2600); }

function toggle(id){
  const a = byId()[id];
  if (team.includes(id)) team = team.filter(x => x !== id);
  else if (!available(a)) return;
  else if (team.length >= 3) { toast("Your team already has 3 Axies. Remove one first."); return; }
  else { team.push(id); if (team.length === 3) toast("Team complete. Tap View team to see your lineup."); }
  renderGrid(); renderTray();
}

/* ---------- battle cards ---------- */
const dlg = $("#cardsDlg");
const LV2 = window.CARDS_LV2 || {};
const SWORD = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M13.5 1.5 6 9l1 1 7.5-7.5V1.5zM4.6 8.2l3.2 3.2-1 1-1.1-1.1-2 2 .3.3-.9.9-1.8-1.8.9-.9.3.3 2-2-1.1-1.1z"/></svg>';
const SHIELD = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1 2.5 3v4.2c0 3.3 2.3 6.3 5.5 7.8 3.2-1.5 5.5-4.5 5.5-7.8V3z"/></svg>';
function cardFor(p){
  const base = CARDS[p[4]];
  if (p[3] === 2 && LV2[p[4]]) return { ...base, ...LV2[p[4]], lv2: true };
  if (p[3] === 2) return { ...base, t: "Level 2 card. Message me for its exact Level 2 effect.", lv2: true };
  return { ...base, lv2: false };
}
function cardsHtml(a, withDesc){
  return a.parts.filter(p => p[4] && CARDS[p[4]]).map(p => {
    const c = cardFor(p);
    return `<div class="bc">
      <div class="bcard" style="background-image:url('${c.img}')" role="img" aria-label="${esc(c.n)} card, ${c.e} energy, ${c.a} damage, ${c.d} shield">
        <span class="en">${c.e}</span><span class="nm">${esc(c.n)}</span>
        <span class="at">${SWORD}${c.a}</span><span class="df">${SHIELD}${c.d}</span>
        ${p[3] === 2 ? '<span class="lv">Lv2</span>' : ""}<span class="ds">${esc(c.t)}</span>
      </div>
      <div class="bpart">${p[0]}: ${esc(p[1])}</div>
    </div>`;
  }).join("");
}

/* ---------- team sheet (screenshot view) ---------- */
const teamDlg = $("#teamDlg");
const POS = ["Front", "Middle", "Back"];
function renderSheet(){
  const m = byId();
  const mem = team.map(id => m[id]);
  const total = mem.reduce((s,a) => s + a.price, 0);
  const date = new Date().toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  $("#sheet").innerHTML = `
    <div class="sheet-head">
      <div><h2>My Axie Team</h2><div class="date">${date} · ${mem.map(a => "#" + a.id).join(" · ")}</div></div>
      <div class="sheet-total"><span class="lbl">Team total</span><span class="sum">${peso(total)}</span></div>
    </div>
    <div class="lineup">${mem.map((a,i) => `
      <div class="mem">
        <div class="pos"><span>${POS[i]}</span><span class="mv">
          <button type="button" data-mv="${i}" data-dir="-1" aria-label="Move ${esc(a.name)} left" ${i === 0 ? "disabled" : ""}>←</button>
          <button type="button" data-mv="${i}" data-dir="1" aria-label="Move ${esc(a.name)} right" ${i === mem.length - 1 ? "disabled" : ""}>→</button></span></div>
        <div class="pic"><img data-ax="${a.id}" src="${img(a.id)}" alt="${a.cls} Axie ${a.id}"></div>
        <div class="name">${esc(a.name)}</div>
        <div class="meta"><span class="cls" style="background:${cv(a.cls)}">${a.cls}</span><span>#${a.id}</span></div>
        <div class="meta"><span>SPD <b>${a.stats.speed}</b></span><span>HP <b>${a.stats.hp}</b></span>${lv2(a) ? `<span class="lvcount">Lv2 ×${lv2(a)}</span>` : ""}</div>
        <div class="mprice">${peso(a.price)}</div>
      </div>`).join("")}</div>
    <div class="deck"><h3>Team cards</h3>${mem.map((a,i) => `
      <div class="deck-row">
        <div class="who"><span class="cls" style="background:${cv(a.cls)}">${POS[i]}</span><b>${esc(a.name)}</b><span class="id">#${a.id}</span></div>
        <div class="bcards">${cardsHtml(a, true)}</div>
      </div>`).join("")}</div>
    <div class="sheet-foot">I want to buy this team · ${peso(total)} for 3 Axies</div>`;
}
$("#viewTeam").addEventListener("click", () => { if (team.length < 3) return; renderSheet(); if (!teamDlg.open) teamDlg.showModal(); teamDlg.scrollTop = 0; });
$("#teamClose").addEventListener("click", () => teamDlg.close());
$("#sheet").addEventListener("click", e => {
  const b = e.target.closest("[data-mv]"); if (!b) return;
  const i = +b.dataset.mv, j = i + +b.dataset.dir;
  if (j < 0 || j >= team.length) return;
  [team[i], team[j]] = [team[j], team[i]];
  renderSheet(); renderGrid(); renderTray();
});
function showCards(id){
  const a = byId()[id]; if (!a) return;
  const cards = cardsHtml(a);
  $("#dlgBody").innerHTML = `
    <div class="dlg-head"><img data-ax="${a.id}" src="${img(a.id)}" alt=""><div style="min-width:0"><div class="name">${esc(a.name)}</div>
      <div class="meta"><span class="cls" style="background:${cv(a.cls)}">${a.cls}</span><span>#${a.id}</span>${lv2(a) ? `<span class="lvcount">Lv2 ×${lv2(a)}</span>` : ""}${priced(a) && !a.sold ? `<span><b>${peso(a.price)}</b></span>` : ""}</div></div>
      <button class="x" type="button" id="dlgClose" aria-label="Close">×</button></div>
    <div class="bcards">${cards || '<p class="dlg-note">No card data for this Axie.</p>'}</div>
    <p class="dlg-note">Axie Classic cards. Energy is the number in the top-left circle. Lv2 marks an evolved part.</p>`;
  $("#dlgClose").addEventListener("click", () => dlg.close());
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

/* ---------- buyer interactions ---------- */
grid.addEventListener("click", e => {
  const cb = e.target.closest("[data-cards]");
  if (cb) { showCards(cb.dataset.cards); return; }
  if (editing || e.target.closest("a")) return;
  const c = e.target.closest(".card"); if (c) toggle(c.dataset.id);
});
grid.addEventListener("keydown", e => {
  if (editing) return;
  if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("card")) { e.preventDefault(); toggle(e.target.dataset.id); }
});
slots.addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) toggle(b.dataset.rm); });
$("#classChips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; activeClass = b.dataset.c || null; chips(); renderGrid(); });
$("#q").addEventListener("input", renderGrid);
$("#sort").addEventListener("change", renderGrid);
$("#clear").addEventListener("click", () => { team = []; renderGrid(); renderTray(); });
$("#copy").addEventListener("click", () => {
  const text = orderText(), ta = $("#msg"); ta.value = text;
  navigator.clipboard.writeText(text).then(() => toast("Order copied. Send it to Makoy on TikTok."), () => {
    $("#msgWrap").hidden = false; ta.focus(); ta.select(); toast("Copy the message below and send it to me.");
  });
});

/* ---------- seller price editor ---------- */
function markDirty(){ dirty = true; $("#save").disabled = false; }
grid.addEventListener("input", e => {
  const id = e.target.dataset.price; if (!id) return;
  const v = e.target.value.trim(), a = AXIES.find(x => x.id === id);
  a.price = v === "" ? null : Math.max(0, Math.round(Number(v)));
  markDirty();
});
grid.addEventListener("change", e => {
  const id = e.target.dataset.sold; if (!id) return;
  AXIES.find(x => x.id === id).sold = e.target.checked;
  markDirty();
});
$("#editToggle").addEventListener("click", () => {
  editing = !editing;
  $("#editToggle").textContent = editing ? "Done editing" : "Edit prices";
  $("#bulk").hidden = !editing; $("#save").hidden = !editing && !dirty;
  chips(); renderGrid(); renderTray();
});
$("#bulkApply").addEventListener("click", () => {
  const v = Math.round(Number($("#bulkPrice").value));
  if (!(v > 0)) { toast("Type a peso amount first."); return; }
  let n = 0; AXIES.forEach(a => { if (!priced(a)) { a.price = v; n++; } });
  if (!n) { toast("Every Axie already has a price."); return; }
  markDirty(); renderGrid(); toast(`Set ${n} Axies to ${peso(v)}.`);
});

/* ---------- seller mode: one-tap save to the price store (password-protected) ---------- */
const STORE = window.PRICE_STORE;
let sellerPw = null; // kept only while this page is open, never stored
function pricesJson(){
  const out = { ...(window.PRICES || {}) };
  AXIES.forEach(a => { delete out[a.id]; if (priced(a) || a.sold) out[a.id] = { price: priced(a) ? a.price : null, sold: !!a.sold }; });
  return JSON.stringify(out);
}
function showSeller(){
  $("#ownerBar").hidden = false;
  const unpriced = AXIES.filter(a => !priced(a)).length;
  const lentN = AXIES.filter(a => a.lent).length;
  $("#ownerText").innerHTML = `<b>Seller mode.</b> ${unpriced ? `${unpriced} Axie${unpriced === 1 ? " has" : "s have"} no price yet. ` : ""}${lentN ? `${lentN} Axie${lentN === 1 ? " is" : "s are"} lent out (delegated): hidden from buyers until ${lentN === 1 ? "it comes" : "they come"} back, same price. ` : ""}Set prices and mark sold Axies, then press <b>Save</b>. Buyers see changes right away. Just bought or sold an Axie? Press <b>Sync now</b>.`;
  openSales();
}
$("#sellerLink").addEventListener("click", () => { if ($("#ownerBar").hidden) { showSeller(); renderTeams(); $("#ownerBar").scrollIntoView({ behavior: "smooth" }); } else { $("#ownerBar").hidden = true; closeSales(); renderTeams(); } renderCoins(); });
if (location.hash.includes("seller")) showSeller();

async function savePrices(){
  const btn = $("#save"); btn.disabled = true; btn.textContent = "Saving…";
  try {
    const r = await fetch(STORE + "/store/prices", { method: "PUT", headers: { "Content-Type": "application/json", "X-Seller-Password": sellerPw }, body: pricesJson() });
    if (r.status === 401) { sellerPw = null; $("#pwForm").hidden = false; $("#pwMsg").textContent = "Wrong password. Try again."; btn.textContent = "Save"; btn.disabled = false; return askPw(savePrices); }
    if (!r.ok) throw new Error(r.status);
    dirty = false; btn.textContent = "Saved"; $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    toast("Prices saved. Buyers see them now.");
  } catch (e) {
    btn.disabled = false; btn.textContent = "Save";
    toast("Couldn't save. Check your internet, then press Save again.");
  }
}
let pendingAction = null;
function askPw(action){ pendingAction = action; $("#pwForm").hidden = false; $("#pw").focus(); }
$("#save").addEventListener("click", () => {
  if (!STORE) { toast("Saving isn't set up yet."); return; }
  if (!sellerPw) return askPw(savePrices);
  savePrices();
});
async function syncNow(){
  const btn = $("#syncNow"); btn.disabled = true; btn.textContent = "Syncing…";
  try {
    const r = await fetch(STORE + "/store/sync", { method: "POST", headers: { "X-Seller-Password": sellerPw } });
    if (r.status === 401) { sellerPw = null; $("#pwMsg").textContent = "Wrong password. Try again."; btn.disabled = false; btn.textContent = "Sync now"; return askPw(syncNow); }
    if (!r.ok) throw new Error(r.status);
    $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    const j = await r.json();
    toast(`Synced: ${j.count} Axies in your wallet. Reloading…`);
    setTimeout(() => location.reload(), 1500);
  } catch (e) {
    btn.disabled = false; btn.textContent = "Sync now";
    toast("Couldn't sync right now. Try again in a minute. The automatic sync still runs every 15 to 30 minutes.");
  }
}
$("#syncNow").addEventListener("click", () => {
  if (!STORE) return;
  if (!sellerPw) return askPw(syncNow);
  syncNow();
});
async function saveTeams(list, done){
  if (!STORE) return;
  if (!sellerPw) return askPw(() => saveTeams(list, done));
  try {
    const r = await fetch(STORE + "/store/teams", { method: "PUT", headers: { "Content-Type": "application/json", "X-Seller-Password": sellerPw }, body: JSON.stringify(list) });
    if (r.status === 401) { sellerPw = null; $("#pwMsg").textContent = "Wrong password. Try again."; return askPw(() => saveTeams(list, done)); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || r.status);
    $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    TEAMS = j.teams; renderTeams(); toast(done);
  } catch (e) { toast("Couldn't save the team. Check your internet and try again."); }
}
$("#saveTeam").addEventListener("click", () => {
  if (team.length !== 3) { toast("Pick exactly 3 Axies first. They show in the tray at the bottom."); return; }
  const name = $("#teamName").value.replace(/\s+/g, " ").trim();
  if (!name) { toast("Type a name for the team first."); $("#teamName").focus(); return; }
  if (TEAMS.some(t => t.ids.length === 3 && t.ids.every(id => team.includes(id)))) { toast("You already have a ready-made team with these 3 Axies."); return; }
  if (TEAMS.length >= 40) { toast("You have 40 ready-made teams. Delete one first."); return; }
  saveTeams([...TEAMS, { name, ids: [...team] }], `Saved "${name}". Buyers see it now.`).then(() => { if (TEAMS.some(t => t.name === name.slice(0, 40))) $("#teamName").value = ""; });
});
/* ---------- seller: latest 20 sales in a left-side panel (delivered orders, newest first) ---------- */
function closeSales(){ $("#salesBox").hidden = true; document.body.classList.remove("sales-open"); }
// opens with seller mode: shows the sales right away, or a password box in the panel first
function openSales(msg){
  if (sellerPw) return loadSales();
  const box = $("#salesBox"); box.hidden = false; document.body.classList.add("sales-open");
  box.innerHTML = `<div class="head"><h2>Latest sales</h2><button class="btn ghost" type="button" id="salesClose">Close</button></div>
    <form id="salesPw" class="sale"><label for="salesPwIn"><b>Seller password</b> to see your sales</label>
      <input type="password" id="salesPwIn" autocomplete="current-password" style="width:100%;margin:8px 0;font:600 14px var(--body);color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:9px 10px">
      <button class="btn" type="submit">Show my sales</button>
      ${msg ? `<p style="color:var(--warn);margin:8px 0 0">${esc(msg)}</p>` : ""}</form>`;
}
async function loadSales(){
  if (!sellerPw) return openSales();
  const box = $("#salesBox"), btn = $("#salesBtn");
  box.hidden = false; document.body.classList.add("sales-open");
  box.innerHTML = `<div class="head"><h2>Latest sales</h2><button class="btn ghost" type="button" id="salesClose">Close</button></div><p>Loading sales…</p>`;
  btn.disabled = true;
  try {
    const r = await fetch(STORE + "/store/sales", { cache: "no-store", headers: { "X-Seller-Password": sellerPw } });
    if (r.status === 401) { sellerPw = null; return openSales("Wrong password. Try again."); }
    if (!r.ok) throw new Error();
    $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    const d = await r.json(), when = t => new Date(t).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });
    const item = (s, i) => s.kind === "token"
      ? `<div class="it"><div class="coin">${esc(i.id)}</div><b>${peso(i.price)}</b>${esc(i.name || "")}</div>`
      : `<a class="it" href="https://app.axieinfinity.com/marketplace/axies/${esc(i.id)}/" target="_blank" rel="noopener" title="Open #${esc(i.id)} on the Marketplace">
          <img src="${imgFull(esc(i.id))}" alt="Axie #${esc(i.id)}" loading="lazy" onerror="this.style.visibility='hidden'"><b>${peso(i.price)}</b>#${esc(i.id)}</a>`;
    const cards = d.sales.map(s => `<div class="sale">
      <div class="who"><b>${esc(s.name || "No name")}</b><span class="tot">${peso(s.total)}</span></div>
      <div class="meta">${when(s.at)}${s.test ? " · 🧪 test" : ""} · ${s.items.length} item${s.items.length === 1 ? "" : "s"}</div>
      <div class="meta">Wallet <span class="mono">${esc(s.ronin.slice(0, 6) + "…" + s.ronin.slice(-4))}</span> · Order <span class="mono">${esc(s.code)}</span></div>
      <div class="its">${s.items.map(i => item(s, i)).join("")}</div>
      ${s.tx ? `<div class="links"><a href="https://app.roninchain.com/tx/${esc(s.tx)}" target="_blank" rel="noopener">Proof it was sent ↗</a></div>` : ""}
    </div>`).join("");
    box.innerHTML = `<div class="head"><h2>Latest ${d.sales.length} sale${d.sales.length === 1 ? "" : "s"}</h2>
      <button class="btn ghost" type="button" id="salesClose">Close</button>
      <div class="sum">All delivered sales (last 180 days): <b>${d.total}</b> · <b>${peso(d.totalPesos)}</b>${d.sales.some(s => s.test) ? " (🧪 tests not counted)" : ""}</div></div>`
      + (d.sales.length ? cards : "<p>No delivered sales yet.</p>");
  } catch { box.querySelector("p").textContent = "Couldn't load sales. Try again in a minute."; }
  finally { btn.disabled = false; }
}
$("#salesBtn").addEventListener("click", () => { if (!$("#salesBox").hidden) return closeSales(); loadSales(); });
$("#salesBox").addEventListener("click", e => { if (e.target.closest("#salesClose")) closeSales(); });
$("#salesBox").addEventListener("submit", e => {
  e.preventDefault();
  const pw = $("#salesPwIn").value; if (!pw) return;
  sellerPw = pw; remember("axieSeller", "1"); $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
  loadSales(); loadCoins();
});
$("#pwForm").addEventListener("submit", e => {
  e.preventDefault();
  sellerPw = $("#pw").value; $("#pw").value = ""; remember("axieSeller", "1"); // your own visits don't count as viewers on the dashboard
  if (sellerPw) { (pendingAction || savePrices)(); loadCoins(); if ($("#salesPw")) loadSales(); }
});
window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
if (window.SYNC && window.SYNC.syncedAt) $("#syncNote").textContent = "Axie list updated " + new Date(window.SYNC.syncedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });

/* ---------- checkout: buyer pays GCash, the seller approves in Telegram, the bot sends the Axies ---------- */
const payDlg = $("#payDlg"), payBody = $("#payBody"), orderBar = $("#orderBar");
const FINAL = ["sent", "rejected", "expired"];
let curOrder = null, pollT = null, tickT = null;
const okRonin = s => { const v = String(s || "").trim().replace(/^ronin:/i, "0x"); return /^0x[0-9a-fA-F]{40}$/.test(v) ? v.toLowerCase() : null; };
const roninShow = a => "ronin:" + a.slice(2);
const remember = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch(e) {} };
const recall = k => { try { return localStorage.getItem(k) || ""; } catch(e) { return ""; } };
if (window.CHECKOUT) { $("#checkout").hidden = false; document.body.classList.add("has-checkout"); }
function showShopState(){
  const closed = !!window.SHOP_CLOSED;
  $("#closedNote").hidden = !(closed && window.CHECKOUT);
  $("#checkout").textContent = closed ? "Shop closed · back soon" : "Checkout · Pay with GCash";
  $("#shopToggle").textContent = closed ? "🌙 Shop is CLOSED · tap to open" : "✅ Shop is OPEN · tap to close";
  renderTray();
}
async function toggleShop(){
  const btn = $("#shopToggle"), open = !!window.SHOP_CLOSED; btn.disabled = true;
  try {
    const r = await fetch(STORE + "/shop-open", { method: "POST", headers: { "Content-Type": "application/json", "X-Seller-Password": sellerPw }, body: JSON.stringify({ open }) });
    if (r.status === 401) { sellerPw = null; $("#pwMsg").textContent = "Wrong password. Try again."; btn.disabled = false; return askPw(toggleShop); }
    if (!r.ok) throw new Error(r.status);
    $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    window.SHOP_CLOSED = (await r.json()).closed; showShopState(); renderCoins();
    toast(window.SHOP_CLOSED ? "Shop closed. Buyers can browse but not check out." : "Shop open. Buyers can check out again.");
  } catch (e) { toast("Couldn't change it. Check your internet and try again."); }
  btn.disabled = false;
}
$("#shopToggle").addEventListener("click", () => { if (!sellerPw) return askPw(toggleShop); toggleShop(); });
showShopState();
payBody.addEventListener("input", () => payBody.querySelectorAll(".err").forEach(e => e.textContent = ""));

// phone screenshots can be several MB: resize to max 1600px and send as JPEG
async function shrink(file){
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("resize")), "image/jpeg", 0.85));
}
async function api(path, opts){
  const r = await fetch(STORE + path, { cache: "no-store", ...opts, headers: { "Content-Type": "application/json", ...((opts && opts.headers) || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong. Check your internet and try again."), { data: j });
  return j;
}
const head = t => `<div class="pay-head"><h2>${t}</h2><button class="x" type="button" data-close aria-label="Close">×</button></div>`;
const itemsHtml = items => `<ul class="pay-items">${items.map(i => `<li><span>${esc(i.name)}${i.token ? "" : ` <span class="id">#${i.id}</span>`}</span><b>${peso(i.price)}</b></li>`).join("")}</ul>`;
const what = o => o && o.kind === "token" ? o.items[0].token : "Axies"; // "Axies" or the coin, e.g. "AXS"

function openCheckout(){
  if (curOrder && !FINAL.includes(curOrder.status)) return showOrder(curOrder);
  if (!team.length) return;
  renderForm();
  if (!payDlg.open) payDlg.showModal();
}

function renderForm(){
  const m = byId(), items = team.map(id => ({ id, name: m[id].name, price: m[id].price }));
  payBody.innerHTML = `${head("Checkout")}${itemsHtml(items)}
    <div class="pay-total"><span>Total</span><span class="big">${peso(items.reduce((s, i) => s + i.price, 0))}</span></div>
    <form id="coForm" class="pay" style="padding:0" novalidate>
      <label class="f">Your name<span class="h">The name on your GCash account, so I can match your payment.</span>
        <input type="text" id="coName" maxlength="60" autocomplete="off" placeholder="e.g. Juan D."></label>
      <label class="f">Your Ronin wallet address<span class="h">In the Ronin Wallet app, tap your address to copy it. It starts with ronin: or 0x.</span>
        <input type="text" class="mono" id="coAddr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ronin:…"></label>
      <label class="chk"><input type="checkbox" id="coOk"><span>My address is correct. Axies sent to a wrong address can't be returned.</span></label>
      <p class="err" id="coErr" role="alert"></p>
      <button class="btn" type="submit" id="coGo">Place order</button>
      <p class="note">Next you pay with GCash. Your Axies are held for you for 30 minutes.</p>
    </form>`;
  $("#coForm").addEventListener("submit", async e => {
    e.preventDefault();
    const err = t => { $("#coErr").textContent = t; };
    const name = $("#coName").value.replace(/\s+/g, " ").trim();
    if (name.length < 2) return err("Type your name (the name on your GCash).");
    const ronin = okRonin($("#coAddr").value);
    if (!ronin) return err("That Ronin address doesn't look right. Copy it again from the Ronin Wallet app.");
    if (!$("#coOk").checked) return err("Tick the box to confirm your address.");
    const go = $("#coGo"); go.disabled = true; go.textContent = "Placing order…"; err("");
    try {
      const o = await api("/order", { method: "POST", body: JSON.stringify({ ids: team, ronin, name }) });
      setOrder(o); showOrder(o);
    } catch (x) {
      go.disabled = false; go.textContent = "Place order"; err(x.message);
      const gone = x.data && x.data.unavailable;
      if (gone && gone.length) { team = team.filter(id => !gone.includes(id)); renderGrid(); renderTray(); }
    }
  });
}

function setOrder(o){
  curOrder = o; remember("axieOrder", o.code);
  history.replaceState(null, "", "#order=" + o.code);
  orderBar.hidden = payDlg.open || FINAL.includes(o.status);
  orderBar.textContent = o.status === "awaiting_payment" ? `Order ${o.code}: waiting for your GCash payment →` : `Order ${o.code}: ${o.status === "checking" ? "checking your payment" : "sending your " + what(o)} →`;
}

function showOrder(o){
  clearInterval(tickT); clearTimeout(pollT);
  const linkBtn = `<button class="btn ghost" type="button" data-link>Copy link to this order</button>`;
  if (o.status === "awaiting_payment") {
    const g = o.gcash || {};
    payBody.innerHTML = `${head("Pay with GCash")}
      <p class="note">Order <b>${o.code}</b> · <span class="timer" id="coTimer"></span> left to pay</p>
      <div class="pay-total"><span>Send exactly</span><span class="big">${peso(o.total)}${o.kind === "token" ? " PHP" : ""}</span></div>
      ${g.qr ? `<img class="qr" src="${STORE}/gcash-qr" alt="GCash QR code to pay">` : ""}
      ${g.number ? `<div class="gc"><div class="row"><span>GCash name</span><b>${esc(g.name || "")}</b></div>
        <span class="lbl">GCash number</span><div class="numrow"><span class="num">${esc(g.number)}</span><button class="btn ghost" type="button" data-copy="${esc(g.number.replace(/\s/g, ""))}">Copy number</button></div></div>` : ""}
      <p class="note">After paying, take a <b>screenshot of your GCash receipt</b> and upload it here.</p>
      <form id="refForm" class="pay" style="padding:0" novalidate>
        <label class="f">GCash receipt screenshot<input type="file" id="coShot" accept="image/*"></label>
        <img id="coPrev" class="qr" alt="Your receipt" hidden style="aspect-ratio:auto;max-height:260px">
        <p class="err" id="refErr" role="alert"></p>
        <button class="btn" type="submit" id="refGo">Send receipt</button>
      </form>
      <p class="note">Your ${what(o)} will be sent to:</p><div class="addr">${roninShow(o.ronin)}</div>`;
    const tick = () => {
      const left = Math.max(0, o.payBy - Date.now());
      const el = $("#coTimer"); if (el) el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`;
      if (!left) { clearInterval(tickT); refreshOrder(); }
    };
    tick(); tickT = setInterval(tick, 1000);
    let shot = null;
    $("#coShot").addEventListener("change", async e => {
      const f = e.target.files[0]; $("#refErr").textContent = ""; shot = null; $("#coPrev").hidden = true;
      if (!f) return;
      if (!/^image\//.test(f.type)) { $("#refErr").textContent = "Choose a screenshot (an image)."; return; }
      try { shot = await shrink(f); } catch (x) { shot = f; }
      $("#coPrev").src = URL.createObjectURL(shot); $("#coPrev").hidden = false;
    });
    $("#refForm").addEventListener("submit", async e => {
      e.preventDefault();
      if (!shot) { $("#refErr").textContent = "Upload the screenshot of your GCash receipt first."; return; }
      const go = $("#refGo"); go.disabled = true; go.textContent = "Sending…";
      try {
        const fd = new FormData(); fd.append("receipt", shot, "receipt.jpg");
        const r = await fetch(`${STORE}/order/${o.code}/paid`, { method: "POST", body: fd });
        const n = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(n.error || "Couldn't send. Check your internet and try again."), { data: n });
        setOrder(n); showOrder(n);
      } catch (x) { go.disabled = false; go.textContent = "Send receipt"; $("#refErr").textContent = x.message; if (x.data && x.data.order) { setOrder(x.data.order); showOrder(x.data.order); } }
    });
  } else if (o.status === "checking" || o.status === "sending" || o.status === "problem") {
    const checking = o.status === "checking";
    const w = what(o), are = o.kind === "token" ? "is" : "are";
    payBody.innerHTML = `${head(checking ? "Receipt sent" : "Sending your " + w)}
      <div class="state"><div class="spin" aria-hidden="true"></div>
        <h3>${checking ? "Checking your payment" : `Sending your ${w}…`}</h3>
        <p class="note">${checking
          ? `I got your receipt and I'm checking my GCash for <b>${peso(o.total)}</b>. Once it's confirmed, your ${w} ${are} sent to your wallet automatically.`
          : o.status === "problem" ? `This is taking longer than usual. I'm on it, and your ${w} ${are} still held for you.` : "Your payment is confirmed. This takes about a minute."}</p></div>
      ${itemsHtml(o.items)}
      <p class="note">You can close this page. Open the order link again any time to see the status.</p>${linkBtn}`;
    pollT = setTimeout(refreshOrder, checking ? 8000 : 4000);
  } else if (o.status === "sent" && o.kind === "token") {
    const it = o.items[0], t = o.txs[it.token];
    payBody.innerHTML = `${head("Done!")}
      <div class="state"><div class="ic" aria-hidden="true">✅</div><h3>${o.confirmed ? `Your ${esc(it.name)} is in your wallet` : `Your ${esc(it.name)} is on the way`}</h3>
        <p class="note">Open your Ronin Wallet app to see it. Thank you for buying!</p></div>
      ${itemsHtml(o.items)}
      ${t && t.hash ? `<a class="btn ghost" href="https://app.roninchain.com/tx/${t.hash}" target="_blank" rel="noopener">Proof on the Ronin explorer ↗</a>` : ""}
      <p class="note">Sent to this Ronin address:</p><div class="addr">${roninShow(o.ronin)}</div>
      <button class="btn" type="button" data-done>Done</button>`;
    if (!o.confirmed) pollT = setTimeout(refreshOrder, 5000);
    loadCoins();
  } else if (o.status === "sent") {
    payBody.innerHTML = `${head("Done!")}
      <div class="state"><div class="ic" aria-hidden="true">✅</div><h3>${o.confirmed ? "Your Axies are in your wallet" : "Your Axies are on the way"}</h3>
        <p class="note">Open Axie Classic to use them. Thank you for buying!</p></div>
      <ul class="pay-items">${o.items.map(i => { const t = o.txs[i.id]; return `<li><span>${esc(i.name)} <span class="id">#${i.id}</span></span><span class="links"><a href="https://app.axieinfinity.com/marketplace/axies/${i.id}/" target="_blank" rel="noopener">Marketplace ↗</a>${t && t.hash ? ` · <a href="https://app.roninchain.com/tx/${t.hash}" target="_blank" rel="noopener">Proof ↗</a>` : ""}</span></li>`; }).join("")}</ul>
      <p class="note">Sent to this Ronin address. Tap <b>Marketplace</b> to see the Axie's owner, or check all Axies in this wallet:</p>
      <div class="addr">${roninShow(o.ronin)}</div>
      <a class="btn ghost" href="https://app.axieinfinity.com/profile/${roninShow(o.ronin)}/axies/" target="_blank" rel="noopener">See Axies in this wallet ↗</a>
      <button class="btn" type="button" data-done>Done</button>`;
    if (!o.confirmed) pollT = setTimeout(refreshOrder, 5000);
    const ids = o.items.map(i => i.id);
    AXIES.forEach(a => { if (ids.includes(a.id)) a.sold = true; });
    team = team.filter(id => !ids.includes(id)); renderGrid(); renderTray();
  } else {
    const rejected = o.status === "rejected";
    payBody.innerHTML = `${head(rejected ? "Payment not accepted" : "Time's up")}
      <div class="state"><div class="ic" aria-hidden="true">${rejected ? "❌" : "⏰"}</div>
        <p class="note">${rejected
          ? `Your payment for order <b>${o.code}</b> was not accepted.</p>
        ${o.reason ? `<div class="addr" style="font-family:var(--body);white-space:normal"><b>Reason:</b> ${esc(o.reason)}</div>` : ""}
        <p class="note">If you think this is a mistake, message me on TikTok (<a href="https://www.tiktok.com/@makoyey" target="_blank" rel="noopener"><b>Makoy</b></a>) with your order code and GCash receipt.`
          : `The 30 minutes to pay ran out, so the ${what(o)} ${o.kind === "token" ? "was" : "were"} released. You can order again.`}</p></div>
      <button class="btn" type="button" data-done>${rejected ? "Close" : "Start over"}</button>`;
  }
  if (!payDlg.open) payDlg.showModal();
  orderBar.hidden = true;
}

async function refreshOrder(){
  if (!curOrder) return;
  try { const o = await api("/order/" + curOrder.code); setOrder(o); if (payDlg.open) showOrder(o); }
  catch (x) { if (payDlg.open && !FINAL.includes(curOrder.status)) pollT = setTimeout(refreshOrder, 10000); }
}

payBody.addEventListener("click", e => {
  if (e.target.closest("[data-close]")) return payDlg.close();
  const c = e.target.closest("[data-copy]");
  if (c) navigator.clipboard.writeText(c.dataset.copy).then(() => toast("GCash number copied."), () => {});
  if (e.target.closest("[data-link]")) navigator.clipboard.writeText(location.href.split("#")[0] + "#order=" + curOrder.code).then(() => toast("Order link copied. Keep it to check your order."), () => {});
  if (e.target.closest("[data-done]")) { remember("axieOrder", null); curOrder = null; history.replaceState(null, "", location.pathname); payDlg.close(); }
});
payDlg.addEventListener("click", e => { if (e.target === payDlg) payDlg.close(); });
payDlg.addEventListener("close", () => {
  clearInterval(tickT); clearTimeout(pollT);
  if (curOrder && !FINAL.includes(curOrder.status)) setOrder(curOrder);
});
orderBar.addEventListener("click", () => curOrder && (showOrder(curOrder), refreshOrder()));
$("#checkout").addEventListener("click", openCheckout);

/* ---------- crypto shelf: SLP, AXS, WETH, RON for GCash; same checkout, the Worker sends the coins ---------- */
let COINS = null;
// ₱ with sensible decimals: ₱105,580 · ₱43.20 · ₱0.0275
const pesoRate = n => "₱" + (n >= 100 ? Math.round(n).toLocaleString("en-PH") : n >= 1 ? n.toFixed(2) : n.toFixed(4));
const coinQty = (c, pesos) => { const k = 10 ** Math.min(6, c.dec); return Math.floor(pesos / c.price * k) / k; };
const qtyText = (n, sym) => `${n.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${sym}`;
const coinMax = c => Math.min(COINS.max, Math.floor((c.stock || 0) * c.price));
// seller-mode test orders may be as small as testMin (₱20); buyers need COINS.min (₱300)
const testing = () => isSeller() && !!sellerPw && !!COINS.testMin;
const coinMin = () => testing() ? COINS.testMin : COINS.min;
const coinOk = c => c.price > 0 && coinMax(c) >= coinMin();
async function loadCoins(){
  if (!STORE) return;
  try {
    const r = await fetch(STORE + "/store/tokens", { cache: "no-store", headers: sellerPw && isSeller() ? { "X-Seller-Password": sellerPw } : {} });
    if (r.ok) COINS = await r.json();
  } catch (e) {}
  renderCoins();
}
function renderCoins(){
  const sec = $("#coinSec");
  if (!COINS || !COINS.tokens) { sec.hidden = true; return; }
  const seller = isSeller();
  if (seller && !sellerPw) {
    // seller mode before the password: the shelf may still be hidden from buyers, so show only the unlock button
    sec.hidden = false;
    $("#coinNote").innerHTML = "<b>Seller:</b> enter your password to see and test the crypto shelf.";
    $("#coins").innerHTML = `<button class="btn ghost" type="button" id="coinUnlock">Show crypto (password)</button>`;
    return;
  }
  // buyers see every coin the seller has For sale (the Worker drops the others); out-of-stock ones show Sold out
  const shown = seller ? COINS.tokens : COINS.tokens.filter(c => c.price > 0 || COINS.paused);
  sec.hidden = !shown.length;
  $("#coinNote").innerHTML = `Pay ${peso(COINS.min)} to ${peso(COINS.max)} with GCash. The coins are sent to your Ronin wallet once I confirm your payment.`
    + (COINS.paused ? " <b>Prices are updating, try again in a few minutes.</b>" : "")
    + (seller ? `<br><b>Seller:</b> ${COINS.public ? "✅ Buyers can see this section." : "🧪 <b>Test mode: only you see this section.</b> Buyers see nothing until you tap the button below."}
      You can test-buy from ${peso(COINS.testMin || COINS.min)} (buyers: ${peso(COINS.min)}). Price = market price + your markup. Coins with less than ${peso(COINS.min)} in stock show as Sold out to buyers. 3 RON always stays in the wallet for fees.
      <br><button class="btn ${COINS.public ? "ghost" : ""}" type="button" id="coinPublic" style="margin-top:8px">${COINS.public ? "Hide crypto from buyers" : "Show crypto to buyers (go live)"}</button>` : "");
  const can = !!window.CHECKOUT && !window.SHOP_CLOSED;
  $("#coins").innerHTML = shown.map(c => {
    const ok = coinOk(c);
    return `<article class="coin ${ok ? "" : "off"}">
      <div><div class="sym">${c.sym}</div><div class="cn">${esc(c.name)}</div></div>
      ${c.price ? `<div class="rate">${pesoRate(c.price)} <span class="sub">PHP per ${c.sym}</span></div>
        <div class="sub">${peso(COINS.min)} PHP gets you ≈ ${qtyText(coinQty(c, COINS.min), c.sym)}</div>` : `<div class="sub">Price updating…</div>`}
      <div class="sub">${c.stock == null ? "" : ok ? `In stock: up to ${peso(coinMax(c))} PHP per order` : "<b>Sold out</b> · back soon"}</div>
      ${ok ? `<button class="btn" type="button" data-coin="${c.sym}" ${can ? "" : "disabled"}>${!window.CHECKOUT ? "Message me to buy" : window.SHOP_CLOSED ? "Shop closed" : "Buy " + c.sym}</button>` : ""}
      ${seller && c.markup != null ? `<div class="sell">
        <label><input type="checkbox" data-con="${c.sym}" ${c.on ? "checked" : ""}> For sale</label>
        <label>Markup <input type="number" step="0.5" min="-20" max="100" data-cmk="${c.sym}" value="${c.markup}">%</label>
        <span class="sub" style="width:100%">Market ${c.market ? pesoRate(c.market) : "?"} · wallet stock ${c.stock == null ? "?" : qtyText(c.stock, c.sym)}</span></div>` : ""}
    </article>`;
  }).join("") + (!seller ? "" : sellerPw ? `<button class="btn ghost" type="button" id="coinSave">Save crypto settings</button>` : `<button class="btn ghost" type="button" id="coinUnlock">Change markups (password)</button>`);
}
async function saveCoins(){
  const body = {};
  document.querySelectorAll("[data-cmk]").forEach(i => { const s = i.dataset.cmk; body[s] = { markup: Number(i.value), on: document.querySelector(`[data-con="${s}"]`).checked }; });
  try {
    const r = await fetch(STORE + "/store/tokens", { method: "PUT", headers: { "Content-Type": "application/json", "X-Seller-Password": sellerPw }, body: JSON.stringify(body) });
    if (r.status === 401) { sellerPw = null; $("#pwMsg").textContent = "Wrong password. Try again."; return askPw(saveCoins); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "save");
    $("#pwForm").hidden = true; $("#pwMsg").textContent = "";
    COINS = j; renderCoins(); toast("Crypto settings saved. Buyers see the new prices now.");
  } catch (e) { toast(e.message !== "save" && /%/.test(e.message) ? e.message : "Couldn't save. Check your internet and try again."); }
}
async function setCoinsPublic(on){
  if (on && !confirm("Show the crypto section to all buyers now?")) return;
  try {
    const r = await fetch(STORE + "/store/tokens", { method: "PUT", headers: { "Content-Type": "application/json", "X-Seller-Password": sellerPw }, body: JSON.stringify({ public: on }) });
    if (r.status === 401) { sellerPw = null; $("#pwMsg").textContent = "Wrong password. Try again."; return askPw(() => setCoinsPublic(on)); }
    if (!r.ok) throw new Error(r.status);
    COINS = await r.json(); renderCoins();
    toast(on ? "Crypto is live. Buyers can see it now." : "Crypto hidden. Only you see it.");
  } catch (e) { toast("Couldn't change it. Check your internet and try again."); }
}
$("#coinSec").addEventListener("click", e => { const b = e.target.closest("#coinPublic"); if (b) setCoinsPublic(!COINS.public); });
$("#coins").addEventListener("click", e => {
  if (e.target.closest("#coinUnlock")) return askPw(loadCoins);
  if (e.target.closest("#coinSave")) { if (!sellerPw) return askPw(saveCoins); return saveCoins(); }
  const b = e.target.closest("[data-coin]"); if (b) openCoin(b.dataset.coin);
});
function openCoin(sym){
  if (curOrder && !FINAL.includes(curOrder.status)) { toast("Finish or close your open order first."); return showOrder(curOrder); }
  const c = COINS.tokens.find(x => x.sym === sym); if (!c) return;
  const min = coinMin(), max = coinMax(c), start = Math.min(max, Math.max(min, 500));
  payBody.innerHTML = `${head("Buy " + c.sym)}
    ${testing() ? `<p class="note">🧪 <b>Test order (seller mode).</b> It works for real: pay yourself, upload any screenshot, approve in Telegram, and the coins are sent from the store wallet. Use your own 2nd wallet as the address.</p>` : ""}
    <p class="note"><b>${pesoRate(c.price)} PHP</b> per ${c.sym}. The price is locked when you place the order.</p>
    <form id="coForm" class="pay" style="padding:0" novalidate>
      <label class="f">How much do you want to pay? (PHP)<span class="h">${peso(min)} to ${peso(max)} PHP, whole pesos.</span>
        <input type="number" id="coPesos" min="${min}" max="${max}" step="1" inputmode="numeric" value="${start}"></label>
      <div class="coin-get"><span>You pay</span><span class="big" id="coPay"></span></div>
      <div class="coin-get"><span>You get about</span><span class="big" id="coGet"></span></div>
      <label class="f">Your name<span class="h">The name on your GCash account, so I can match your payment.</span>
        <input type="text" id="coName" maxlength="60" autocomplete="off" placeholder="e.g. Juan D."></label>
      <label class="f">Your Ronin wallet address<span class="h">In the Ronin Wallet app, tap your address to copy it. It starts with ronin: or 0x.</span>
        <input type="text" class="mono" id="coAddr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ronin:…"></label>
      <label class="chk"><input type="checkbox" id="coOk"><span>My address is correct. Coins sent to a wrong address can't be returned.</span></label>
      <p class="err" id="coErr" role="alert"></p>
      <button class="btn" type="submit" id="coGo">Place order</button>
      <p class="note">Next you pay with GCash. You have 30 minutes to pay.</p>
    </form>`;
  const pesosIn = $("#coPesos");
  const upd = () => { const p = Math.round(Number(pesosIn.value)); $("#coPay").textContent = p > 0 ? peso(p) + " PHP" : "–"; $("#coGet").textContent = p >= min && p <= max ? qtyText(coinQty(c, p), c.sym) : "–"; };
  pesosIn.addEventListener("input", upd); upd();
  $("#coForm").addEventListener("submit", async e => {
    e.preventDefault();
    const err = t => { $("#coErr").textContent = t; };
    const pesos = Math.round(Number(pesosIn.value));
    if (!(pesos >= min && pesos <= max)) return err(`Type an amount from ${peso(min)} to ${peso(max)}.`);
    const name = $("#coName").value.replace(/\s+/g, " ").trim();
    if (name.length < 2) return err("Type your name (the name on your GCash).");
    const ronin = okRonin($("#coAddr").value);
    if (!ronin) return err("That Ronin address doesn't look right. Copy it again from the Ronin Wallet app.");
    if (!$("#coOk").checked) return err("Tick the box to confirm your address.");
    const go = $("#coGo"); go.disabled = true; go.textContent = "Placing order…"; err("");
    try {
      const o = await api("/order", { method: "POST", body: JSON.stringify({ token: c.sym, pesos, ronin, name }), headers: testing() ? { "X-Seller-Password": sellerPw } : {} });
      setOrder(o); showOrder(o); loadCoins();
    } catch (x) { go.disabled = false; go.textContent = "Place order"; err(x.message); loadCoins(); }
  });
  if (!payDlg.open) payDlg.showModal();
}

// reopen an order from its link (#order=CODE) or from this phone's last order
(async () => {
  const code = (location.hash.match(/order=([A-Z2-9]{8})/) || [])[1] || recall("axieOrder");
  if (!code || !STORE) return;
  try {
    const o = await api("/order/" + code);
    curOrder = o;
    if (location.hash.includes(code) || !FINAL.includes(o.status)) showOrder(o);
    else remember("axieOrder", null);
  } catch (e) { remember("axieOrder", null); }
})();

chips(); renderGrid(); renderTray(); loadCoins();

/* ---------- shop dashboard: tell the shop "someone is looking" every 30 s (no personal data; city comes from Cloudflare) ---------- */
(() => {
  if (!STORE) return;
  let sid = ""; try { sid = sessionStorage.getItem("axieSid") || ""; } catch(e) {}
  if (!/^[a-z0-9]{8,24}$/.test(sid)) { sid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { sessionStorage.setItem("axieSid", sid); } catch(e) {} }
  const where = () => {
    if (location.hash.includes("seller")) return "seller mode";
    if (payDlg.open) {
      const st = curOrder && curOrder.status;
      return !curOrder ? "checkout form" : ({ awaiting_payment: "paying (GCash)", checking: "waiting for approval", sending: "receiving Axies", sent: "order done", rejected: "order rejected", expired: "order expired" }[st] || st);
    }
    if (teamDlg.open) return "viewing team";
    return team.length ? `browsing · ${team.length} picked` : "browsing";
  };
  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch(e) {}
  const beat = () => {
    if (document.visibilityState !== "visible") return;
    fetch(STORE + "/beat", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ sid, page: where(), ref, seller: recall("axieSeller") === "1" || location.hash.includes("seller") }) }).catch(() => {});
  };
  beat(); setInterval(beat, 30000);
  document.addEventListener("visibilitychange", beat);
})();
