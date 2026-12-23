// Mac-Pan by Torturers LLC. Core game: mazes 1-9 and 9.1-9.9 layouts, ghosts, pellets, lives, XP.
// Not built yet (later steps): shop, battle pass, Firebase/panel, hazards for mazes 4-9, boss, trailer pages.
(() => {
'use strict';

// ---------- constants ----------
const W = 23, H = 19, T = 30, HUD = 56;
const CW = W * T, CH = H * T + HUD;
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]]; // left, right, up, down
const TUNING = {
  macSpeed: 6.5, ghostSpeed: 5.8, gawkySpeed: 5.7, dozeSpeed: 5.4,
  bossyChaseMult: 1.3, bossyWanderMult: 0.55, bossyLungeMult: 2.0, bossyLungeTime: 1.0, bossyLeash: 1.0,
  bossyGuardMin: 5, bossyGuardMax: 10, bossyCenterHalf: 1,
  frightSpeed: 3.4, eyesSpeed: 12, tunnelMult: 0.6,
  powerTime: 6, gawkyFleeTime: 4, gawkyViewDist: 9, gawkyViewCos: 0.3,
  stunTime: 1.0, learnRate: 1.0, fruitStay: 9,
};

// ---------- tiny helpers ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('mp_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mp_' + k, JSON.stringify(v)); } catch (e) {} },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const emit = (k, d) => { try { const h = window.MPHost; if (h && h.onEvent) h.onEvent(k, d || {}); } catch (e) {} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SH = () => window.MPShop;
let EQ = {}; // equipped cosmetics, refreshed a few times a second

// ---------- audio (generated, no files) ----------
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  return actx;
}
function beep(freq, dur, type = 'square', vol = 0.06, slide = 0, delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const SFX = {
  waka(n) { beep(n % 2 ? 330 : 440, 0.07, 'square', 0.04); },
  power() { beep(180, 0.35, 'sawtooth', 0.06, 380); },
  eatGhost() { beep(300, 0.25, 'square', 0.07, 700); },
  fruit() { beep(600, 0.1, 'triangle', 0.08); beep(900, 0.18, 'triangle', 0.08, 0, 0.1); },
  oneUp() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.12, 'square', 0.06, 0, i * 0.1)); },
  die() { beep(520, 0.9, 'sawtooth', 0.08, -480); },
  clear() { [392, 523, 659, 784].forEach((f, i) => beep(f, 0.14, 'square', 0.06, 0, i * 0.12)); },
  levelUp() { [440, 554, 659, 880, 1108].forEach((f, i) => beep(f, 0.12, 'triangle', 0.08, 0, i * 0.09)); },
  sting() { beep(90, 0.4, 'sawtooth', 0.12, 40); beep(1200, 0.12, 'square', 0.05, -900); },
  alert() { beep(900, 0.06, 'square', 0.04); },
  laserWarn() { beep(1500, 0.07, 'square', 0.05); },
  laserFire() { beep(900, 0.5, 'sawtooth', 0.08, -700); },
  turretCharge() { beep(500, 0.12, 'triangle', 0.05, 300); },
  shot() { beep(1100, 0.12, 'square', 0.06, -800); },
  zap() { beep(200, 0.35, 'sawtooth', 0.1, -120); },
  slow() { beep(260, 0.5, 'triangle', 0.07, -180); },
  reset() { beep(700, 0.5, 'square', 0.06, -500); beep(350, 0.4, 'square', 0.06, 200, 0.2); },
  poison() { beep(160, 0.5, 'sawtooth', 0.07, 200); beep(320, 0.4, 'sawtooth', 0.06, -200, 0.2); },
  start() { [262, 330, 392, 523].forEach((f, i) => beep(f, 0.1, 'square', 0.05, 0, i * 0.1)); },
};

// ---------- canvas ----------
const canvas = document.getElementById('c');
canvas.width = CW; canvas.height = CH;
const ctx = canvas.getContext('2d');
const FONT = '"Courier New", monospace';

// ---------- maze data ----------
// Level index 0..8 = mazes 1..9, 9..17 = 9.1..9.9 (layout n-9, every hazard of maze 9).
const levelLabel = (i) => i < 9 ? String(i + 1) : '9.' + (i - 8);
const featureMaze = (i) => i < 9 ? i + 1 : 9;      // cumulative rule set in force
const layoutIndex = (i) => i < 9 ? i : i - 9;

function parseMaze(idx) {
  const data = window.MAZES[layoutIndex(idx)];
  const grid = data.rows.map(r => r.split(''));
  const m = { data, grid, start: [11, 13], pel: [], total: 0, pink: null };
  for (let r = 0; r < H; r++) {
    m.pel.push([]);
    for (let c = 0; c < W; c++) {
      const ch = grid[r][c];
      let p = null;
      if (ch === '.' || ch === 's' || ch === 'R' || ch === 'p') p = '.';
      else if (ch === 'o') p = 'o';
      if (ch === 'M') m.start = [c, r];
      if (p) m.total++;
      m.pel[r].push(p);
    }
  }
  m.oneway = featureMaze(idx) >= 5;
  buildHazards(m, idx);
  m.pelOrig = m.pel.map(row => row.slice());
  return m;
}
function hashRng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function buildHazards(m, idx) {
  const fm = featureMaze(idx), d = m.data, rng = hashRng(idx * 97 + 13);
  const open = (c, r) => !isWall(tileAt(m, c, r)) && tileAt(m, c, r) !== 'H' && tileAt(m, c, r) !== '-';
  m.laserRow = null; m.slowSet = new Set(); m.resetTile = null; m.turrets = [];
  if (fm >= 4) {
    if (d.laser_row != null) m.laserRow = d.laser_row;
    else { let best = null, bs = 1e9; for (let r = 1; r < H - 1; r++) { let full = true; for (let c = 1; c < W - 1; c++) if (!open(c, r)) { full = false; break; } if (full) { const s = Math.abs(r - 9); if (s < bs) { bs = s; best = r; } } } m.laserRow = best; }
  }
  const pelTiles = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (m.pel[r][c] === '.' && Math.abs(c - m.start[0]) + Math.abs(r - m.start[1]) >= 8) pelTiles.push([c, r]);
  const far = (a, t) => Math.abs(a[0] - t[0]) + Math.abs(a[1] - t[1]) < 6;
  const pickSpread = (n, avoid) => { const out = []; let tries = 0; while (out.length < n && tries++ < 400) { const t = pelTiles[Math.floor(rng() * pelTiles.length)]; if (avoid.some(a => far(a, t)) || out.some(a => far(a, t))) continue; out.push(t); } return out; };
  if (fm >= 6) { const list = d.slow ? d.slow.map(s => [s[1], s[0]]) : pickSpread(4, []); list.forEach(t => m.slowSet.add(t[0] + ',' + t[1])); }
  if (fm >= 7) { const t = d.reset ? [d.reset[1], d.reset[0]] : pickSpread(1, [...m.slowSet].map(k => k.split(',').map(Number)))[0]; if (t) m.resetTile = t; }
  if (fm >= 9) {
    if (d.turrets) m.turrets = d.turrets.map(t => ({ r: t[0], c: t[1], dir: t[2] === '>' ? [1, 0] : t[2] === '<' ? [-1, 0] : t[2] === 'v' ? [0, 1] : [0, -1] }));
    else {
      const cand = [];
      for (let c = 1; c < W - 1; c++) { if (open(c, 1)) cand.push({ r: 0, c, dir: [0, 1] }); if (open(c, H - 2)) cand.push({ r: H - 1, c, dir: [0, -1] }); }
      for (let r = 1; r < H - 1; r++) { if (tileAt(m, 0, r) === '#' && open(1, r)) cand.push({ r, c: 0, dir: [1, 0] }); if (tileAt(m, W - 1, r) === '#' && open(W - 2, r)) cand.push({ r, c: W - 1, dir: [-1, 0] }); }
      const pick = [];
      while (pick.length < 6 && cand.length) { const i = Math.floor(rng() * cand.length), t = cand.splice(i, 1)[0]; if (pick.some(p => Math.abs(p.r - t.r) + Math.abs(p.c - t.c) < 5)) continue; pick.push(t); }
      m.turrets = pick;
    }
  }
}
function tileAt(m, c, r) { return (r < 0 || r >= H || c < 0 || c >= W) ? '#' : m.grid[r][c]; }
function isWall(ch) { return ch === '#' || ch === '>' || ch === '<' || ch === 'v' || ch === '^'; }
function canMac(m, c, r) {
  if (m.oneway && c >= W) return false; // one-way tunnels: only westbound
  if (c < 0 || c >= W) return r >= 0 && r < H && m.grid[r][c < 0 ? 0 : W - 1] === 'T';
  const ch = tileAt(m, c, r);
  return !isWall(ch) && ch !== 'H' && ch !== '-';
}
function canGhost(m, c, r, g) {
  if (m.oneway && c >= W) return false;
  if (c < 0 || c >= W) return r >= 0 && r < H && m.grid[r][c < 0 ? 0 : W - 1] === 'T';
  const ch = tileAt(m, c, r);
  if (isWall(ch)) return false;
  if (ch === 'H' || ch === '-') return g && (g.state === 'house' || g.state === 'eyes' || g.state === 'leaving');
  return true;
}
function wrapC(c) { return c < 0 ? W - 1 : c >= W ? 0 : c; }
// BFS distance field over tiles allowed by walk(c,r); tunnels wrap.
function bfs(m, tx, ty, walk) {
  const d = new Int16Array(W * H).fill(-1);
  const q = [[tx, ty]]; d[ty * W + tx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [c, r] = q[i];
    for (const [dx, dy] of DIRS) {
      const nc0 = c + dx, nr = r + dy;
      if (!walk(nc0, nr)) continue;
      const nc = wrapC(nc0);
      if (d[nr * W + nc] >= 0) continue;
      d[nr * W + nc] = d[r * W + c] + 1; q.push([nc, nr]);
    }
  }
  return d;
}
function openCount(m, c, r) { let n = 0; for (const [dx, dy] of DIRS) if (canMac(m, c + dx, r + dy)) n++; return n; }

