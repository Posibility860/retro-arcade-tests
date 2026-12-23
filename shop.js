// Shop popup, close gauntlet, battle pass, locker, fake ads and loading screen.
// Nothing here can take real money: every Buy button ends on a "message the developer" screen with no link.
(() => {
'use strict';
const C = window.CATALOG, L = C.lines;
const wrap = document.getElementById('wrap');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('mps_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mps_' + k, JSON.stringify(v)); } catch (e) {} },
};

// ---------- settings (the panel will edit these later) ----------
const CFG = Object.assign({
  popupMin: 120, popupMax: 300,      // seconds of play between random popups
  pauseWhileOpen: true,
  adSkipSeconds: 5, adEvery: 2,      // ad after every Nth maze clear
  popupAdChance: 0.6,
  seasonDays: 30,
}, store.get('cfg', {}));

// ---------- ownership state ----------
const S = {
  granted: new Set(store.get('granted', [])),
  revoked: new Set(store.get('revoked', [])),
  equip: store.get('equip', {}),           // slot -> item id
  premium: store.get('premium', false),
  adsFree: store.get('adsFree', false),
  seasonEnd: store.get('seasonEnd', Date.now() + CFG.seasonDays * 864e5),
};
if (!store.get('seasonEnd', 0)) store.set('seasonEnd', S.seasonEnd);
const host = () => window.MPHost || { level: () => 1 };
const ITEMS = {};
C.pass.forEach(t => { ITEMS[t.free.id] = t.free; ITEMS[t.prem.id] = t.prem; });
const slotOf = (it) => it.type === 'ghost' ? 'ghost:' + it.fx : it.type;
function saveState() {
  store.set('granted', [...S.granted]); store.set('revoked', [...S.revoked]); store.set('equip', S.equip);
  store.set('premium', S.premium); store.set('adsFree', S.adsFree);
}
function owned(id) {
  const it = ITEMS[id]; if (!it) return false;
  if (S.revoked.has(id)) return false;
  if (S.granted.has(id)) return true;
  if (it.track === 'free') return host().level() >= it.tier;
  return S.premium && host().level() >= it.tier;
}
function cleanEquip() { for (const s of Object.keys(S.equip)) if (!owned(S.equip[s])) delete S.equip[s]; }
const SHOP = {};
function emitS(k, d) { try { const h = window.MPHost; if (h && h.onEvent) h.onEvent(k, d || {}); } catch (e) {} }
SHOP.owned = owned;
SHOP.equipped = () => {
  cleanEquip(); const out = {};
  for (const s of Object.keys(S.equip)) { const it = ITEMS[S.equip[s]]; if (!it) continue; if (it.type === 'ghost') out['ghost:' + it.fx] = true; else out[it.type] = it.fx || it.name; }
  if (out.skin === 'cosmic') out.trail = out.trail || 'crown';
  return out;
};
SHOP.xpMult = () => {
  let pct = 0; for (const t of C.pass) if (t.free.type === 'xp' && owned(t.free.id)) pct += t.free.val;
  return 1 + pct / 100;
};
SHOP.equippedTitle = () => { cleanEquip(); const it = ITEMS[S.equip.title]; return it ? it.name.replace('Title: ', '') : ''; };