// ---------- game state ----------
const G = {
  mode: 'title', t: 0, time: 0,
  idx: 0, lives: 3, ninths: 0, maxLives: 9,
  xp: store.get('xp', 0), level: store.get('level', 1),
  m: null, mac: null, ghosts: [], gawkyMode: 'A',
  power: 0, eaten: 0, wakaN: 0, ghostChain: 0,
  fruit: null, fruitQueue: [], pinkPlan: null,
  banner: null, flash: 0, levelUpT: 0,
  controls: 'cursed', want: [0, 0],
  crt: true, brainAlert: 0, pendingSendback: store.get('inrun', false), spawnT: 0,
  toasts: [], say: null, poison: false, slowT: 0, pace: 1, hz: { resetUsed: false, drift: [] },
};
const brain = store.get('brain', { j: {}, n: 0 });
const lunge = { used: store.get('lunge', false) };

function xpNeed(level) { return Math.round(40 * Math.pow(1.17, level - 1)); }
function addXP(n) {
  G.xp += n * (SH() ? SH().xpMult() : 1);
  const l0 = G.level;
  while (G.xp >= xpNeed(G.level)) { G.xp -= xpNeed(G.level); G.level++; G.levelUpT = 2.2; SFX.levelUp(); }
  if (G.level > l0) emit('levelup', { level: G.level });
  store.set('xp', G.xp); store.set('level', G.level);
}

// ---------- entities ----------
function newMover(c, r) { return { x: c, y: r, dx: 0, dy: 0 }; }

function advance(e, dist, pick, canWalk) {
  let guard = 0;
  while (dist > 1e-7 && guard++ < 40) {
    const cx = Math.round(e.x), cy = Math.round(e.y);
    const atCenter = Math.abs(e.x - cx) < 1e-6 && Math.abs(e.y - cy) < 1e-6;
    if (atCenter) {
      e.x = cx; e.y = cy;
      pick(e, cx, cy);
      if (!e.dx && !e.dy) return;
      if (cx + e.dx < 0) { e.x = W - 1; continue; }
      if (cx + e.dx >= W) { e.x = 0; continue; }
      if (!canWalk(cx + e.dx, cy + e.dy)) { e.dx = e.dy = 0; return; }
    }
    let d;
    if (atCenter) d = 1;
    else if (e.dx) d = e.dx > 0 ? Math.ceil(e.x) - e.x : e.x - Math.floor(e.x);
    else d = e.dy > 0 ? Math.ceil(e.y) - e.y : e.y - Math.floor(e.y);
    if (d < 1e-9) d = 1;
    const step = Math.min(dist, d);
    e.x += e.dx * step; e.y += e.dy * step; dist -= step;
    if (step >= d - 1e-9) { e.x = Math.round(e.x); e.y = Math.round(e.y); }
  }
}

function spawnGhosts() {
  const fm = featureMaze(G.idx), m = G.m;
  const list = [];
  list.push({ id: 'thinky', name: 'Thinky', color: '#4da3ff', cx: 11, cy: 9, release: 1.0 });
  if (fm >= 2) list.push({ id: 'gawky', name: 'Gawky', color: '#ff3b3b', cx: 10, cy: 9, release: 3.0 });
  if (fm >= 3) list.push({ id: 'bossy', name: 'Bossy', color: '#ff9a1f', cx: bossyStart(m)[0], cy: bossyStart(m)[1], release: 0 });
  if (fm >= 8) list.push({ id: 'doze', name: 'Doze', color: '#a7adb5', cx: 12, cy: 9, release: 5.0 });
  G.ghosts = list.map(s => {
    const g = newMover(s.cx, s.cy);
    Object.assign(g, { id: s.id, name: s.name, color: s.color, state: s.id === 'bossy' ? 'active' : 'house', release: s.release,
      fright: false, fleeT: 0, alert: 0, bs: 'wander', bt: 0, guardT: 0, inZone: false, lungeT: 0, home: [s.cx, s.cy] });
    return g;
  });
}
function zoneOf(m) {
  const z = m.data.zone;
  return z ? { r0: z[0], r1: z[1], c0: z[2], c1: z[3] } : { r0: 11, r1: 17, c0: 15, c1: 21 };
}
function bossyStart(m) {
  if (m.data.bossy) return [m.data.bossy[1], m.data.bossy[0]];
  const z = zoneOf(m), cr = (z.r0 + z.r1) >> 1, cc = (z.c0 + z.c1) >> 1;
  let best = null, bd = 1e9;
  for (let r = z.r0; r <= z.r1; r++) for (let c = z.c0; c <= z.c1; c++) {
    if (!canMac(m, c, r)) continue;
    const d = Math.abs(r - cr) + Math.abs(c - cc);
    if (d < bd) { bd = d; best = [c, r]; }
  }
  return best || [11, 7];
}
function inZone(m, x, y) {
  const z = zoneOf(m);
  const c = Math.round(x), r = Math.round(y);
  return r >= z.r0 && r <= z.r1 && c >= z.c0 && c <= z.c1;
}
function inZoneCenter(m, x, y) {
  const z = zoneOf(m), cr = (z.r0 + z.r1) >> 1, cc = (z.c0 + z.c1) >> 1, h = TUNING.bossyCenterHalf;
  return Math.abs(Math.round(x) - cc) <= h && Math.abs(Math.round(y) - cr) <= h;
}

function farthestTile(m) {
  const d = bfs(m, m.start[0], m.start[1], (c, r) => canMac(m, c, r));
  let best = null, bd = -1;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (d[r * W + c] > bd && m.pel[r][c]) { bd = d[r * W + c]; best = [c, r]; }
  return best;
}
function centerFruitTile(m) {
  const d = bfs(m, m.start[0], m.start[1], (c, r) => canMac(m, c, r));
  let best = null, bd = 1e9;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (d[r * W + c] < 0) continue;
    const dist = Math.abs(c - 11) + Math.abs(r - 11);
    if (dist < bd) { bd = dist; best = [c, r]; }
  }
  return best;
}

function startLevel(keepPellets) {
  const m = parseMaze(G.idx);
  G.m = m; G.eaten = 0; G.power = 0; G.fruit = null; G.ghostChain = 0;
  const fm = featureMaze(G.idx);
  G.fruitQueue = [70, 170].map(n => ({ at: n, kind: 'cherry' }));
  if (fm >= 5) G.fruitQueue.push({ at: 120, kind: 'poison' });
  G.fruitQueue.sort((a, b) => a.at - b.at);
  // pink 1-up: guaranteed once in maze 2, rare (10%) afterwards
  G.pinkPlan = null;
  if (fm === 2 && G.idx === 1) G.pinkPlan = { at: 25, stay: 18 };
  else if (fm >= 3 && Math.random() < 0.10) G.pinkPlan = { at: Math.floor(rnd(40, 120)), stay: 12 };
  m.pinkTile = (m.data.pink ? [m.data.pink[1], m.data.pink[0]] : farthestTile(m));
  m.fruitTile = centerFruitTile(m);
  initHazards(m);
  resetPositions();
  G.mode = 'ready'; G.t = 2.2; SFX.start();
}
function resetPositions() {
  const m = G.m;
  G.mac = newMover(m.start[0], m.start[1]);
  G.mac.face = [-1, 0]; G.mac.stun = 0; G.mac.anim = 0; G.mac.dying = 0;
  G.want = [0, 0];
  spawnGhosts();
  G.power = 0; G.ghostChain = 0; G.spawnT = 0;
}

// ---------- input ----------
const CURSED = { h: [-1, 0], a: [1, 0], ' ': [0, -1], '9': [0, 1] };
const REGULAR = { a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0], w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1] };
window.addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  audio();
  if (SH() && SH().isOpen()) return;
  if (G.mode === 'boss') { if (window.MPBoss) window.MPBoss.key(k, true); return; }
  if (k === '~') { G.controls = G.controls === 'cursed' ? 'regular' : 'cursed'; return; } // no hint anywhere
  if (G.mode === 'title') { if (k === 'enter' || k === ' ' || k.length === 1 || k.startsWith('arrow')) beginRun(); return; }
  if (G.mode === 'shop' || G.mode === 'between') return;
  if (G.mode === 'end') { if (k === 'enter') { G.mode = 'title'; } return; }
  const map = G.controls === 'cursed' ? CURSED : REGULAR;
  if (map[k]) G.want = G.poison ? [-map[k][0], -map[k][1]] : map[k];
});
window.addEventListener('keyup', (e) => { if (window.MPBoss && G.mode === 'boss') window.MPBoss.key(e.key.toLowerCase(), false); });
canvas.addEventListener('pointerdown', () => { audio(); if (G.mode === 'title') beginRun(); });

function beginRun() {
  if (G.pendingSendback) { G.pendingSendback = false; sendBack(true); return; }
  G.idx = 0; G.lives = 3; G.ninths = 0; G.gawkyMode = 'A';
  store.set('inrun', true);
  emit('start', {});
  startLevel();
}
function sendBack(openShop) {
  G.poison = false;
  emit('sendback', { from: G.idx });
  G.idx = 0; G.lives = 3; G.ninths = 0; G.gawkyMode = 'A';
  store.set('inrun', true);
  if (openShop && SH()) { G.mode = 'shop'; G.t = 0; SH().open('sendback', leaveShop); } else startLevel();
}
function leaveShop() { startLevel(); }

// ---------- Mac ----------
function macPick(e, cx, cy) {
  const m = G.m;
  const [wx, wy] = G.want;
  if ((wx || wy) && canMac(m, cx + wx, cy + wy)) { e.dx = wx; e.dy = wy; }
  else if (!(e.dx || e.dy) || !canMac(m, cx + e.dx, cy + e.dy)) { e.dx = e.dy = 0; }
  if ((e.dx || e.dy)) e.face = [e.dx, e.dy];
  // Thinky watches which way he turns at intersections
  if ((e.dx || e.dy) && openCount(m, cx, cy) >= 3) {
    const key = cx + ',' + cy, di = DIRS.findIndex(d => d[0] === e.dx && d[1] === e.dy);
    const a = brain.j[key] || (brain.j[key] = [0, 0, 0, 0]);
    a[di] += TUNING.learnRate; brain.n++;
  }
}
function updateMac(dt) {
  const e = G.mac, m = G.m;
  if (e.stun > 0) { e.stun -= dt; return; }
  // instant reverse mid-tile
  const [wx, wy] = G.want;
  if ((wx || wy) && (e.dx || e.dy) && wx === -e.dx && wy === -e.dy) { e.dx = wx; e.dy = wy; e.face = [wx, wy]; }
  const bx = e.x, by = e.y;
  advance(e, TUNING.macSpeed * (G.slowT > 0 ? 0.5 : 1) * dt, macPick, (c, r) => canMac(m, c, r));
  e.anim += Math.hypot(e.x - bx, e.y - by) * 1.5;
  e.moved = (e.x !== bx || e.y !== by);
  if (e.moved && EQ.trail) { G.trailT -= dt; if (G.trailT <= 0) { spawnTrail(); G.trailT = 0.045; } }
  // eat
  const c = Math.round(e.x), r = Math.round(e.y);
  if (Math.abs(e.x - c) < 0.45 && Math.abs(e.y - r) < 0.45 && c >= 0 && c < W) {
    const p = m.pel[r][c];
    if (p) {
      m.pel[r][c] = null; G.eaten++; m.total--;
      SFX.waka(G.wakaN++);
      if (m.slowSet.has(c + ',' + r)) { m.slowSet.delete(c + ',' + r); G.slowT = 4; SFX.slow(); toast('SLOW'); }
      if (p === 'o') { addXP(5); powerUp(); } else addXP(1);
      brainDeathless();
    }
    const f = G.fruit;
    if (f && f.c === c && f.r === r) eatFruit(f);
    if (m.resetTile && !G.hz.resetUsed && c === m.resetTile[0] && r === m.resetTile[1]) doReset();
  }
}
function brainDeathless() { if (brain.n % 40 === 0) store.set('brain', brain); }
function powerUp() {
  G.power = TUNING.powerTime; G.ghostChain = 0; SFX.power();
  for (const g of G.ghosts) if (g.state === 'active' || g.state === 'leaving') g.fright = true;
}
function eatFruit(f) {
  G.fruit = null;
  G.mac.stun = TUNING.stunTime;
  if (f.kind === 'poison') { G.poison = true; addXP(10); SFX.poison(); toast('REVERSED'); emit('poison', {}); }
  else if (f.kind === 'pink') { addXP(250); if (G.lives < G.maxLives) G.lives++; SFX.oneUp(); toast('1UP'); }
  else { addXP(100); SFX.fruit(); toast('+100 XP'); }
}
function toast(text) { G.toasts.push({ text, x: G.mac.x, y: G.mac.y, t: 1.2 }); }

// ---------- ghosts ----------
function lineOfSight(m, ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    if (isWall(tileAt(G.m, Math.round(x), Math.round(y)))) return false;
  }
  return true;
}
function macLooksAt(g) {
  const mc = G.mac, f = mc.face;
  const vx = g.x - mc.x, vy = g.y - mc.y, d = Math.hypot(vx, vy);
  if (d < 0.01) return true;
  if (d > TUNING.gawkyViewDist) return false;
  if ((vx * f[0] + vy * f[1]) / d < TUNING.gawkyViewCos) return false;
  return lineOfSight(G.m, mc.x, mc.y, g.x, g.y);
}
function predictMacTile() {
  const mc = G.mac, m = G.m;
  let c = Math.round(mc.x), r = Math.round(mc.y);
  let d = (mc.dx || mc.dy) ? [mc.dx, mc.dy] : mc.face;
  for (let i = 0; i < 8; i++) {
    const nc = c + d[0], nr = r + d[1];
    const key = c + ',' + r, a = brain.j[key];
    let best = null;
    if (a && openCount(m, c, r) >= 3) {
      const tot = a[0] + a[1] + a[2] + a[3];
      if (tot >= 2) {
        let bi = -1, bv = 0;
        for (let k = 0; k < 4; k++) {
          if (DIRS[k][0] === -d[0] && DIRS[k][1] === -d[1]) continue;
          if (a[k] > bv && canMac(m, c + DIRS[k][0], r + DIRS[k][1])) { bv = a[k]; bi = k; }
        }
        if (bi >= 0) best = DIRS[bi];
      }
    }
    if (best) d = best;
    else if (!canMac(m, nc, nr)) {
      const opts = DIRS.filter(x => canMac(m, c + x[0], r + x[1]) && !(x[0] === -d[0] && x[1] === -d[1]));
      if (!opts.length) break; d = opts[0];
    }
    c = wrapC(c + d[0]); r += d[1];
  }
  return [c, r];
}
function thinkyConfidence() {
  const tot = Object.values(brain.j).reduce((s, a) => s + a[0] + a[1] + a[2] + a[3], 0);
  return clamp(tot / 60, 0, 0.75);
}

// Choose a direction at a tile center by minimising/maximising a BFS distance to a goal.
function steer(g, goal, flee) {
  const m = G.m, cx = Math.round(g.x), cy = Math.round(g.y);
  const walk = (c, r) => canGhost(m, c, r, g);
  const cand = DIRS.filter(d => walk(cx + d[0], cy + d[1]) && !(d[0] === -g.dx && d[1] === -g.dy));
  const opts = cand.length ? cand : DIRS.filter(d => walk(cx + d[0], cy + d[1]));
  if (!opts.length) { g.dx = g.dy = 0; return; }
  if (!goal) { const d = opts[Math.floor(Math.random() * opts.length)]; g.dx = d[0]; g.dy = d[1]; return; }
  const dist = bfs(m, goal[0], goal[1], walk);
  let best = opts[0], bv = flee ? -1e9 : 1e9;
  for (const d of opts) {
    const nc = wrapC(cx + d[0]), nr = cy + d[1];
    let v = dist[nr * W + nc]; if (v < 0) v = 999;
    if (flee) { if (v > bv) { bv = v; best = d; } } else if (v < bv) { bv = v; best = d; }
    if (flee && Math.random() < 0.05) best = d;
  }
  g.dx = best[0]; g.dy = best[1];
}
// wander but stay inside a rectangle if possible
function wanderIn(g, z) {
  const m = G.m, cx = Math.round(g.x), cy = Math.round(g.y);
  const walk = (c, r) => canGhost(m, c, r, g);
  let opts = DIRS.filter(d => walk(cx + d[0], cy + d[1]) && !(d[0] === -g.dx && d[1] === -g.dy));
  if (!opts.length) opts = DIRS.filter(d => walk(cx + d[0], cy + d[1]));
  const inside = opts.filter(d => { const c = cx + d[0], r = cy + d[1]; return r >= z.r0 && r <= z.r1 && c >= z.c0 && c <= z.c1; });
  const pool = inside.length ? inside : opts;
  if (!pool.length) { g.dx = g.dy = 0; return; }
  const d = pool[Math.floor(Math.random() * pool.length)]; g.dx = d[0]; g.dy = d[1];
}

function ghostSpeed(g, dt) {
  let s = TUNING.ghostSpeed;
  if (g.id === 'gawky') s = TUNING.gawkySpeed;
  if (g.id === 'doze') s = TUNING.dozeSpeed * (G.mac.moved ? 1 : 0);
  if (g.state === 'eyes') return TUNING.eyesSpeed;
  if (g.fright) s = TUNING.frightSpeed;
  const c = Math.round(g.x);
  if (tileAt(G.m, c, Math.round(g.y)) === 'T') s *= TUNING.tunnelMult;
  return s * (G.pace || 1);
}