// ---------- styles ----------
const css = document.createElement('style');
css.textContent = `
#wrap { --u: min(1vh, 0.907vw); }
#shopRoot { position:absolute; inset:0; z-index:5; display:none; font-family:"Courier New",monospace; color:#e8ecff; }
#shopRoot.on { display:block; }
#shopRoot .back { position:absolute; inset:0; background:rgba(3,3,10,.82); }
#shopRoot .win { position:absolute; left:6%; right:6%; top:5%; bottom:5%; background:#0b0b1a; border:calc(var(--u)*.45) solid #ff4fd8; box-shadow:0 0 calc(var(--u)*3) #ff4fd8, inset 0 0 calc(var(--u)*4) rgba(255,79,216,.25); display:flex; flex-direction:column; overflow:hidden; }
#shopRoot .win.full { left:0; right:0; top:0; bottom:0; border-width:calc(var(--u)*.6); }
#shopRoot .head { padding:calc(var(--u)*1.4) calc(var(--u)*2) calc(var(--u)*.6); text-align:center; }
#shopRoot .head h1 { margin:0; font-size:calc(var(--u)*3.3); color:#ffd400; text-shadow:0 0 calc(var(--u)*1.2) #ffd400; letter-spacing:.05em; }
#shopRoot .head p { margin:calc(var(--u)*.5) 0 0; font-size:calc(var(--u)*1.9); color:#ffb3f0; }
#shopRoot .bigx { position:absolute; right:calc(var(--u)*1); top:calc(var(--u)*.8); width:calc(var(--u)*5.2); height:calc(var(--u)*5.2); background:#b3121e; color:#fff; border:0; font:bold calc(var(--u)*4) "Courier New",monospace; cursor:pointer; box-shadow:0 0 calc(var(--u)*1.2) #ff2a3a; z-index:3; line-height:1; }
#shopRoot .bigx:active { transform:translateY(1px); }
#shopRoot .tinyx { position:absolute; width:calc(var(--u)*1.7); height:calc(var(--u)*1.7); background:#1e1e30; color:#8d92b8; border:1px solid #3a3d5c; font:calc(var(--u)*1.3) "Courier New",monospace; line-height:1; cursor:pointer; z-index:4; padding:0; }
#shopRoot .tabs { display:flex; gap:calc(var(--u)*1); padding:0 calc(var(--u)*2); }
#shopRoot .tab { flex:1; padding:calc(var(--u)*.9); background:#17172b; border:calc(var(--u)*.25) solid #2f3060; color:#b9bfff; font:bold calc(var(--u)*2) "Courier New",monospace; cursor:pointer; }
#shopRoot .tab.on { background:#2b1a4d; color:#fff; border-color:#ff4fd8; }
#shopRoot .body { flex:1; overflow-y:auto; padding:calc(var(--u)*1.5) calc(var(--u)*2); }
#shopRoot .body::-webkit-scrollbar { width:calc(var(--u)*1); } #shopRoot .body::-webkit-scrollbar-thumb { background:#ff4fd8; }
#shopRoot .loot { display:block; width:100%; margin-bottom:calc(var(--u)*1.6); padding:calc(var(--u)*2.2); border:calc(var(--u)*.4) dashed #fff; color:#fff; font:bold calc(var(--u)*3) "Courier New",monospace; cursor:pointer; animation:lootpulse .7s infinite alternate; text-shadow:0 0 calc(var(--u)*1) #000; }
@keyframes lootpulse { from { background:#ff2ea6; transform:scale(1); } to { background:#ffae00; transform:scale(1.025); } }
#shopRoot .starter { border:calc(var(--u)*.35) solid #ffd400; background:#2a2406; padding:calc(var(--u)*1.2); margin-bottom:calc(var(--u)*1.6); }
#shopRoot .grid { display:grid; grid-template-columns:repeat(2,1fr); gap:calc(var(--u)*1.2); }
#shopRoot .card { position:relative; background:#14142a; border:calc(var(--u)*.25) solid #343774; padding:calc(var(--u)*1.1); }
#shopRoot .card h3 { margin:0 0 calc(var(--u)*.3); font-size:calc(var(--u)*2.1); color:#fff; }
#shopRoot .card .eff { font-size:calc(var(--u)*1.5); color:#9fb0ff; min-height:calc(var(--u)*3.6); }
#shopRoot .card .blurb { font-size:calc(var(--u)*1.35); color:#ffb3f0; font-style:italic; margin:calc(var(--u)*.4) 0; min-height:calc(var(--u)*3.4); }
#shopRoot .price { font-size:calc(var(--u)*2.2); font-weight:bold; color:#7dff6a; } #shopRoot .was { color:#8087b8; text-decoration:line-through; font-size:calc(var(--u)*1.6); margin-right:calc(var(--u)*.6); }
#shopRoot .buy { float:right; background:#7dff6a; color:#04120a; border:0; font:bold calc(var(--u)*1.8) "Courier New",monospace; padding:calc(var(--u)*.6) calc(var(--u)*1.6); cursor:pointer; }
#shopRoot .tag { position:absolute; right:calc(var(--u)*-.4); top:calc(var(--u)*-.9); background:#ff2a3a; color:#fff; font:bold calc(var(--u)*1.2) "Courier New",monospace; padding:calc(var(--u)*.3) calc(var(--u)*.8); transform:rotate(3deg); }
#shopRoot .tag.b { background:#2a8cff; }
#shopRoot .small { font-size:calc(var(--u)*1.25); color:#ffcf6b; }
#shopRoot .pass table { width:100%; border-collapse:collapse; font-size:calc(var(--u)*1.55); }
#shopRoot .pass th { text-align:left; color:#ffd400; padding:calc(var(--u)*.5); border-bottom:1px solid #3a3d7c; }
#shopRoot .pass td { padding:calc(var(--u)*.5); border-bottom:1px solid #1d1f44; }
#shopRoot .pass tr.cur td { background:#2a2060; }
#shopRoot .lock { color:#6b6f9c; } #shopRoot .own { color:#7dff6a; }
#shopRoot .btn { background:#2b1a4d; color:#fff; border:calc(var(--u)*.25) solid #ff4fd8; font:bold calc(var(--u)*1.6) "Courier New",monospace; padding:calc(var(--u)*.6) calc(var(--u)*1.4); cursor:pointer; margin:calc(var(--u)*.3); }
#shopRoot .btn.g { border-color:#7dff6a; } #shopRoot .btn.r { border-color:#ff2a3a; }
#shopRoot .modal { position:absolute; inset:0; background:rgba(3,3,10,.86); display:flex; align-items:center; justify-content:center; z-index:6; }
#shopRoot .dlg { width:70%; background:#13132b; border:calc(var(--u)*.4) solid #ff4fd8; padding:calc(var(--u)*2.4); text-align:center; font-size:calc(var(--u)*2.2); box-shadow:0 0 calc(var(--u)*2) #ff4fd8; }
#shopRoot .dlg .row { display:flex; gap:calc(var(--u)*1.5); margin-top:calc(var(--u)*2); justify-content:center; }
#shopRoot .dlg .btn { font-size:calc(var(--u)*2); padding:calc(var(--u)*1) calc(var(--u)*2.2); }
#shopRoot .step { font-size:calc(var(--u)*1.4); color:#9fb0ff; margin-bottom:calc(var(--u)*1); }
#shopRoot .spin { width:calc(var(--u)*6); height:calc(var(--u)*6); border:calc(var(--u)*.7) solid #2f3060; border-top-color:#ff4fd8; border-radius:50%; margin:0 auto calc(var(--u)*1.5); animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
#shopRoot .gift { font-size:calc(var(--u)*11); animation:shake .12s infinite alternate; display:block; }
@keyframes shake { from { transform:rotate(-8deg) scale(1.05); } to { transform:rotate(8deg) scale(1.15); } }
#shopRoot .flash { animation:flashbg .25s infinite alternate; }
@keyframes flashbg { from { background:#13132b; } to { background:#5a1a6e; } }
#shopRoot .pop { animation:pop .5s ease-out; } @keyframes pop { from { transform:scale(.2); opacity:0; } to { transform:scale(1); opacity:1; } }
#shopRoot .bar { height:calc(var(--u)*2.2); background:#1a1a30; border:1px solid #3a3d7c; margin:calc(var(--u)*1.5) 0; }
#shopRoot .bar i { display:block; height:100%; width:0; background:#7dff6a; }
#shopRoot .ad { border:calc(var(--u)*.3) solid #2a8cff; background:#0a1630; padding:calc(var(--u)*2); text-align:center; font-size:calc(var(--u)*2.4); position:relative; }
#shopRoot .ad .lbl { position:absolute; left:calc(var(--u)*.8); top:calc(var(--u)*.4); font-size:calc(var(--u)*1.2); color:#8fb4ff; }
#shopRoot .locker h4 { margin:calc(var(--u)*1.2) 0 calc(var(--u)*.4); color:#ffd400; font-size:calc(var(--u)*1.8); text-transform:uppercase; }
#shopRoot .li { display:flex; justify-content:space-between; align-items:center; padding:calc(var(--u)*.5) 0; border-bottom:1px solid #1d1f44; font-size:calc(var(--u)*1.6); }
#arrowTab { position:absolute; right:0; top:46%; z-index:4; display:none; background:#2b1a4d; color:#fff; border:calc(var(--u)*.3) solid #ff4fd8; border-right:0; font:bold calc(var(--u)*2.2) "Courier New",monospace; padding:calc(var(--u)*1.6) calc(var(--u)*.7); cursor:pointer; writing-mode:vertical-rl; letter-spacing:.1em; }
#arrowTab.on { display:block; }
#wrap.crt-amber canvas { filter: sepia(1) saturate(3.2) hue-rotate(-18deg) brightness(.95); }
#wrap.crt-green canvas { filter: grayscale(1) sepia(1) hue-rotate(58deg) saturate(5) brightness(.95); }
#wrap.crt-vhs canvas { animation: vhs 2.2s infinite steps(1); }
@keyframes vhs { 0%{transform:translateX(0);filter:none;} 10%{transform:translateX(2px);filter:hue-rotate(20deg) saturate(1.6);} 11%{transform:translateX(-4px);filter:hue-rotate(-30deg);} 12%{transform:translateX(0);filter:none;} 55%{transform:translateX(0);} 56%{transform:translateX(3px) skewX(2deg);filter:saturate(2.2);} 57%{transform:translateX(0);filter:none;} }
`;
document.head.appendChild(css);