function ghostPick(g) {
  return (e, cx, cy) => {
    const m = G.m, mc = G.mac;
    const mcTile = [Math.round(mc.x), Math.round(mc.y)];
    if (g.state === 'house') { steer(g, [11, 7], false); return; }
    if (g.state === 'leaving') { steer(g, [11, 7], false); if (cy <= 7) g.state = 'active'; return; }
    if (g.state === 'eyes') {
      steer(g, [11, 9], false);
      if (cx === 11 && cy === 9) { g.state = 'house'; g.fright = false; g.release = 0.6; }
      return;
    }
    if (g.fright) { steer(g, mcTile, true); return; }
    switch (g.id) {
      case 'thinky': {
        let goal = mcTile;
        if (Math.random() < thinkyConfidence() * TUNING.learnRate) {
          const p = predictMacTile();
          if (p[0] !== mcTile[0] || p[1] !== mcTile[1]) { goal = p; if (g.alert <= 0) { g.alert = 0.9; SFX.alert(); } }
        }
        steer(g, goal, false); break;
      }
      case 'gawky': {
        const looking = macLooksAt(g);
        if (G.gawkyMode === 'A') {
          if (looking) { // attack: get in front of him
            const f = mc.face; let goal = [clamp(mcTile[0] + f[0] * 4, 1, W - 2), clamp(mcTile[1] + f[1] * 4, 1, H - 2)];
            const d = bfs(m, mcTile[0], mcTile[1], (c, r) => canMac(m, c, r));
            if (d[goal[1] * W + goal[0]] < 0) goal = mcTile;
            steer(g, goal, false);
          } else steer(g, [mcTile[0] - mc.face[0] * 5, mcTile[1] - mc.face[1] * 5].map((v, i) => clamp(v, 1, i ? H - 2 : W - 2)), false); // lurk behind
        } else {
          if (looking && g.fleeT <= 0) g.fleeT = TUNING.gawkyFleeTime;
          if (g.fleeT > 0) steer(g, mcTile, true);
          else { const f = mc.face; steer(g, [clamp(mcTile[0] - f[0] * 2 + f[1] * 2, 1, W - 2), clamp(mcTile[1] - f[1] * 2 + f[0] * 2, 1, H - 2)], false); }
        }
        break;
      }
      case 'bossy': bossyPick(g, mcTile); break;
      case 'doze': steer(g, mcTile, false); break;
    }
  };
}

function bossyPick(g, mcTile) {
  const m = G.m, z = zoneOf(m);
  if (g.bs === 'chase' || g.bs === 'lunge') { steer(g, mcTile, false); return; }
  if (g.bs === 'guard') {
    const sameLine = (Math.round(G.mac.x) === Math.round(g.x) || Math.round(G.mac.y) === Math.round(g.y)) && lineOfSight(m, g.x, g.y, G.mac.x, G.mac.y);
    if (sameLine) steer(g, mcTile, false); else { g.dx = g.dy = 0; }
    return;
  }
  wanderIn(g, z);
}
function updateBossy(g, dt) {
  const m = G.m, mc = G.mac;
  const macIn = inZone(m, mc.x, mc.y);
  g.speedMult = 1;
  if (g.bs === 'wander') { // before first entry: slow wander, ignores him
    g.speedMult = TUNING.bossyWanderMult;
    if (macIn) {
      if (!lunge.used) { lunge.used = true; store.set('lunge', true); emit('lunge', {}); g.bs = 'lunge'; g.lungeT = TUNING.bossyLungeTime; G.flash = 0.35; SFX.sting(); }
      else { g.bs = 'chase'; g.alert = 0.9; SFX.alert(); }
    }
    return;
  }
  if (g.bs === 'lunge') { g.speedMult = TUNING.bossyLungeMult; g.lungeT -= dt; if (g.lungeT <= 0) g.bs = macIn ? 'chase' : 'leash'; if (g.bs === 'leash') g.bt = TUNING.bossyLeash; return; }
  if (g.bs === 'chase') {
    g.speedMult = TUNING.bossyChaseMult;
    if (!macIn) { g.bs = 'leash'; g.bt = TUNING.bossyLeash; }
    return;
  }
  if (g.bs === 'leash') {
    g.speedMult = TUNING.bossyChaseMult; g.bt -= dt;
    if (macIn) { g.bs = 'chase'; return; }
    if (g.bt <= 0) { g.bs = 'guard'; g.guardT = rnd(TUNING.bossyGuardMin, TUNING.bossyGuardMax); }
    return;
  }
  if (g.bs === 'guard') {
    g.guardT -= dt;
    if (macIn && inZoneCenter(m, mc.x, mc.y)) { g.bs = 'chase'; g.alert = 0.9; SFX.alert(); return; }
    if (macIn) { g.bs = 'chase'; g.alert = 0.9; SFX.alert(); return; } // knows where he is while he is inside
    if (g.guardT <= 0) g.bs = 'patrol';
    return;
  }
  if (g.bs === 'patrol') {
    g.speedMult = TUNING.bossyWanderMult * 1.2;
    if (macIn) { g.bs = 'chase'; g.alert = 0.9; SFX.alert(); }
  }
}

function updateGhosts(dt) {
  G.spawnT += dt;
  if (G.power > 0) {
    G.power -= dt;
    if (G.power <= 0) { G.power = 0; for (const g of G.ghosts) g.fright = false; }
  }
  for (const g of G.ghosts) {
    g.alert = Math.max(0, g.alert - dt);
    if (g.fleeT > 0) g.fleeT -= dt;
    if (g.state === 'house' && g.release > 0) {
      g.release -= dt;
      if (g.release <= 0) g.state = 'leaving';
      else continue;
    }
    if (g.id === 'bossy') updateBossy(g, dt);
    const pick = ghostPick(g);
    const walk = (c, r) => canGhost(G.m, c, r, g);
    const sp = ghostSpeed(g, dt) * (g.speedMult || 1);
    advance(g, sp * dt, pick, walk);
  }
}

// ---------- collisions, fruit, flow ----------
function collide() {
  const mc = G.mac;
  for (const g of G.ghosts) {
    if (g.state === 'house' || g.state === 'eyes') continue;
    if (Math.hypot(g.x - mc.x, g.y - mc.y) < 0.62) {
      if (g.fright) {
        g.fright = false; g.state = 'eyes'; G.ghostChain++;
        addXP(25 * G.ghostChain); SFX.eatGhost(); toast('+' + 25 * G.ghostChain);
      } else { loseLife(g); return; }
    }
  }
}
function loseLife(by) {
  G.mode = 'dying'; G.t = 1.6; G.mac.dying = 0; SFX.die();
  G.diedTo = by.id; G.diedAt = [Math.round(G.mac.x), Math.round(G.mac.y)];
  G.lives--; G.ninths = 0;
  if (!store.get('lostmind', false) && G.counterBanner) G.say = { text: G.counterBanner, t: 7 };
  store.set('lostmind', true); G.poison = false; G.slowT = 0;
  emit('lifelost', { by: by.id, idx: G.idx, lives: G.lives });
  G.gawkyMode = G.gawkyMode === 'A' ? 'B' : 'A'; // Gawky flips every lost life
  G.deathSendback = G.lives <= 0;
  if (EQ.death) deathBurst(EQ.death);
}
// ---------- hazards: laser (4+), one-way tunnels and poison (5+), slow pellets (6+), reset tile (7+), turrets (9+), drifting (9.3+), pace creep (9.7+) ----------
const HZ = { laserIdleMin: 4, laserIdleMax: 7, laserWarn: 1.0, laserFire: 0.5, laserStun: 1.2, turretIdleMin: 3.5, turretIdleMax: 6.5, turretCharge: 0.9, boltSpeed: 14, turretStun: 1.2, driftCount: 4, driftSpeed: 1.3, paceMax: 0.35 };
function initHazards(m) {
  const fm = featureMaze(G.idx);
  G.slowT = 0; G.pace = 1;
  G.hz = { resetUsed: false, laser: { t: rnd(2.5, 4.5), phase: 'idle', x: -2, hit: false }, turrets: m.turrets.map(t => Object.assign({}, t, { t: rnd(2.5, HZ.turretIdleMax), phase: 'idle', bolt: null })), drift: [], total0: m.total };
  if (G.idx >= 11) initDrift(m);
}
function initDrift(m) {
  const cand = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (m.pel[r][c] === '.' && Math.abs(c - m.start[0]) + Math.abs(r - m.start[1]) >= 6 && !m.slowSet.has(c + ',' + r)) cand.push([c, r]);
  const out = [];
  while (out.length < HZ.driftCount && cand.length) { const [c, r] = cand.splice(Math.floor(Math.random() * cand.length), 1)[0]; m.pel[r][c] = null; out.push(Object.assign(newMover(c, r), { dx: 0, dy: 0 })); }
  G.hz.drift = out;
}
function doReset() {
  const m = G.m; G.hz.resetUsed = true;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) m.pel[r][c] = m.pelOrig[r][c];
  m.total = 0; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (m.pel[r][c]) m.total++;
  G.hz.total0 = m.total;
  if (G.idx >= 11) initDrift(m);
  SFX.reset(); toast('PELLETS RESTORED'); G.flash = 0.25; emit('reset', {});
}
function canDrift(m, c, r) { return c >= 0 && c < W && r >= 0 && r < H && canMac(m, c, r) && tileAt(m, c, r) !== 'T'; }
function stunMac(t) { if (G.mac.stun < t) G.mac.stun = t; SFX.zap(); G.flash = 0.2; }
function updateHazards(dt) {
  const m = G.m, hz = G.hz, mc = G.mac, fm = featureMaze(G.idx);
  if (G.slowT > 0) G.slowT -= dt;
  // laser
  if (m.laserRow != null) {
    const L = hz.laser; L.t -= dt;
    if (L.phase === 'idle' && L.t <= 0) { L.phase = 'warn'; L.t = HZ.laserWarn; L.beeped = 0; }
    else if (L.phase === 'warn') {
      if (L.t < HZ.laserWarn - L.beeped * 0.25) { SFX.laserWarn(); L.beeped++; }
      if (L.t <= 0) { L.phase = 'fire'; L.t = HZ.laserFire; L.hit = false; SFX.laserFire(); }
    } else if (L.phase === 'fire') {
      L.x = (1 - L.t / HZ.laserFire) * (W + 2) - 1;
      if (!L.hit && Math.abs(mc.y - m.laserRow) < 0.6 && Math.abs(mc.x - L.x) < 1.2) { L.hit = true; stunMac(HZ.laserStun); emit('laser', {}); }
      if (L.t <= 0) { L.phase = 'idle'; L.t = rnd(HZ.laserIdleMin, HZ.laserIdleMax); }
    }
  }
  // turrets
  for (const t of hz.turrets) {
    t.t -= dt;
    if (t.phase === 'idle' && t.t <= 0) { t.phase = 'charge'; t.t = HZ.turretCharge; SFX.turretCharge(); }
    else if (t.phase === 'charge' && t.t <= 0) { t.phase = 'idle'; t.t = rnd(HZ.turretIdleMin, HZ.turretIdleMax); t.bolt = { x: t.c + t.dir[0], y: t.r + t.dir[1] }; SFX.shot(); }
    if (t.bolt) {
      const b = t.bolt; b.x += t.dir[0] * HZ.boltSpeed * dt; b.y += t.dir[1] * HZ.boltSpeed * dt;
      const bc = Math.round(b.x), br = Math.round(b.y);
      if (isWall(tileAt(m, bc, br)) || bc < 0 || bc >= W || br < 0 || br >= H) t.bolt = null;
      else if (Math.hypot(b.x - mc.x, b.y - mc.y) < 0.55) { t.bolt = null; stunMac(HZ.turretStun); emit('turret', {}); }
    }
  }
  // drifting pellets: real wandering pellets (still counted in m.total), eaten by touching them
  for (let i = hz.drift.length - 1; i >= 0; i--) {
    const d = hz.drift[i];
    advance(d, HZ.driftSpeed * dt, (e, cx, cy) => {
      const opts = DIRS.filter(v => canDrift(m, cx + v[0], cy + v[1]));
      const fwd = opts.filter(v => !(v[0] === -e.dx && v[1] === -e.dy));
      const use = fwd.length ? fwd : opts;
      if (!use.length) { e.dx = e.dy = 0; return; }
      if (e.dx || e.dy) { const same = use.find(v => v[0] === e.dx && v[1] === e.dy); if (same && Math.random() < 0.6) return; }
      const v = use[Math.floor(Math.random() * use.length)]; e.dx = v[0]; e.dy = v[1];
    }, (c, r) => canDrift(m, c, r));
    if (Math.hypot(d.x - mc.x, d.y - mc.y) < 0.55) { hz.drift.splice(i, 1); m.total--; G.eaten++; addXP(1); SFX.waka(G.wakaN++); }
  }
  // pace creep
  if (G.idx >= 15) G.pace = 1 + HZ.paceMax * clamp(1 - m.total / Math.max(1, hz.total0), 0, 1);
}
function updateFruit(dt) {
  if (G.fruit) { G.fruit.t -= dt; if (G.fruit.t <= 0) G.fruit = null; }
  const q = G.fruitQueue[0];
  if (q && G.eaten >= q.at && !G.fruit) { const qq = G.fruitQueue.shift(); G.fruit = { kind: qq.kind, c: G.m.fruitTile[0], r: G.m.fruitTile[1], t: TUNING.fruitStay }; }
  const p = G.pinkPlan;
  if (p && G.eaten >= p.at && !(G.fruit && G.fruit.kind === 'pink')) {
    G.pinkPlan = null; G.fruit = { kind: 'pink', c: G.m.pinkTile[0], r: G.m.pinkTile[1], t: p.stay };
  }
}
function clearLevel() {
  G.mode = 'clear'; G.t = 2.4; SFX.clear(); addXP(50); emit('clear', { idx: G.idx });
  if (G.idx < 9) { if (G.lives < G.maxLives) G.lives++; }
  else { G.ninths++; if (G.ninths >= 9) { G.ninths = 0; if (G.lives < G.maxLives) G.lives++; } }
}
function nextLevel() {
  if (G.idx >= 17) { if (window.MPBoss) { window.MPBoss.start(1); } else G.mode = 'end'; return; }
  G.idx++;
  if (SH()) SH().between(() => startLevel()); else startLevel();
}

function update(dt) {
  if (SH() && SH().isOpen()) return;
  G.time += dt;
  updateParts(dt);
  if (G.say) { G.say.t -= dt; if (G.say.t <= 0) G.say = null; }
  G.toasts.forEach(t => t.t -= dt); G.toasts = G.toasts.filter(t => t.t > 0);
  if (G.flash > 0) G.flash -= dt;
  if (G.levelUpT > 0) G.levelUpT -= dt;
  if (G.mode === 'boss') { if (window.MPBoss) window.MPBoss.update(dt); return; }
  if (G.mode === 'ready') { G.t -= dt; if (G.t <= 0) { G.mode = 'play'; } }
  else if (G.mode === 'play') {
    updateMac(dt); updateGhosts(dt); collide();
    if (SH()) SH().tick(dt);
    if (G.mode === 'play') updateHazards(dt);
    if (G.mode === 'play') { updateFruit(dt); if (G.m.total <= 0) clearLevel(); }
  } else if (G.mode === 'dying') {
    G.t -= dt; G.mac.dying = 1 - G.t / 1.6;
    if (G.t <= 0) {
      store.set('brain', brain);
      if (G.deathSendback) { sendBack(true); } else { resetPositions(); G.mode = 'ready'; G.t = 1.8; }
    }
  } else if (G.mode === 'clear') { G.t -= dt; if (G.t <= 0) { G.mode = 'between'; nextLevel(); } }
}


// ---------- cosmetics: particles, trails, death animations ----------
G.parts = []; G.trailT = 0;
function addPart(p) { if (G.parts.length < 260) G.parts.push(p); }
function updateParts(dt) {
  for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; p.life -= dt; }
  G.parts = G.parts.filter(p => p.life > 0);
}
function spawnTrail() {
  const e = G.mac, t = EQ.trail; if (!t) return;
  const base = { x: e.x - e.dx * 0.3, y: e.y - e.dy * 0.3 };
  if (t === 'sparkles') addPart({ ...base, vx: rnd(-1, 1), vy: rnd(-1, 1), life: 0.5, max: 0.5, k: 'spark', c: Math.random() < 0.5 ? '#fff' : '#ffe680' });
  else if (t === 'flames') addPart({ ...base, vx: rnd(-0.4, 0.4), vy: rnd(-1.6, -0.6), life: 0.55, max: 0.55, k: 'flame' });
  else if (t === 'rainbow') addPart({ ...base, vx: 0, vy: 0, life: 0.7, max: 0.7, k: 'rainbow', hue: (G.time * 360) % 360 });
  else if (t === 'stars') addPart({ ...base, vx: rnd(-0.6, 0.6), vy: rnd(-0.6, 0.6), life: 0.8, max: 0.8, k: 'star' });
  else if (t === 'crown') addPart({ ...base, vx: rnd(-0.3, 0.3), vy: rnd(-1, -0.4), life: 0.9, max: 0.9, k: 'crown' });
}
function deathBurst(kind) {
  const e = G.mac;
  if (kind === 'confetti') for (let i = 0; i < 60; i++) addPart({ x: e.x, y: e.y, vx: rnd(-5, 5), vy: rnd(-7, -1), g: 14, life: rnd(1, 1.7), max: 1.7, k: 'conf', c: `hsl(${Math.random() * 360},100%,60%)`, a: Math.random() * 6 });
  if (kind === 'explosion') for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, v = rnd(1, 7); addPart({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.5, 1.1), max: 1.1, k: 'boom' }); }
}
function drawParts() {
  ctx.textAlign = 'center';
  for (const p of G.parts) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    const x = px(p.x), y = py(p.y);
    if (p.k === 'spark') { ctx.fillStyle = p.c; ctx.fillRect(x - 2, y - 2, 4, 4); }
    else if (p.k === 'flame') { ctx.fillStyle = `hsl(${15 + Math.random() * 35},100%,55%)`; ctx.beginPath(); ctx.arc(x, y, 6 * ctx.globalAlpha + 1, 0, 7); ctx.fill(); }
    else if (p.k === 'rainbow') { ctx.fillStyle = `hsl(${p.hue},100%,60%)`; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    else if (p.k === 'star') { ctx.fillStyle = '#ffe680'; ctx.font = 'bold 14px ' + FONT; ctx.fillText('\u2605', x, y); }
    else if (p.k === 'crown') { ctx.fillStyle = '#f2c200'; ctx.font = 'bold 14px ' + FONT; ctx.fillText('\u265B', x, y); }
    else if (p.k === 'conf') { ctx.save(); ctx.translate(x, y); ctx.rotate(p.a + G.time * 8); ctx.fillStyle = p.c; ctx.fillRect(-3, -2, 6, 4); ctx.restore(); }
    else if (p.k === 'boom') { ctx.fillStyle = Math.random() < 0.5 ? '#ffb000' : '#ff3d00'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function skinStyle(x, y, r) {
  switch (EQ.skin) {
    case 'neon': return { f: '#0a0a14', s: '#00f0ff', g: '#ff2bd6' };
    case 'chrome': { const gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, '#fafcff'); gr.addColorStop(0.5, '#8e99a8'); gr.addColorStop(1, '#e8eef5'); return { f: gr, g: '#cfd8e6' }; }
    case 'skeleton': return { f: '#f2efe4', g: '#ffffff', skel: true };
    case 'disco': return { f: `hsl(${(G.time * 240) % 360},100%,60%)`, g: `hsl(${(G.time * 240 + 90) % 360},100%,60%)` };
    case 'gold': { const gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, '#fff2a8'); gr.addColorStop(0.5, '#d9a400'); gr.addColorStop(1, '#fff2a8'); return { f: gr, g: '#ffcf33' }; }
    case 'cosmic': { const gr = ctx.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, '#7a2cff'); gr.addColorStop(1, '#14003a'); return { f: gr, g: '#9b5cff', cosmic: true }; }
    default: return { f: '#ffd400', g: '#ffd400' };
  }
}
function drawHat(x, y, r) {
  const h = EQ.hat; if (!h) return;
  if (h === 'top') { ctx.fillStyle = '#111'; ctx.fillRect(x - 7, y - r - 11, 14, 11); ctx.fillRect(x - 11, y - r - 1, 22, 3); ctx.fillStyle = '#c0151f'; ctx.fillRect(x - 7, y - r - 4, 14, 2); }
  else if (h === 'crown') { ctx.fillStyle = '#f2c200'; ctx.beginPath(); ctx.moveTo(x - 9, y - r + 1); ctx.lineTo(x - 9, y - r - 9); ctx.lineTo(x - 4.5, y - r - 3); ctx.lineTo(x, y - r - 11); ctx.lineTo(x + 4.5, y - r - 3); ctx.lineTo(x + 9, y - r - 9); ctx.lineTo(x + 9, y - r + 1); ctx.closePath(); ctx.fill(); }
  else if (h === 'shades') { ctx.fillStyle = '#05050a'; ctx.fillRect(x - 10, y - 7, 20, 6); ctx.fillStyle = '#7aa0ff'; ctx.fillRect(x - 8, y - 6, 4, 1.5); ctx.fillRect(x + 2, y - 6, 4, 1.5); }
}