// ---------- DOM skeleton ----------
const root = document.createElement('div'); root.id = 'shopRoot'; wrap.appendChild(root);
const arrow = document.createElement('button'); arrow.id = 'arrowTab'; arrow.textContent = '\u25C0 SHOP'; wrap.appendChild(arrow);
const crtEl = document.getElementById('crt'); wrap.insertBefore(root, crtEl); wrap.insertBefore(arrow, root);

let ui = { open: false, kind: 'arrow', tab: 'shop', onClose: null, chain: 0, tinyPos: [50, 50], modal: null, layer: null };
let overlays = 0; // interstitial / gift overlays count as "open" for pausing
let timer = rnd(CFG.popupMin, CFG.popupMax), starterT = 899, adT = null;

SHOP.isOpen = () => (ui.open && CFG.pauseWhileOpen) || overlays > 0;

function applyCrt() {
  wrap.classList.remove('crt-amber', 'crt-green', 'crt-vhs');
  const e = SHOP.equipped(); if (e.crt) wrap.classList.add('crt-' + e.crt);
}

// ---------- render ----------
function headline() {
  if (ui.kind === 'sendback') return pick(L.sendback);
  if (ui.kind === 'popup') return ui.headline || pick(L.popup);
  return 'Chomper upgrades';
}
function fmtStarter() { const m = Math.floor(starterT / 60), s = starterT % 60; return m + ':' + String(s).padStart(2, '0'); }
function cardHtml(it) {
  const tag = it.tag ? `<div class="tag ${it.tag === 'MOST POPULAR' ? 'b' : ''}">${it.tag}</div>` : '';
  const extra = (it.left ? `<div class="small">Only ${it.left} left!</div>` : '') + (it.friends ? '<div class="small">Your friends bought this</div>' : '');
  return `<div class="card">${tag}<h3>${it.name}</h3><div class="eff">${it.effect}</div>${extra}<div class="blurb">${it.blurb}</div>` +
    `<div>${it.was ? `<span class="was">${it.was}</span>` : ''}<span class="price">${it.price}</span><button class="buy" data-buy="${it.id}">BUY</button></div></div>`;
}
function shopTab() {
  return `<button class="loot" data-act="loot">\uD83C\uDF81 FREE LOOT BOX \u2014 CLAIM NOW!!! \uD83C\uDF81</button>` +
    `<div class="starter"><div style="display:flex;justify-content:space-between;align-items:center"><div><b style="font-size:calc(var(--u)*2.4);color:#ffd400">STARTER PACK \u2014 LIMITED TIME</b><div class="small">${C.starter.effect}. Ends in <span id="stT">${fmtStarter()}</span></div></div>` +
    `<div><span class="was">${C.starter.was}</span><span class="price">${C.starter.price}</span> <button class="buy" style="float:none" data-buy="starter">BUY</button></div></div></div>` +
    `<div class="grid">${C.shop.map(cardHtml).join('')}</div>`;
}
function rewardCell(it, own, unlockedByLevel) {
  if (own) return `<span class="own">\u2713 ${it.name}</span>`;
  return `<span class="lock">\uD83D\uDD12 ${it.name}</span>`;
}
function passTab() {
  const lvl = host().level(), left = Math.max(0, S.seasonEnd - Date.now());
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24;
  const rows = C.pass.map(t => `<tr class="${t.tier === lvl ? 'cur' : ''}"><td>${t.tier}</td><td>${rewardCell(t.free, owned(t.free.id))}</td><td>${rewardCell(t.prem, owned(t.prem.id))}</td></tr>`).join('');
  return `<div class="pass"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:calc(var(--u)*1)"><div><b style="font-size:calc(var(--u)*2.4);color:#ffd400">SEASON 1</b><div class="small">Season ends in ${d}d ${h}h. Tier N unlocks at level N. You are level ${lvl}.</div></div>` +
    `<div>${S.premium ? '<span class="own">PREMIUM ACTIVE</span>' : '<button class="buy" style="float:none" data-buy="premiumpass">UNLOCK PREMIUM $9.99</button>'}</div></div>` +
    `<table><tr><th>Tier</th><th>Free track</th><th>Premium track</th></tr>${rows}</table>` +
    `<div style="margin-top:calc(var(--u)*1.5);text-align:center"><button class="btn r" data-act="prestige">PRESTIGE: reset to level 1 (no reward)</button></div></div>`;
}
function lockerTab() {
  const groups = {};
  for (const id of Object.keys(ITEMS)) if (owned(id)) { const it = ITEMS[id]; if (it.type === 'xp') continue; (groups[it.type] = groups[it.type] || []).push(it); }
  const types = Object.keys(groups);
  if (!types.length) return '<div class="locker"><p style="font-size:calc(var(--u)*2);text-align:center;margin-top:calc(var(--u)*4)">Your locker is empty. Reach a new level in the Battle Pass tab.</p></div>';
  const names = { skin: 'Chomper skins', trail: 'Pellet trails', ghost: 'Ghost recolors', death: 'Death animations', crt: 'CRT variants', hat: 'Hats', wall: 'Maze wall themes', victory: 'Victory dances', emote: 'Emotes', title: 'Titles', banner: 'Banners', badge: 'Badges', icon: 'Pellet icons', frame: 'Profile frames', tips: 'Loading tips', wallpaper: 'Wallpapers', sticker: 'Stickers', cert: 'Certificates' };
  return '<div class="locker">' + types.map(t => `<h4>${names[t] || t}</h4>` + groups[t].map(it => {
    const on = S.equip[slotOf(it)] === it.id;
    return `<div class="li"><span>${it.name}</span><button class="btn ${on ? 'r' : 'g'}" data-equip="${it.id}">${on ? 'UNEQUIP' : 'EQUIP'}</button></div>`;
  }).join('')).join('') + '</div>';
}
function tinyX() { return `<button class="tinyx" style="left:${ui.tinyPos[0]}%;top:${ui.tinyPos[1]}%" data-act="tinyx">\u00d7</button>`; }
function render() {
  if (!ui.open) { root.classList.remove('on'); root.innerHTML = ''; return; }
  root.classList.add('on');
  const t = SHOP.equippedTitle();
  const body = ui.tab === 'shop' ? shopTab() : ui.tab === 'pass' ? passTab() : lockerTab();
  root.innerHTML = `<div class="back"></div><div class="win ${ui.kind === 'sendback' ? 'full' : ''}">` +
    `<div class="head"><h1>MAC-PAN STORE</h1><p>${headline()}${t ? ' \u2014 ' + t : ''}</p></div>` +
    `<button class="bigx" data-act="bigx">\u00d7</button>${tinyX()}` +
    `<div class="tabs">${['shop:SHOP', 'pass:BATTLE PASS', 'locker:LOCKER'].map(x => { const [k, n] = x.split(':'); return `<button class="tab ${ui.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`; }).join('')}</div>` +
    `<div class="body" id="shopBody">${body}</div>` +
    (ui.modal ? `<div class="modal">${ui.modal}</div>` : '') + `</div>`;
}
function setModal(html) { ui.modal = html; const keep = (document.getElementById('shopBody') || {}).scrollTop; render(); const b = document.getElementById('shopBody'); if (b && keep) b.scrollTop = keep; }