// ---------- rendering ----------
const PALETTE = ['#2f6bff', '#c03bff', '#18c6a8', '#ff5a3d', '#3aa0ff', '#ff3b8a', '#5de05d', '#ffb02e', '#6e7bff'];
function neon(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
function noGlow() { ctx.shadowBlur = 0; }
function px(c) { return c * T + T / 2; }
function py(r) { return r * T + T / 2 + HUD; }

function drawMaze() {
  const m = G.m; let col = PALETTE[layoutIndex(G.idx) % PALETTE.length], glow = col;
  ctx.fillStyle = '#05050a'; ctx.fillRect(0, HUD, CW, H * T);
  if (EQ.wall === 'grid') { col = glow = '#19ff9c'; ctx.strokeStyle = 'rgba(25,255,156,0.07)'; ctx.lineWidth = 1; ctx.beginPath(); for (let c = 0; c <= W; c++) { ctx.moveTo(c * T, HUD); ctx.lineTo(c * T, HUD + H * T); } for (let r = 0; r <= H; r++) { ctx.moveTo(0, HUD + r * T); ctx.lineTo(CW, HUD + r * T); } ctx.stroke(); }
  if (EQ.wall === 'sunset') { const bg = ctx.createLinearGradient(0, HUD, 0, HUD + H * T); bg.addColorStop(0, '#1a0626'); bg.addColorStop(1, '#2d0a1e'); ctx.fillStyle = bg; ctx.fillRect(0, HUD, CW, H * T); const gr = ctx.createLinearGradient(0, HUD, 0, HUD + H * T); gr.addColorStop(0, '#ffb000'); gr.addColorStop(1, '#ff2f92'); col = gr; glow = '#ff6a5a'; }
  // Bossy zone (faint tint)
  if (featureMaze(G.idx) >= 3) {
    const z = zoneOf(m);
    ctx.fillStyle = 'rgba(255,154,31,0.07)';
    for (let r = z.r0; r <= z.r1; r++) for (let c = z.c0; c <= z.c1; c++) if (!isWall(tileAt(m, c, r))) ctx.fillRect(c * T, r * T + HUD, T, T);
  }
  ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = col; neon(glow, 8);
  ctx.beginPath();
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!isWall(m.grid[r][c])) continue;
    const x = c * T, y = r * T + HUD, k = 3;
    const open = (dc, dr) => { const ch = tileAt(m, c + dc, r + dr); return !isWall(ch) && !(c + dc < 0 || c + dc >= W || r + dr < 0 || r + dr >= H); };
    if (open(0, -1)) { ctx.moveTo(x + k, y + k); ctx.lineTo(x + T - k, y + k); }
    if (open(0, 1)) { ctx.moveTo(x + k, y + T - k); ctx.lineTo(x + T - k, y + T - k); }
    if (open(-1, 0)) { ctx.moveTo(x + k, y + k); ctx.lineTo(x + k, y + T - k); }
    if (open(1, 0)) { ctx.moveTo(x + T - k, y + k); ctx.lineTo(x + T - k, y + T - k); }
  }
  ctx.stroke(); noGlow();
  // ghost gate
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (m.grid[r][c] === '-') {
    ctx.fillStyle = '#ff8ad8'; ctx.fillRect(c * T + 2, r * T + HUD + T / 2 - 2, T - 4, 4);
  }
  // pellets
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const p = m.pel[r][c]; if (!p) continue;
    if (p === '.') {
      if (m.slowSet.has(c + ',' + r)) { ctx.fillStyle = '#7a8a2e'; neon('#6b7d1f', 8); ctx.beginPath(); ctx.arc(px(c), py(r), 4.5, 0, 7); ctx.fill(); noGlow(); ctx.fillStyle = '#2b3210'; ctx.fillRect(px(c) - 2.5, py(r) - 1.5, 2, 2); ctx.fillRect(px(c) + 0.5, py(r) - 1.5, 2, 2); }
      else { ctx.fillStyle = '#ffe9b0'; ctx.fillRect(px(c) - 2, py(r) - 2, 4, 4); }
    }
    else if (Math.floor(G.time * 3) % 2 === 0 || G.mode !== 'play') {
      ctx.fillStyle = '#fff'; neon('#fff', 10); ctx.beginPath(); ctx.arc(px(c), py(r), 7, 0, 7); ctx.fill(); noGlow();
    }
  }
  drawHazards();
  // fruit
  const f = G.fruit;
  if (f) {
    const blink = f.t < 2.5 && Math.floor(G.time * 6) % 2 === 0;
    if (!blink) {
      const x = px(f.c), y = py(f.r);
      if (f.kind === 'poison') {
        ctx.fillStyle = '#9b3dff'; neon('#9b3dff', 12); ctx.beginPath(); ctx.arc(x - 5, y + 4, 6, 0, 7); ctx.arc(x + 5, y + 4, 6, 0, 7); ctx.fill(); noGlow();
        ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 5, y - 1); ctx.lineTo(x, y - 9); ctx.lineTo(x + 5, y - 1); ctx.stroke();
        ctx.strokeStyle = 'rgba(190,120,255,.7)'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const ph = G.time * 3 + i * 2; ctx.beginPath(); ctx.moveTo(x - 8 + i * 8, y - 8); ctx.quadraticCurveTo(x - 4 + i * 8 + Math.sin(ph) * 3, y - 14, x - 8 + i * 8 + Math.cos(ph) * 3, y - 20); ctx.stroke(); }
      } else if (f.kind === 'pink') {
        ctx.fillStyle = '#ff69b4'; neon('#ff69b4', 12); ctx.beginPath(); ctx.arc(x, y + 2, 9, 0, 7); ctx.fill(); noGlow();
        ctx.strokeStyle = '#ff69b4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.quadraticCurveTo(x + 4, y - 12, x + 9, y - 10); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('1UP', x, y + 5);
      } else {
        ctx.fillStyle = '#ff2d2d'; neon('#ff2d2d', 10);
        ctx.beginPath(); ctx.arc(x - 5, y + 4, 6, 0, 7); ctx.arc(x + 5, y + 4, 6, 0, 7); ctx.fill(); noGlow();
        ctx.strokeStyle = '#7dff6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 5, y - 1); ctx.lineTo(x, y - 9); ctx.lineTo(x + 5, y - 1); ctx.stroke();
      }
    }
  }
}

function drawHazards() {
  const m = G.m, hz = G.hz;
  // one-way tunnel chevrons
  if (m.oneway) {
    ctx.save(); ctx.font = 'bold 16px ' + FONT; ctx.textAlign = 'center';
    for (let r = 0; r < H; r++) {
      if (m.grid[r][0] === 'T') { ctx.fillStyle = 'rgba(120,255,160,' + (0.45 + 0.35 * Math.sin(G.time * 5)) + ')'; ctx.fillText('<', px(0) + 2, py(r) + 5); }
      if (m.grid[r][W - 1] === 'T') { ctx.fillStyle = 'rgba(255,80,100,0.8)'; ctx.fillText('x', px(W - 1), py(r) + 5); }
    }
    ctx.restore();
  }
  // reset tile
  if (m.resetTile) {
    const [c, r] = m.resetTile, used = hz.resetUsed;
    ctx.fillStyle = used ? 'rgba(80,80,100,.35)' : 'rgba(0,220,255,' + (0.28 + 0.1 * Math.sin(G.time * 4)) + ')'; ctx.fillRect(c * T + 2, r * T + HUD + 2, T - 4, T - 4);
    ctx.strokeStyle = used ? '#556' : '#3ae0ff'; ctx.lineWidth = 1.5; ctx.strokeRect(c * T + 4, r * T + HUD + 4, T - 8, T - 8);
  }
  // drifting pellets
  for (const d of hz.drift) { ctx.fillStyle = '#ffe9b0'; ctx.fillRect(px(d.x) - 2, py(d.y) - 2, 4, 4); ctx.strokeStyle = 'rgba(255,233,176,' + (0.35 + 0.25 * Math.sin(G.time * 6)) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px(d.x), py(d.y), 6, 0, 7); ctx.stroke(); }
  // laser
  if (m.laserRow != null) {
    const L = hz.laser, y = m.laserRow * T + HUD;
    if (L.phase === 'warn') { const on = Math.floor(G.time * 10) % 2 === 0; ctx.fillStyle = on ? 'rgba(255,40,60,.28)' : 'rgba(255,40,60,.1)'; ctx.fillRect(T, y, (W - 2) * T, T); }
    if (L.phase === 'fire') {
      const x = L.x * T + T / 2;
      ctx.fillStyle = 'rgba(255,60,80,.18)'; ctx.fillRect(T, y, (W - 2) * T, T);
      const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(.5, 'rgba(255,230,230,1)'); g.addColorStop(1, 'rgba(255,40,60,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 26, y + 2, 52, T - 4);
    }
    if (L.phase !== 'idle') { ctx.fillStyle = '#ff3d55'; ctx.fillRect(0, y + 8, 5, T - 16); ctx.fillRect(CW - 5, y + 8, 5, T - 16); }
  }
  // turrets
  for (const t of hz.turrets) {
    const x = t.c * T + T / 2, y = t.r * T + HUD + T / 2, a = Math.atan2(t.dir[1], t.dir[0]);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = t.phase === 'charge' ? '#ff5a3d' : '#7a8099'; ctx.fillRect(-9, -9, 18, 18); ctx.fillStyle = '#2a2f44'; ctx.fillRect(2, -4, 14, 8);
    if (t.phase === 'charge') { const k = 1 - t.t / HZ.turretCharge; ctx.fillStyle = 'rgba(255,200,80,' + (0.3 + k * 0.7) + ')'; neon('#ffb000', 12); ctx.beginPath(); ctx.arc(17, 0, 3 + k * 6, 0, 7); ctx.fill(); noGlow(); }
    ctx.restore();
    if (t.bolt) { ctx.fillStyle = '#ffd24a'; neon('#ffb000', 10); ctx.beginPath(); ctx.arc(t.bolt.x * T + T / 2, t.bolt.y * T + HUD + T / 2, 5, 0, 7); ctx.fill(); noGlow(); }
  }
}
function macBody(x, y, r, ang, mouth) {
  const st = skinStyle(x, y, r);
  ctx.fillStyle = st.f; neon(st.g, 12);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, ang + mouth, ang + Math.PI * 2 - mouth); ctx.closePath(); ctx.fill();
  if (st.s) { ctx.strokeStyle = st.s; ctx.lineWidth = 2; ctx.stroke(); }
  noGlow();
  if (st.skel) { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x + Math.cos(ang - 1.1) * r * 0.5, y + Math.sin(ang - 1.1) * r * 0.5, 3.2, 0, 7); ctx.fill(); }
  if (st.cosmic) { ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 6 + i * 4, y - 5 + ((i * 7) % 9), 1.5, 1.5); }
}
function drawMac() {
  const e = G.mac, x = px(e.x), y = py(e.y), r = T * 0.42;
  const ang = Math.atan2(e.face[1], e.face[0]);
  let mouth = (Math.sin(e.anim * 2.4) * 0.5 + 0.5) * 0.45 + 0.04;
  if (G.mode === 'dying') {
    const d = e.dying, kind = EQ.death;
    if (kind === 'confetti' || kind === 'explosion') {
      if (kind === 'explosion' && d < 0.35) { ctx.fillStyle = `rgba(255,240,200,${0.9 - d * 2.5})`; ctx.beginPath(); ctx.arc(x, y, 8 + d * 90, 0, 7); ctx.fill(); }
      if (d < 0.08) macBody(x, y, r, ang, 0.2);
      return;
    }
    if (kind === 'rocket') {
      const ry = y - d * d * 360;
      ctx.fillStyle = '#e8eef5'; ctx.fillRect(x - 3, ry - 10, 6, 16);
      ctx.fillStyle = '#ff3d3d'; ctx.beginPath(); ctx.moveTo(x - 3, ry - 10); ctx.lineTo(x, ry - 17); ctx.lineTo(x + 3, ry - 10); ctx.fill();
      ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.moveTo(x - 3, ry + 6); ctx.lineTo(x, ry + 6 + 8 + Math.random() * 6); ctx.lineTo(x + 3, ry + 6); ctx.fill();
      return;
    }
    if (kind === 'faint') {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - d * 0.8); ctx.translate(x, y + d * 12); ctx.rotate(d * 1.6);
      macBody(0, 0, r, ang, 0.3);
      ctx.fillStyle = '#05050a'; ctx.font = 'bold 9px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('x', 1, -4);
      ctx.restore(); return;
    }
    mouth = d * Math.PI;
    if (d > 0.98) return;
  }
  macBody(x, y, r, ang, mouth);
  if (G.mode !== 'dying') drawHat(x, y, r);
  if (e.stun > 0 && G.mode !== 'dying') {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const a = G.time * 6 + i * 2.1; ctx.fillText('*', x + Math.cos(a) * 14, y - 16 + Math.sin(a) * 4); }
  }
}

function ghostColor(g) {
  if (g.state === 'eyes') return null;
  if (g.fright) return (G.power < 2 && Math.floor(G.time * 6) % 2 === 0) ? '#f4f4ff' : '#2b2bd8';
  if (g.id === 'thinky' && EQ['ghost:thinky_gold']) return '#ffd24d';
  if (g.id === 'gawky' && EQ['ghost:gawky_ice']) return G.gawkyMode === 'A' ? '#d6eeff' : '#2f5d9c';
  if (g.id === 'bossy' && EQ['ghost:bossy_lava']) return Math.floor(G.time * 8) % 2 ? '#ff4500' : '#ff7a1a';
  if (g.id === 'doze' && EQ['ghost:doze_glow']) return '#e6ffe6';
  if (g.id === 'gawky') return G.gawkyMode === 'A' ? '#ff3b3b' : '#33f0ff';
  return g.color;
}
function drawGhost(g) {
  if (g.state === 'house' && G.mode === 'dying') return;
  const x = px(g.x), y = py(g.y), r = T * 0.44;
  const col = ghostColor(g);
  const wob = Math.sin(G.time * 12 + g.x * 3) * 2;
  if (col) {
    ctx.fillStyle = col; neon(col, g.fright ? 6 : 12);
    ctx.beginPath();
    ctx.arc(x, y - 1, r, Math.PI, 0);
    ctx.lineTo(x + r, y + r - 2);
    for (let i = 0; i < 4; i++) { const sx = x + r - (i + 0.5) * (r * 2 / 4); ctx.lineTo(sx, y + r - 2 - (i % 2 === 0 ? 4 + wob * 0.3 : 0)); ctx.lineTo(x + r - (i + 1) * (r * 2 / 4), y + r - 2); }
    ctx.closePath(); ctx.fill(); noGlow();
    if (g.id === 'doze') { ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); }
  }
  // eyes
  if (g.fright && col) {
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 6, y - 5, 4, 4); ctx.fillRect(x + 2, y - 5, 4, 4);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 7, y + 5); for (let i = 0; i < 5; i++) ctx.lineTo(x - 7 + i * 3.5, y + (i % 2 ? 5 : 8)); ctx.stroke();
  } else {
    const fx = g.dx || 0, fy = g.dy || 0;
    const droopy = g.id === 'doze' && !G.mac.moved;
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x + s * 5.5, y - 3, 4, droopy ? 2.2 : 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#0a0a30'; ctx.beginPath(); ctx.arc(x + s * 5.5 + fx * 1.8, y - 3 + fy * 2 + (droopy ? 1 : 0), 2, 0, 7); ctx.fill();
    }
    if (g.id === 'gawky' && G.mode === 'play' && g.state === 'active') { // wide-view tell: brow when Mac is looking
      if (macLooksAt(g)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10, y - 11); ctx.lineTo(x - 2, y - 8); ctx.moveTo(x + 10, y - 11); ctx.lineTo(x + 2, y - 8); ctx.stroke(); }
    }
  }
  if (g.alert > 0) { ctx.fillStyle = '#fff'; neon('#fff', 8); ctx.font = 'bold 20px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('!', x, y - 18); noGlow(); }
  if (g.id === 'bossy' && (g.bs === 'chase' || g.bs === 'lunge') && col) { // speed lines
    ctx.strokeStyle = 'rgba(255,200,120,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - (g.dx || 0) * 16 - 3 * i, y - 8 + i * 8 - (g.dy || 0) * 16); ctx.lineTo(x - (g.dx || 0) * 26 - 3 * i, y - 8 + i * 8 - (g.dy || 0) * 26); ctx.stroke(); }
  }
}