// ---------- close gauntlet ----------
function renderChain() {
  const swap = Math.random() < 0.5;
  const conf = `<button class="btn r" data-act="confirm" style="order:${swap ? 2 : 1}">Close anyway</button>`;
  const back = `<button class="btn g" data-act="goback" style="order:${swap ? 1 : 2}">Go back</button>`;
  setModal(`<div class="dlg"><div class="step">Step ${ui.chain} of 4</div>${L.closeChain[ui.chain - 1]}<div class="row">${conf}${back}</div></div>`);
}
function closeShop() {
  ui.open = false; ui.modal = null; ui.chain = 0; render();
  const cb = ui.onClose; ui.onClose = null; if (cb) cb();
}

// ---------- buying: always ends at "message the developer" ----------
function payFlow() {
  emitS('buy', {});
  setModal(`<div class="dlg"><div class="spin"></div>Payment processing...</div>`);
  const token = ui.modal;
  setTimeout(() => {
    if (ui.modal !== token || !ui.open) return;
    setModal(`<div class="dlg pop">${pick(L.developer)}<div class="row"><button class="btn" data-act="closemodal">OK</button></div></div>`);
  }, 1800);
}

// ---------- loot box ----------
let lootTimer = null;
function lootBox() {
  emitS('loot', {});
  setModal(`<div class="dlg flash"><span class="gift">\uD83C\uDF81</span><div>Opening your FREE loot box...</div><div class="row"><button class="btn" data-act="skiploot">Skip</button></div></div>`);
  const token = ui.modal;
  lootTimer = setTimeout(() => lootResult(token), 2600);
}
function lootResult(token) {
  if (!ui.open) return; if (token && ui.modal !== token) return;
  clearTimeout(lootTimer);
  setModal(`<div class="dlg pop"><span class="gift" style="animation:none">\uD83D\uDCE6</span>${pick(L.loot)}<div class="row"><button class="btn g" data-act="closemodal">OK</button></div></div>`);
}

// ---------- interstitials (fake ad, fake loading screen) ----------
const ov = document.createElement('div'); ov.id = 'shopRoot2'; ov.style.cssText = 'position:absolute;inset:0;z-index:5;display:none'; wrap.insertBefore(ov, crtEl);
ov.className = ''; ov.innerHTML = '';
function ovShow(html) { ov.style.display = 'block'; ov.innerHTML = `<div id="shopRoot" class="on" style="display:block;position:absolute;inset:0"><div class="back" style="background:#05050a"></div><div class="modal" style="background:none">${html}</div></div>`; }
function ovHide() { ov.style.display = 'none'; ov.innerHTML = ''; }
function runAd(done) {
  let n = CFG.adSkipSeconds;
  ovShow(`<div class="dlg" style="width:80%"><div class="ad"><span class="lbl">AD</span>${pick(L.ads)}</div><div class="row"><button class="btn" id="adSkip" disabled>Skip in ${n}</button></div></div>`);
  const btn = ov.querySelector('#adSkip');
  const iv = setInterval(() => {
    n--; if (n > 0) btn.textContent = 'Skip in ' + n;
    else { clearInterval(iv); btn.disabled = false; btn.textContent = 'Skip \u25B6'; btn.classList.add('g'); }
  }, 1000);
  btn.onclick = () => { if (btn.disabled) return; clearInterval(iv); ovHide(); done(); };
}
let adCount = 0;
SHOP.between = (done) => {
  overlays++;
  let finished = false; const fin = () => { if (finished) return; finished = true; overlays = Math.max(0, overlays - 1); ovHide(); done(); };
  ovShow(`<div class="dlg" style="width:70%"><div id="ldTxt">${pick(L.loading)}</div><div class="bar"><i id="ldBar"></i></div><div class="small" id="ldPct">0%</div></div>`);
  const bar = ov.querySelector('#ldBar'), pct = ov.querySelector('#ldPct'), txt = ov.querySelector('#ldTxt');
  const stall = rnd(25, 80), t0 = performance.now();
  const iv = setInterval(() => {
    const t = (performance.now() - t0) / 1000; let p;
    if (t < 1.4) p = stall * (t / 1.4); else if (t < 2.4) p = stall; else p = stall + (100 - stall) * Math.min(1, (t - 2.4) / 0.35);
    bar.style.width = p + '%'; pct.textContent = Math.floor(p) + '%';
    if (Math.floor(t * 1.2) !== Math.floor((t - 0.05) * 1.2)) txt.textContent = pick(L.loading);
    if (t >= 2.8) {
      clearInterval(iv);
      adCount++;
      if (!S.adsFree && adCount % CFG.adEvery === 0) runAd(fin); else fin();
    }
  }, 50);
};