function drawHUD() {
  ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, CW, HUD);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  // lives
  ctx.font = 'bold 22px ' + FONT; ctx.fillStyle = '#ff4d6d'; neon('#ff4d6d', 8);
  const shown = Math.min(G.lives, 9);
  ctx.fillText('♥'.repeat(shown), 12, 20); noGlow();
  if (G.idx >= 9) { // ninths of a heart
    for (let i = 0; i < 9; i++) { ctx.fillStyle = i < G.ninths ? '#ff4d6d' : '#2a2a3a'; ctx.fillRect(12 + i * 10, 38, 8, 8); }
  }
  // maze label
  ctx.textAlign = 'center'; ctx.font = 'bold 20px ' + FONT; ctx.fillStyle = '#9bd1ff'; neon('#9bd1ff', 6);
  ctx.fillText('MAZE ' + levelLabel(G.idx), CW / 2, 20); noGlow();
  // XP bar
  const bw = 180, bx = CW - bw - 12, need = xpNeed(G.level);
  ctx.textAlign = 'right'; ctx.font = 'bold 16px ' + FONT; ctx.fillStyle = '#c9ffb0';
  ctx.fillText('LV ' + G.level, CW - 12, 16);
  ctx.fillStyle = '#1a1a28'; ctx.fillRect(bx, 30, bw, 10);
  ctx.fillStyle = '#7dff6a'; ctx.fillRect(bx, 30, bw * clamp(G.xp / need, 0, 1), 10);
  ctx.strokeStyle = '#3b3b55'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, 30.5, bw, 10);
  ctx.textAlign = 'left';
}

function bannerText(t, sub, color) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5,5,10,0.65)'; ctx.fillRect(0, HUD + H * T / 2 - 44, CW, 88);
  ctx.font = 'bold 34px ' + FONT; ctx.fillStyle = color || '#fff'; neon(color || '#fff', 14);
  ctx.fillText(t, CW / 2, HUD + H * T / 2 - (sub ? 10 : 0)); noGlow();
  if (sub) { ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = '#cfd8ff'; ctx.fillText(sub, CW / 2, HUD + H * T / 2 + 24); }
}

function drawTitle() {
  ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, CW, CH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 76px ' + FONT; ctx.fillStyle = '#ffd400'; neon('#ffd400', 22);
  ctx.fillText('MAC-PAN', CW / 2, 200); noGlow();
  ctx.font = 'bold 20px ' + FONT; ctx.fillStyle = '#9bd1ff'; neon('#9bd1ff', 8);
  ctx.fillText('by Torturers LLC', CW / 2, 262); noGlow();
  // wandering Mac
  const x = ((G.time * 90) % (CW + 120)) - 60; ctx.fillStyle = '#ffd400'; ctx.beginPath();
  const m = (Math.sin(G.time * 10) * 0.5 + 0.5) * 0.5 + 0.05; ctx.moveTo(x, 340); ctx.arc(x, 340, 22, m, Math.PI * 2 - m); ctx.closePath(); ctx.fill();
  if (Math.floor(G.time * 2) % 2 === 0) { ctx.font = 'bold 22px ' + FONT; ctx.fillStyle = '#fff'; ctx.fillText('PRESS ANY KEY', CW / 2, 450); }
}

function drawShopStub() {
  ctx.fillStyle = '#0b0b16'; ctx.fillRect(0, 0, CW, CH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px ' + FONT; ctx.fillStyle = '#ff8ad8'; neon('#ff8ad8', 12);
  ctx.fillText('SENT BACK TO MAZE 1', CW / 2, 220); noGlow();
  ctx.font = 'bold 18px ' + FONT; ctx.fillStyle = '#cfd8ff';
  ctx.fillText('the store is open...', CW / 2, 280);
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, CW, CH);
  ctx.textBaseline = 'middle';
  if (G.mode === 'title') { drawTitle(); return; }
  if (G.mode === 'shop') { drawShopStub(); return; }
  if (G.mode === 'end') {
    ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, CW, CH); bannerText('9.9 CLEARED', 'the boss arrives in a later build. press enter', '#ffd400'); return;
  }
  if (G.mode === 'boss') { if (window.MPBoss) window.MPBoss.render(); if (G.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + G.flash * 2 + ')'; ctx.fillRect(0, 0, CW, CH); } return; }
  drawHUD(); drawMaze();
  drawParts();
  for (const g of G.ghosts) drawGhost(g);
  drawMac();
  if (G.say) { ctx.save(); ctx.globalAlpha = clamp(G.say.t, 0, 1); ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(0, CH - 70, CW, 44); ctx.fillStyle = '#ffd400'; ctx.font = 'bold 18px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(G.say.text, CW / 2, CH - 42); ctx.restore(); }
  for (const t of G.toasts) { ctx.fillStyle = '#fff'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.globalAlpha = clamp(t.t, 0, 1); ctx.fillText(t.text, px(t.x), py(t.y) - 20 - (1.2 - t.t) * 16); ctx.globalAlpha = 1; }
  if (G.mode === 'ready') bannerText('READY!', null, '#ffd400');
  if (G.mode === 'clear') bannerText('MAZE CLEAR', G.idx < 9 ? '+1 LIFE' : (G.ninths === 0 ? '+1 LIFE (9/9)' : G.ninths + '/9 OF A HEART'), '#7dff6a');
  if (G.levelUpT > 0) { ctx.globalAlpha = clamp(G.levelUpT, 0, 1); bannerText('LEVEL UP!', null, '#7dff6a'); ctx.globalAlpha = 1; }
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + G.flash * 2 + ')'; ctx.fillRect(0, 0, CW, CH); }
}

window.addEventListener('beforeunload', () => store.set('brain', brain));

// ---------- loop ----------
let last = performance.now(), acc = 0, frameN = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  const dt = 1 / 120;
  while (acc >= dt) { update(dt); acc -= dt; }
  if (++frameN % 20 === 0) { EQ = SH() ? SH().equipped() : {}; }
  if (SH()) SH().setArrow(G.mode === 'ready' || G.mode === 'play' || G.mode === 'dying' || G.mode === 'clear');
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function drawSayBanner() { if (G.say) { ctx.save(); ctx.globalAlpha = clamp(G.say.t, 0, 1); ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(0, 60, CW, 44); ctx.fillStyle = '#ffd400'; ctx.font = 'bold 18px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(G.say.text, CW / 2, 82); ctx.restore(); } }
window.MPCore = { ctx, CW, CH, FONT, G, SFX, beep, clamp, rnd, emit, brain, store, sendBack, neon, noGlow, macBody: (...a) => macBody(...a), drawSay: drawSayBanner };
window.MPHost = {
  onEvent: null,
  level: () => G.level,
  prestige() { G.level = 1; G.xp = 0; store.set('xp', 0); store.set('level', 1); },
  // ---- cloud sync + control panel ----
  progress: () => ({ idx: G.idx, lives: G.lives, level: G.level, xp: Math.round(G.xp * 100) / 100, ninths: G.ninths, inrun: store.get('inrun', false) }),
  status: () => ({ mode: G.mode, idx: G.idx, lives: G.lives, level: G.level, ninths: G.ninths, gawky: G.gawkyMode, shop: !!(SH() && SH().isOpen()),
    x: G.mac ? Math.round(G.mac.x * 10) / 10 : 0, y: G.mac ? Math.round(G.mac.y * 10) / 10 : 0, eaten: G.eaten, total: G.m ? G.m.total : 0 }),
  hydrate(p) {
    if (!p || typeof p.level !== 'number') return;
    G.level = p.level; G.xp = p.xp || 0; store.set('xp', G.xp); store.set('level', G.level);
    if (G.mode === 'title') { G.pendingSendback = !!p.inrun; store.set('inrun', !!p.inrun); }
  },
  brainGet: () => brain,
  brainSet(b) { if (b && b.j && G.mode === 'title') { brain.j = b.j; brain.n = b.n || 0; store.set('brain', brain); } },
  brainWipe() { brain.j = {}; brain.n = 0; store.set('brain', brain); },
  lungeUsed: () => lunge.used,
  lungeSet(v) { lunge.used = !!v; store.set('lunge', lunge.used); },
  applyConfig(c) {
    if (!c) return;
    if (c.tuning) for (const k of Object.keys(c.tuning)) if (k in TUNING && typeof c.tuning[k] === 'number' && isFinite(c.tuning[k])) TUNING[k] = c.tuning[k];
    if (typeof c.maxLives === 'number') G.maxLives = clamp(Math.round(c.maxLives), 1, 99);
    if (c.shop && SH()) SH().setConfig(c.shop);
    if (c.boss && window.MPBoss) window.MPBoss.setConfig(c.boss);
    if (typeof c.counterBanner === 'string') G.counterBanner = c.counterBanner.slice(0, 80);
    if (typeof c.silentGrants === 'boolean' && SH()) SH().setSilent(c.silentGrants);
  },
  cmd(c) {
    switch (c.type) {
      case 'giveXP': addXP(+c.n || 0); break;
      case 'setLevel': G.level = clamp(Math.round(+c.n || 1), 1, 100000); G.xp = 0; store.set('level', G.level); store.set('xp', 0); break;
      case 'setLives': G.lives = clamp(Math.round(+c.n || 0), 1, G.maxLives); break;
      case 'sendBack': if (G.mode === 'play' || G.mode === 'ready') { sendBack(true); } else { G.pendingSendback = true; store.set('inrun', true); } break;
      case 'gawky': if (c.mode === 'A' || c.mode === 'B') G.gawkyMode = c.mode; break;
      case 'say': G.say = { text: String(c.text || '').slice(0, 80), t: 6 }; break;
      case 'boss': if (window.MPBoss) { G.mode = 'boss'; window.MPBoss.jump(+c.stage || 1); } break;
      case 'rearmLunge': this.lungeSet(false); break;
      case 'wipeBrain': this.brainWipe(); break;
    }
  },
};

// dev hooks, only with #dev in the address (used for automated testing)
if (location.hash === '#dev') window.MP = { boss: () => window.MPBoss, G, update, render, startLevel, parseMaze, bfs, canMac, brain, TUNING, sendBack, EQ: () => EQ, clearLevel, nextLevel, lunge, loseLife, beginRun };
})();