// ---------- gifts from the panel ----------
let silentGrants = store.get('silentGrants', false);
function giftPopup(it) {
  overlays++;
  ovShow(`<div class="dlg flash pop"><div class="step">A GIFT FROM THE DEVELOPER</div><span class="gift">\uD83C\uDF81</span><div style="color:#ffd400;font-weight:bold">${it.name}</div><div class="row"><button class="btn g" id="giftOk">CLAIM</button></div></div>`);
  ov.querySelector('#giftOk').onclick = () => { overlays = Math.max(0, overlays - 1); ovHide(); };
}
SHOP.grant = (id, silent) => {
  if (id === 'premiumpass') { S.premium = true; saveState(); return; }
  if (id === 'removeads') { S.adsFree = true; saveState(); return; }
  const it = ITEMS[id]; if (!it) return;
  S.revoked.delete(id); S.granted.add(id); saveState();
  if (!silent && !silentGrants) giftPopup(it);
  applyCrt(); if (ui.open) render();
};
SHOP.revoke = (id) => {
  if (id === 'premiumpass') { S.premium = false; saveState(); return; }
  if (id === 'removeads') { S.adsFree = false; saveState(); return; }
  S.granted.delete(id); S.revoked.add(id);
  const it = ITEMS[id]; if (it && S.equip[slotOf(it)] === id) delete S.equip[slotOf(it)];
  saveState(); applyCrt(); if (ui.open) render();
};
SHOP.grantTier = (n) => { SHOP.grant('f' + n, true); SHOP.grant('p' + n, true); };
SHOP.grantAllPremium = () => { C.pass.forEach(t => SHOP.grant(t.prem.id, true)); };
SHOP.forceEquip = (id) => { const it = ITEMS[id]; if (!it) return; SHOP.grant(id, true); S.equip[slotOf(it)] = id; saveState(); applyCrt(); if (ui.open) render(); };
SHOP.setSilent = (v) => { silentGrants = !!v; store.set('silentGrants', silentGrants); };
SHOP.setConfig = (o) => { Object.assign(CFG, o); store.set('cfg', CFG); };
SHOP.items = ITEMS;
// remote grants map {id: true|false}; the first snapshot is applied silently (he already owns those)
let grantsFirst = true;
SHOP.applyGrants = (map) => {
  map = map || {};
  for (const id of Object.keys(map)) {
    const on = !!map[id];
    if (on && !(S.granted.has(id) && !S.revoked.has(id))) SHOP.grant(id, grantsFirst);
    else if (!on && (S.granted.has(id) || id === 'premiumpass' || id === 'removeads')) SHOP.revoke(id);
  }
  grantsFirst = false;
};
SHOP.emit = emitS;

// ---------- opening ----------
SHOP.open = (kind, onClose) => {
  if (ui.open) return;
  ui = { open: true, kind: kind || 'arrow', tab: 'shop', onClose: onClose || null, chain: 0, tinyPos: [rnd(6, 90), rnd(8, 90)], modal: null, headline: pick(L.popup) };
  starterT = 899;
  emitS('shopopen', { kind: ui.kind });
  render();
  if (!S.adsFree && (kind === 'sendback' || (kind === 'popup' && Math.random() < CFG.popupAdChance))) {
    overlays++; setTimeout(() => runAd(() => { overlays = Math.max(0, overlays - 1); }), 500);
  }
};
SHOP.tick = (dt) => {
  timer -= dt;
  if (timer <= 0) { timer = rnd(CFG.popupMin, CFG.popupMax); if (!ui.open && !overlays) SHOP.open('popup'); }
};
SHOP.setArrow = (on) => arrow.classList.toggle('on', !!on && !ui.open);
SHOP.refresh = () => { applyCrt(); if (ui.open) render(); };

// ---------- events ----------
arrow.addEventListener('click', () => SHOP.open('arrow'));
root.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act],[data-tab],[data-buy],[data-equip]'); if (!t) return;
  if (t.dataset.tab) { if (t.dataset.tab === 'pass') emitS('passview', {}); ui.tab = t.dataset.tab; render(); return; }
  if (t.dataset.buy) { payFlow(); return; }
  if (t.dataset.equip) {
    const it = ITEMS[t.dataset.equip], s = slotOf(it);
    if (S.equip[s] === it.id) delete S.equip[s]; else S.equip[s] = it.id;
    saveState(); applyCrt(); render(); return;
  }
  switch (t.dataset.act) {
    case 'bigx': break; // does nothing, on purpose
    case 'tinyx': ui.chain = 1; renderChain(); break;
    case 'confirm': if (ui.chain >= 4) closeShop(); else { ui.chain++; renderChain(); } break;
    case 'goback': ui.chain = 0; ui.tinyPos = [rnd(6, 90), rnd(8, 90)]; ui.modal = null; render(); break;
    case 'closemodal': ui.modal = null; render(); break;
    case 'loot': lootBox(); break;
    case 'skiploot': lootResult(); break;
    case 'prestige': if (window.MPHost && window.confirm('Reset to level 1? Nothing is gained.')) { window.MPHost.prestige(); render(); } break;
  }
});
setInterval(() => { if (ui.open && ui.tab === 'shop' && !ui.modal) { starterT = starterT > 0 ? starterT - 1 : 899; const el = document.getElementById('stT'); if (el) el.textContent = fmtStarter(); } }, 1000);

applyCrt();
window.MPShop = SHOP;
})();
