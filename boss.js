// MAC-PAN MAX: the level 10 boss. Stage 1 dodge box, stage 2 bullet hell, stage 3 the "win", then the ending screen.
(() => {
'use strict';
const K = () => window.MPCore;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const CFG = { hitCost: 1, invuln: 1.5, roundLen: 8, speed: 1, hiddenHP: 40, talkFreq: 1, personal: [], fakeBest: '',
  patterns: { rain: true, laser: true, turret: true, parade: true, coin: true } };

// ---------- trash talk ----------
const LINES = {
  entrance: ['Oh look, the human participation trophy has arrived.', 'Like the shades? You could never pull them off. Or pull anything off, really.', 'Ten levels and you still look lost. Impressive, in a sad way.', "Take your time. I've got all day, and you've got no hope."],
  hit: ['Did you mean to do that? Because that\u2019s even worse.', "I've seen furniture with better reflexes.", "I wasn't even aiming. You just can't stop walking into things.", "That's twice now. At this rate I'll just wait for you to hurt yourself.", "You're not bad at this. 'Bad' implies some skill was involved.", 'Do you want me to play with my eyes closed? You\u2019d still lose.'],
  dodge: ['Lucky. Even a blind squirrel finds a nut, and you\u2019re a very loud squirrel.', 'A broken clock is right twice a day. You\u2019re a very loud clock.', 'Fine, you dodged that one. I was going easy, which is the only way you survive.', 'Nice dodge. Pity about the rest of you.', "You're hard to hit. So is a wall, and walls have better personalities.", "Don't smile. It was an accident, and everyone saw."],
  perfect: ['That tickled. You hit like a wet noodle with confidence.', "Beginner's luck, at level 9-point-something. Embarrassing.", 'I let you have that one. Pity makes me generous.', 'Was that supposed to hurt? My shades hurt more.', "Go on, celebrate. It's the only thing you'll win tonight."],
  miss: ['Swing and a miss. Was that a dance?', 'You missed. Impressive, given how big I am.', 'Even the bar felt sorry for you.'],
  idle: ['Are you stuck, or is this just how you play? Be honest.', "I can hear you thinking. It sounds like a fan in an empty room.", "Take your time. You're losing anyway.", 'Hello? Did your brain buffer?', "Press something. Anything. I'm bored of watching you fail at nothing."],
  idle2: ['Are you going to dodge until you die of old age?', "You can fight back, you know. Not that it'll help.", "I'd be offended that you're not trying, but I've seen you try. This is better."],
  p12: ['That was the warm-up. Hope you enjoyed your last good moment.', 'Now the real fight. Try not to cry.', "Find some cover. It won't hide your skill level."],
  p23: ['You actually got this far? Must be a glitch.', "Fine. Let's finish this before I get any more embarrassed for you."],
  death: ["Death number {deaths}. I'd say try harder, but you clearly peaked.", "That's {deaths} deaths. You're basically the game's favorite snack.", "You've died {deaths} times. Frankly, I'm impressed by your consistency.", "I'm not saying you're bad at this. The numbers are. The numbers are laughing.", 'Down again. The floor must be comfortable by now.', "You've got {lives} lives left, and you've wasted all the rest. Efficient.", 'Maybe try not dying. Wild idea, I know.'],
  thinky: ["You love that {corner} corner more than you've ever loved winning.", "I've watched you circle that wall block for three whole mazes. Thinky's bored of it, and so am I.", 'You always turn {direction} at that junction. Predictable, like everything else about you.', '{habit}. Yeah, we all know. Even the ghosts feel bad for you.', "I've been reading Thinky's notes. It's a very short book called 'Easy.'", "That trick worked in maze 4. Welcome to the part of the game where it doesn't."],
  s3: ['So you did it. You beat me. Mostly. Don\u2019t let it go to your head.', 'Everyone gets here eventually. Not everyone is this slow about it.', "Oh, and there's a small fee. For the effort of watching you.", "Don't look at me like that. I've seen you play, and I need the money.", 'Almost there. Keep going. Actually, never mind, you\u2019ll mess it up.'],
  tips: ['Tip: try winning faster next time. Slow is your whole brand.', "Tip: flawless runs get a better ending. Not that you'd know.", 'Tip: a real winner never needs a continue.'],
};
const lastLine = {};
function thinkyTokens() {
  const brain = K().brain; if (!brain || !brain.n || brain.n < 30) return null;
  const tot = [0, 0, 0, 0], q = { 'top-left': 0, 'top-right': 0, 'bottom-left': 0, 'bottom-right': 0 };
  for (const k of Object.keys(brain.j)) {
    const [c, r] = k.split(',').map(Number), a = brain.j[k]; let s = 0;
    for (let i = 0; i < 4; i++) { tot[i] += a[i]; s += a[i]; }
    q[(r < 9 ? 'top' : 'bottom') + '-' + (c < 11 ? 'left' : 'right')] += s;
  }
  const names = ['left', 'right', 'up', 'down'];
  const di = tot.indexOf(Math.max(...tot)), corner = Object.keys(q).sort((a, b) => q[b] - q[a])[0];
  const pct = Math.round(100 * tot[di] / Math.max(1, tot[0] + tot[1] + tot[2] + tot[3]));
  return { corner, direction: names[di], habit: 'You turn ' + names[di] + ' at junctions ' + pct + '% of the time' };
}
function line(group) {
  let pool = (LINES[group] || []).slice();
  const tk = thinkyTokens();
  if (group !== 'thinky' && tk && Math.random() < 0.25) pool = LINES.thinky.slice();
  if (CFG.personal && CFG.personal.length && Math.random() < 0.2) pool = CFG.personal.slice();
  pool = pool.filter(l => !/\{(corner|direction|habit)\}/.test(l) || tk);
  if (!pool.length) pool = (LINES[group] || ['...']).filter(l => !/\{(corner|direction|habit)\}/.test(l));
  let s, n = 0; do { s = pick(pool); } while (s === lastLine[group] && ++n < 5);
  lastLine[group] = s;
  const G = K().G, tokens = Object.assign({ deaths: B ? B.deaths : 0, lives: G.lives }, tk || {});
  return s.replace(/\{(\w+)\}/g, (m, k) => tokens[k] != null ? tokens[k] : '');
}

// ---------- state ----------
let B = null;
const held = {};
const TS1 = 38, BW = 15, BH = 9, BX0 = 60, BY0 = 178;     // stage 1 box
const TS2 = 22, MW = 31, MH = 15, MX0 = 4, MY0 = 196;      // stage 2 map
const MAP2 = [
  '###############################', '#..............B..............#', '#.......xxx.........xxx.......#', '#.............................#',
  '#...##.....##.....##.....##...#', '#...##...................##...#', '#........#...........#........#', '#..x.....#...xxxxx...#.....x..#',
  '#..x.....#...........#.....x..#', '#...##...................##...#', '#...##.....##.....##.....##...#', '#.............................#',
  '#.......xxx.........xxx.......#', '#..............M..............#', '###############################'];

function start(stage) {
  const G = K().G;
  B = { stage: stage || 1, t: 0, deaths: 0, hp: 100, hits: 0, shown: 100, invuln: 0, dead: 0, say: null, sayT: 0, talkCool: 2, idleT: 0, fireIdle: 0, flash: 0, shake: 0,
    mac: { x: 7.5, y: 6.5, face: [0, -1], anim: 0 }, ended: false };
  G.mode = 'boss';
  enter(B.stage, true);
  if (stage === 1 || !stage) say('entrance', 4.5, true);
}
function enter(stage, first) {
  B.stage = stage; B.t = 0; B.P = []; B.marks = []; B.later = []; B.beams = []; B.ghosts = []; B.turrets = [];
  B.mac.x = stage === 2 ? 15 : 7.5; B.mac.y = stage === 2 ? 13 : 6.5; B.invuln = 1.0;
  if (stage === 1) { B.round = 0; B.phase = 'intro'; B.pt = 1.2; B.rhits = 0; B.heat = Array.from({ length: BH }, () => new Array(BW).fill(0)); }
  if (stage === 2) {
    B.map = MAP2.map(r => r.split('').map(ch => ch === 'B' || ch === 'M' ? '.' : ch)); B.cover = {}; B.shots = 0; B.shootT = 0; B.idle30 = 0;
    B.sp = { a: 0, t: 0.5, vol: 2.5, volF: 0, bnc: 4, las: 7, gh: 12, brk: 6, crack: null }; B.boss = { x: 15, y: 1.2 };
    B.shownT = 0; B.face2 = [0, -1];
  }
  if (stage === 3) { B.s3 = { t: 0, text: 0, say: [line('s3'), line('s3')] }; }
}
function say(group, dur, force) {
  if (!B) return;
  if (!force && B.talkCool > 0) return;
  B.say = line(group); B.sayT = dur || 3.6; B.talkCool = (dur || 3.6) + rnd(2, 4) / Math.max(0.2, CFG.talkFreq);
}
function sayRaw(text, dur) { B.say = text; B.sayT = dur || 3; }

// ---------- player damage ----------
function hurt(why) {
  if (!B || B.invuln > 0 || B.dead > 0) return;
  const k = K(), G = k.G;
  G.lives = Math.max(0, G.lives - CFG.hitCost); B.invuln = CFG.invuln; B.shake = 0.25; B.flash = 0.2; B.rhits++;
  k.SFX.die(); k.store.set('lostmind', true); k.emit('bosshit', { stage: B.stage, by: why || '' });
  if (G.lives <= 0) { B.deaths++; B.dead = 1.8; say('death', 2.6, true); return; }
  say('hit', 3);
}
function spawnCheck() {}

// ---------- input ----------
function key(k, down) { held[k] = down; if (down && B && B.stage === 1 && B.phase === 'attack' && (k === 'enter' || k === 'j')) stopBar(); }
const dirKeys = () => {
  let x = 0, y = 0;
  if (held.a || held.arrowleft) x -= 1; if (held.d || held.arrowright) x += 1;
  if (held.w || held.arrowup) y -= 1; if (held.s || held.arrowdown) y += 1;
  return [x, y];
};

// ---------- stage 1 ----------
const bx = (x) => BX0 + x * TS1, by = (y) => BY0 + y * TS1;
function stopBar() {
  if (B.barDone) return;
  B.barDone = true; const d = Math.abs(B.bar - 0.5) * 2; // 0 center .. 1 edge
  let dmg = 0, kind = 'miss';
  if (d < 0.12) { dmg = 25; kind = 'perfect'; } else if (d < 0.4) { dmg = 15; kind = 'near'; } else if (d < 0.75) { dmg = 5; kind = 'edge'; }
  B.hp = Math.max(0, B.hp - dmg); B.result = { kind, dmg }; B.pt = 1.6; B.shake = dmg / 60;
  const k = K(); if (dmg) k.beep(300 + dmg * 20, 0.2, 'square', 0.07, 200); else k.beep(160, 0.3, 'sawtooth', 0.06, -60);
  B.talkCool = 0; say(kind === 'perfect' ? 'perfect' : kind === 'miss' ? 'miss' : 'hit', 3);
  if (kind === 'near' || kind === 'edge') { B.say = pick(['Ow. Ha. No.', 'Okay, that one counted.', 'A scratch. Adorable.']); }
}
function roundPatterns(r) {
  const on = Object.keys(CFG.patterns).filter(k => CFG.patterns[k]);
  const base = ['rain', 'laser', 'turret', 'parade', 'coin'];
  if (r < 5) { const p = base[r]; return CFG.patterns[p] ? [[p, false]] : [[pick(on) || 'rain', false]]; }
  const a = on.slice(); const out = [];
  for (let i = 0; i < 2 && a.length; i++) out.push([a.splice(Math.floor(Math.random() * a.length), 1)[0], true]);
  return out;
}
function startDodge() {
  B.phase = 'dodge'; B.pt = CFG.roundLen; B.rhits = 0; B.P = []; B.marks = []; B.later = []; B.beams = []; B.ghosts = []; B.turrets = [];
  B.pats = roundPatterns(B.round);
  for (const [p, light] of B.pats) initPat(p, light);
}
const mkTimer = (every, f) => ({ every, t: every * 0.6, f });
function initPat(p, light) {
  const L = light ? 1.4 : 1, S = CFG.speed;
  B.timers = B.timers || []; if (!B.timersFresh) { B.timers = []; B.timersFresh = true; }
  if (p === 'rain') B.timers.push(mkTimer(1.25 * L / S, () => {
    const gap = Math.floor(rnd(0, BW - 3));
    for (let c = 0; c < BW; c++) { if (c >= gap && c < gap + 3) continue; if (light && Math.random() < 0.45) continue;
      B.marks.push({ kind: 'tick', x: c + 0.5, y: 0.15, t: 0.6 }); B.later.push({ t: 0.6, f: () => B.P.push({ x: c + 0.5, y: -0.3, vx: 0, vy: 6.2 * S, r: 0.2, kind: 'pellet' }) }); }
  }));
  if (p === 'laser') B.timers.push(mkTimer(2.9 * L / S, () => {
    const row = Math.floor(rnd(0, BH)); B.marks.push({ kind: 'row', row, t: 1.0 }); B.later.push({ t: 1.0, f: () => { B.beams.push({ row, t: 0.35, hit: false }); K().beep(900, 0.35, 'sawtooth', 0.07, -600); } });
  }));
  if (p === 'turret') {
    const defs = [{ x: -0.5, y: 2.5, dx: 1, dy: 0 }, { x: -0.5, y: 6.5, dx: 1, dy: 0 }, { x: BW + 0.5, y: 4.5, dx: -1, dy: 0 }, { x: 3.5, y: -0.5, dx: 0, dy: 1 }, { x: 11.5, y: -0.5, dx: 0, dy: 1 }];
    B.turrets = defs.map((d, i) => Object.assign({ ph: i }, d)); let n = 0;
    B.timers.push(mkTimer(1.5 * L / S, () => { const g = n++ % 2; B.turrets.forEach((t, i) => { if (i % 2 === g) { t.charge = 0.7; B.later.push({ t: 0.7, f: () => { B.P.push({ x: t.x, y: t.y, vx: t.dx * 7 * S, vy: t.dy * 7 * S, r: 0.2, kind: 'bolt' }); K().beep(1100, 0.1, 'square', 0.05, -700); } }); } }); K().beep(500, 0.15, 'triangle', 0.05, 300); }));
  }
  if (p === 'parade') {
    const mk = (id, x, y, vx, vy) => B.ghosts.push({ id, x, y, vx, vy, mode: B.deaths % 2 ? 'B' : 'A' });
    mk('thinky', -0.5, 2, 1, 0); mk('gawky', BW + 0.5, 6, -1, 0);
    if (!light) { mk('bossy', 7, -0.5, 0, 1); mk('doze', 7, BH + 0.5, 0, -1); }
    B.tint = { x0: 9, x1: 14.8, y0: 3, y1: 8.8 };
  }
  if (p === 'coin') B.timers.push(mkTimer(1.8 * L / S, () => {
    const sx = rnd(3, BW - 3), tx = rnd(1, BW - 1), ty = rnd(3, BH - 1), a = Math.atan2(ty + 0.5, tx - sx);
    B.marks.push({ kind: 'coin', x: sx, y: -0.2, t: 0.7 });
    B.later.push({ t: 0.7, f: () => B.P.push({ x: sx, y: -0.2, vx: Math.cos(a) * 5.2 * S, vy: Math.sin(a) * 5.2 * S, r: 0.3, kind: 'coin', bounced: false, life: 6 }) });
  }));
}
function updateStage1(dt) {
  const k = K(), m = B.mac;
  if (B.phase === 'intro') { B.pt -= dt; if (B.pt <= 0) { B.timersFresh = false; startDodge(); } }
  else if (B.phase === 'dodge') {
    B.pt -= dt;
    for (const t of B.timers) { t.t -= dt; if (t.t <= 0) { t.t = t.every; t.f(); } }
    if (B.pt <= 0) {
      B.phase = 'attack'; B.bar = 0; B.barT = 0; B.barDone = false; B.pt = 6; B.P = []; B.marks = []; B.beams = []; B.ghosts = []; B.later = []; B.timers = []; B.turrets = [];
      if (B.rhits === 0) { B.talkCool = 0; say('dodge', 3); }
    }
  } else if (B.phase === 'attack') {
    B.barT += dt; B.bar = 0.5 + 0.5 * Math.sin(B.barT * 2.9 * Math.max(0.7, CFG.speed));
    B.pt -= dt;
    if (B.barDone) { if (B.pt <= 0) nextRound(); }
    else if (B.pt <= 0 - 0) { B.barDone = true; B.result = { kind: 'miss', dmg: 0 }; B.pt = 1.2; B.talkCool = 0; say('miss', 3); }
  }
  // generic: timed events, marks, beams
  for (const l of B.later) l.t -= dt; B.later = B.later.filter(l => { if (l.t <= 0) { l.f(); return false; } return true; });
  for (const mk of B.marks) mk.t -= dt; B.marks = B.marks.filter(x => x.t > 0);
  for (const t of B.turrets) if (t.charge > 0) t.charge -= dt;
  // Mac movement
  if (B.phase === 'intro' || B.phase === 'dodge') {
    const [dx, dy] = dirKeys(), n = Math.hypot(dx, dy) || 1, sp = 5.6;
    m.x = clamp(m.x + dx / n * sp * dt, 0.4, BW - 0.4); m.y = clamp(m.y + dy / n * sp * dt, 0.4, BH - 0.4);
    if (dx || dy) { m.face = [dx / n, dy / n]; m.anim += dt * 9; B.idleT = 0; } else B.idleT += dt;
    const cx = Math.min(BW - 1, Math.floor(m.x)), cy = Math.min(BH - 1, Math.floor(m.y)); B.heat[cy][cx] += dt;
    if (B.idleT > 6) { B.idleT = 0; B.talkCool = 0; say('idle', 3); }
  }
  // projectiles
  for (let i = B.P.length - 1; i >= 0; i--) {
    const p = B.P[i]; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'coin') {
      p.life -= dt; p.spin = (p.spin || 0) + dt * 14;
      if (!p.bounced) { if (p.x < p.r || p.x > BW - p.r) { p.vx *= -1; p.bounced = true; p.x = clamp(p.x, p.r, BW - p.r); } if (p.y > BH - p.r) { p.vy *= -1; p.bounced = true; p.y = BH - p.r; } }
      if (p.life <= 0) { B.P.splice(i, 1); continue; }
    }
    if (p.x < -1.5 || p.x > BW + 1.5 || p.y < -1.5 || p.y > BH + 1.5) { B.P.splice(i, 1); continue; }
    if (Math.hypot(p.x - m.x, p.y - m.y) < p.r + 0.28 && B.phase === 'dodge') { B.P.splice(i, 1); hurt(p.kind); }
  }
  for (const b of B.beams) { b.t -= dt; if (!b.hit && B.phase === 'dodge' && Math.abs(m.y - (b.row + 0.5)) < 0.55) { b.hit = true; hurt('laser'); } }
  B.beams = B.beams.filter(b => b.t > 0);
  // parade ghosts
  const mv = (dirKeys()[0] || dirKeys()[1]);
  for (const g of B.ghosts) {
    let sp = 2.2 * CFG.speed;
    if (g.id === 'doze') sp = mv ? 2.6 : 0;
    if (g.id === 'bossy') { const t = B.tint; if (g.x > t.x0 && g.x < t.x1 && g.y > t.y0 && g.y < t.y1) sp *= 2.2; }
    if (g.id === 'thinky') { let bx2 = 0, by2 = 0, bv = -1; B.heat.forEach((row, y) => row.forEach((v, x) => { if (v > bv) { bv = v; bx2 = x + .5; by2 = y + .5; } })); const a = Math.atan2(by2 - g.y, bx2 - g.x); g.vx = Math.cos(a); g.vy = Math.sin(a); }
    else if (g.id === 'gawky' || g.id === 'bossy') { if (g.x < 0.3 || g.x > BW - 0.3) g.vx *= -1; if (g.y < 0.3 || g.y > BH - 0.3) g.vy *= -1; }
    else { const a = Math.atan2(m.y - g.y, m.x - g.x); g.vx = Math.cos(a); g.vy = Math.sin(a); }
    if (g.id === 'gawky') { g.vy = Math.sin(B.t * 1.6) * 0.8; }
    g.x += g.vx * sp * dt; g.y += g.vy * sp * dt;
    g.harm = g.id === 'gawky' ? (g.mode === 'A' ? !!mv : !mv) : true;
    if (g.harm && B.phase === 'dodge' && Math.hypot(g.x - m.x, g.y - m.y) < 0.62) hurt(g.id);
  }
  // end of stage
  if (B.hp <= 0 && B.phase === 'attack' && B.barDone && B.pt <= 0.2) {
    B.flash = 0.5; k.beep(200, 1.0, 'sawtooth', 0.1, 600); B.talkCool = 0; say('p12', 4, true); B.trans = 3.5; B.phase = 'trans';
  }
  if (B.phase === 'trans') { B.trans -= dt; if (B.trans <= 0) enter(2); }
}
function nextRound() { B.round++; B.phase = 'dodge'; B.timersFresh = false; startDodge(); }

// ---------- stage 2 ----------
const mx2 = (x) => MX0 + x * TS2, my2 = (y) => MY0 + y * TS2;
const solid2 = (c, r) => { const ch = (B.map[r] || [])[c]; return ch === '#' || ch === 'x'; };
function moveWithWalls(o, dx, dy, rad) {
  const tryAxis = (nx, ny) => {
    for (const [ox, oy] of [[-rad, -rad], [rad, -rad], [-rad, rad], [rad, rad]]) if (solid2(Math.floor(nx + ox), Math.floor(ny + oy))) return false;
    return true;
  };
  if (tryAxis(o.x + dx, o.y)) o.x += dx; if (tryAxis(o.x, o.y + dy)) o.y += dy;
}
function bossBullet(x, y, a, sp, extra) { B.P.push(Object.assign({ x, y, vx: Math.cos(a) * sp * CFG.speed, vy: Math.sin(a) * sp * CFG.speed, r: 0.2, kind: 'boss', own: 'boss' }, extra || {})); }
function hitCover(c, r, p) {
  if (!B.map[r] || B.map[r][c] !== 'x') return;
  const key = c + ',' + r; B.cover[key] = (B.cover[key] || 0) + 1;
  if (B.cover[key] >= 4) { B.map[r][c] = '.'; delete B.cover[key]; K().beep(140, 0.25, 'sawtooth', 0.07, -60); }
}
function updateStage2(dt) {
  const k = K(), m = B.mac, s = B.sp, frac = B.hits / CFG.hiddenHP;
  // visible bar lies
  B.shownT -= dt; if (B.shownT <= 0) { B.shownT = 0.35; B.shown = clamp(B.shown + rnd(-45, 45), 8, 100); }
  const [dx, dy] = dirKeys(), n = Math.hypot(dx, dy) || 1;
  if (dx || dy) { moveWithWalls(m, dx / n * 6 * dt, dy / n * 6 * dt, 0.28); m.face = [dx / n, dy / n]; m.anim += dt * 9; }
  // firing
  B.shootT -= dt; B.idle30 += dt;
  if ((held.enter || held.j) && B.shootT <= 0 && B.dead <= 0) { B.shootT = 0.16; B.P.push({ x: m.x, y: m.y, vx: m.face[0] * 15, vy: m.face[1] * 15, r: 0.17, kind: 'mac', own: 'mac' }); k.beep(880, 0.05, 'square', 0.03, -300); B.idle30 = 0; }
  if (B.idle30 > 30) { B.idle30 = 0; B.talkCool = 0; say('idle2', 3.5); }
  // boss sway
  B.boss.x = 15 + Math.sin(B.t * 0.8) * 4;
  // boss attacks
  if (B.dead <= 0) {
    s.t -= dt; if (s.t <= 0) { s.t = 0.2 / Math.max(0.5, CFG.speed); s.a += 0.42; for (let i = 0; i < 3; i++) bossBullet(B.boss.x, B.boss.y + 0.6, s.a + i * 2.094, 4.4); }
    s.vol -= dt; if (s.vol <= 0) { s.vol = 3.8; s.volF = 0.5; }
    if (s.volF > 0) { s.volF -= dt; if (s.volF <= 0) { const a = Math.atan2(m.y - B.boss.y, m.x - B.boss.x); for (let i = -1; i <= 1; i++) bossBullet(B.boss.x, B.boss.y + 0.6, a + i * 0.26, 7); } }
    if (frac >= 0.34) {
      s.bnc -= dt; if (s.bnc <= 0) { s.bnc = 4.2; for (const sg of [-1, 1]) bossBullet(B.boss.x, B.boss.y + 0.6, Math.PI / 2 + sg * 0.7, 5.5, { bounce: 1, r: 0.24 }); }
      s.las -= dt; if (s.las <= 0) { s.las = 7.5; const horiz = Math.random() < 0.5, idx = horiz ? Math.floor(rnd(3, 13)) : Math.floor(rnd(2, 29)); B.marks.push({ kind: horiz ? 'row2' : 'col2', idx, t: 1.0 }); B.later.push({ t: 1.0, f: () => { B.beams.push({ horiz, idx, t: 0.5, hit: false }); k.beep(900, 0.45, 'sawtooth', 0.07, -600); } }); k.beep(1500, 0.1, 'square', 0.05); }
    }
    if (frac >= 0.67) {
      s.gh -= dt; if (s.gh <= 0) { s.gh = 15; const id = ['thinky', 'gawky', 'bossy', 'doze'][B.ghostI = ((B.ghostI || 0) + 1) % 4]; B.ghosts.push({ id, x: 15, y: 3, t: 10, mode: B.deaths % 2 ? 'B' : 'A' }); B.talkCool = 0; say(id === 'thinky' ? 'thinky' : 'hit', 3); }
      s.brk -= dt; if (s.brk <= 0 && !s.crack) { s.brk = 7; const cand = []; for (let r = 1; r < MH - 1; r++) for (let c = 1; c < MW - 1; c++) if (B.map[r][c] !== '.' && Math.hypot(c - m.x, r - m.y) < 9) cand.push([c, r]); if (cand.length) s.crack = { at: pick(cand), t: 1.3 }; }
    }
  }
  if (s.crack) { s.crack.t -= dt; if (s.crack.t <= 0) { const [c, r] = s.crack.at; B.map[r][c] = '.'; s.crack = null; k.beep(120, 0.35, 'sawtooth', 0.09, -80); B.shake = 0.2; } }
  for (const l of B.later) l.t -= dt; B.later = B.later.filter(l => { if (l.t <= 0) { l.f(); return false; } return true; });
  for (const mk of B.marks) mk.t -= dt; B.marks = B.marks.filter(x => x.t > 0);
  for (const b of B.beams) {
    b.t -= dt;
    if (!b.hit && (b.horiz ? Math.abs(m.y - (b.idx + 0.5)) < 0.55 : Math.abs(m.x - (b.idx + 0.5)) < 0.55)) { b.hit = true; hurt('laser'); }
  }
  B.beams = B.beams.filter(b => b.t > 0);
  // bullets
  for (let i = B.P.length - 1; i >= 0; i--) {
    const p = B.P[i]; p.x += p.vx * dt; p.y += p.vy * dt;
    const c = Math.floor(p.x), r = Math.floor(p.y);
    if (c < 0 || r < 0 || c >= MW || r >= MH) { B.P.splice(i, 1); continue; }
    if (solid2(c, r)) {
      hitCover(c, r, p);
      if (p.bounce) { p.bounce--; const px0 = p.x - p.vx * dt, py0 = p.y - p.vy * dt; if (Math.floor(px0) !== c) p.vx *= -1; if (Math.floor(py0) !== r) p.vy *= -1; p.x = px0; p.y = py0; p.kind = 'boss'; }
      else { B.P.splice(i, 1); continue; }
    }
    if (p.own === 'mac') {
      if (Math.abs(p.x - B.boss.x) < 1.5 && Math.abs(p.y - B.boss.y) < 1.3) { B.P.splice(i, 1); B.hits++; B.shake = 0.08; k.beep(200, 0.06, 'square', 0.05, 100); if (B.hits >= CFG.hiddenHP) { B.flash = 0.6; B.talkCool = 0; say('p23', 4, true); B.P = []; B.beams = []; B.trans2 = 3; break; } }
    } else if (B.invuln <= 0 && Math.hypot(p.x - m.x, p.y - m.y) < p.r + 0.26) { B.P.splice(i, 1); hurt('bullet'); }
  }
  if (B.trans2 > 0) { B.trans2 -= dt; if (B.trans2 <= 0) { B.trans2 = 0; enter(3); } }
  // ghost interludes
  for (let i = B.ghosts.length - 1; i >= 0; i--) {
    const g = B.ghosts[i]; g.t -= dt; if (g.t <= 0) { B.ghosts.splice(i, 1); continue; }
    let sp = g.id === 'doze' ? ((dx || dy) ? 3.4 : 0) : g.id === 'bossy' ? 3.8 : 3.2;
    const a = Math.atan2(m.y - g.y, m.x - g.x);
    moveWithWalls(g, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, 0.28);
    const harm = g.id === 'gawky' ? (g.mode === 'A' ? !!(dx || dy) : !(dx || dy)) : true;
    if (harm && B.invuln <= 0 && Math.hypot(g.x - m.x, g.y - m.y) < 0.6) hurt(g.id);
  }
}

// ---------- stage 3 and ending ----------
function updateStage3(dt) {
  const s = B.s3; s.t += dt;
  if (s.t > 22 && !B.ended) { B.ended = true; B.stage = 4; B.t = 0; B.tip = pick(LINES.tips); K().emit('win', {}); K().store.set('won', true); }
}
function updateEnd(dt) { if (B.t > 14 || (B.t > 2 && (held.enter))) finish(); }
function finish() {
  const k = K(), G = k.G; B = null;
  G.idx = 0; G.lives = 3; G.ninths = 0; G.pendingSendback = false; k.store.set('inrun', false); G.mode = 'title';
}

// ---------- main update ----------
function update(dt) {
  if (!B) return;
  B.t += dt;
  if (B.invuln > 0) B.invuln -= dt; if (B.talkCool > 0) B.talkCool -= dt; if (B.sayT > 0) { B.sayT -= dt; if (B.sayT <= 0) B.say = null; }
  if (B.flash > 0) B.flash -= dt; if (B.shake > 0) B.shake -= dt;
  if (B.dead > 0) { B.dead -= dt; if (B.dead <= 0) { const k = K(); B = null; k.sendBack(true); } return; }
  if (B.stage === 1) updateStage1(dt); else if (B.stage === 2) updateStage2(dt); else if (B.stage === 3) updateStage3(dt); else updateEnd(dt);
}

// ---------- drawing ----------
function wrap(text, max) {
  const out = []; let cur = '';
  for (const w of String(text).split(' ')) { if ((cur + ' ' + w).trim().length > max) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) out.push(cur); return out;
}
function drawBoss(cx, cy, r, talking) {
  const k = K(), ctx = k.ctx;
  ctx.save(); k.neon('#ffd400', 18);
  const mouth = talking ? (Math.sin(B.t * 14) * 0.5 + 0.5) * 0.35 + 0.08 : 0.12;
  ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, Math.PI / 2 + mouth, Math.PI / 2 - mouth + Math.PI * 2); ctx.closePath(); ctx.fill(); k.noGlow();
  ctx.fillStyle = '#05050a'; ctx.fillRect(cx - r * 0.78, cy - r * 0.42, r * 1.56, r * 0.34); ctx.fillRect(cx - r * 0.05, cy - r * 0.5, r * 0.1, r * 0.16);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(cx - r * 0.66, cy - r * 0.38, r * 0.18, r * 0.07); ctx.fillRect(cx + r * 0.16, cy - r * 0.38, r * 0.18, r * 0.07);
  ctx.restore();
}
function drawHUD(honest) {
  const k = K(), ctx = k.ctx, G = k.G;
  ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, k.CW, k.CH);
  ctx.font = 'bold 20px ' + k.FONT; ctx.textAlign = 'left'; ctx.fillStyle = '#ff4d6d'; ctx.fillText('\u2665'.repeat(Math.min(G.lives, 12)) + (G.lives > 12 ? ' +' + (G.lives - 12) : ''), 14, 24);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd400'; ctx.font = 'bold 14px ' + k.FONT; ctx.fillText('MAC-PAN MAX', k.CW - 14, 18);
  const v = B.stage === 1 ? B.hp : B.stage === 2 ? B.shown : 0;
  if (B.stage <= 2) { ctx.fillStyle = '#222'; ctx.fillRect(k.CW - 214, 30, 200, 12); ctx.fillStyle = '#ff3b3b'; ctx.fillRect(k.CW - 214, 30, 2 * v, 12); ctx.strokeStyle = '#555'; ctx.strokeRect(k.CW - 214, 30, 200, 12); }
}
function drawSpeech() {
  const k = K(), ctx = k.ctx; if (!B.say) return;
  const ls = wrap(B.say, 62); ctx.font = 'bold 16px ' + k.FONT; ctx.textAlign = 'center';
  const y0 = k.CH - 26 - (ls.length - 1) * 11;
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(10, y0 - 18, k.CW - 20, ls.length * 22 + 8);
  ctx.fillStyle = '#ffe9b0'; ls.forEach((l, i) => ctx.fillText(l, k.CW / 2, y0 + i * 22));
}
function drawMacAt(x, y, r) {
  const k = K(), m = B.mac, ang = Math.atan2(m.face[1], m.face[0]), mouth = (Math.sin(m.anim * 2.4) * 0.5 + 0.5) * 0.45 + 0.04;
  if (B.invuln > 0 && Math.floor(B.t * 14) % 2 === 0) return;
  k.macBody(x, y, r, ang, mouth);
}
function drawStage1() {
  const k = K(), ctx = k.ctx;
  drawHUD(true);
  ctx.save(); if (B.shake > 0) ctx.translate(rnd(-3, 3), rnd(-3, 3));
  drawBoss(k.CW / 2, 96, 46, B.sayT > 0);
  // box
  ctx.fillStyle = '#080814'; ctx.fillRect(BX0, BY0, BW * TS1, BH * TS1);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.strokeRect(BX0 - 2, BY0 - 2, BW * TS1 + 4, BH * TS1 + 4);
  if (B.tint && B.phase === 'dodge' && B.ghosts.length) { ctx.fillStyle = 'rgba(255,154,31,.12)'; ctx.fillRect(bx(B.tint.x0), by(B.tint.y0), (B.tint.x1 - B.tint.x0) * TS1, (B.tint.y1 - B.tint.y0) * TS1); }
  ctx.save(); ctx.beginPath(); ctx.rect(BX0, BY0, BW * TS1, BH * TS1); ctx.clip();
  for (const mk of B.marks) {
    if (mk.kind === 'tick') { ctx.fillStyle = '#fff'; ctx.fillRect(bx(mk.x) - 1, by(0) + 3, 3, 12); }
    if (mk.kind === 'row') { const on = Math.floor(mk.t * 10) % 2 === 0; ctx.fillStyle = on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.08)'; ctx.fillRect(BX0, by(mk.row), BW * TS1, TS1); }
  }
  for (const b of B.beams) { ctx.fillStyle = '#fff'; k.neon('#fff', 14); ctx.fillRect(BX0, by(b.row) + 6, BW * TS1, TS1 - 12); k.noGlow(); }
  for (const t of B.turrets) { const x = bx(t.x), y = by(t.y); ctx.fillStyle = t.charge > 0 ? '#ffb000' : '#aab'; ctx.fillRect(x - 8, y - 8, 16, 16); }
  for (const p of B.P) {
    ctx.fillStyle = '#fff'; k.neon('#fff', 8);
    if (p.kind === 'coin') { ctx.beginPath(); ctx.ellipse(bx(p.x), by(p.y), TS1 * 0.3 * Math.abs(Math.cos(p.spin || 0)) + 2, TS1 * 0.3, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(bx(p.x), by(p.y), p.r * TS1, 0, 7); ctx.fill(); }
    k.noGlow();
  }
  for (const m of B.marks) if (m.kind === 'coin') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(bx(m.x), by(m.y) + 16, 10 * Math.abs(Math.cos(B.t * 14)) + 1, 10, 0, 0, 7); ctx.fill(); }
  for (const g of B.ghosts) {
    const x = bx(g.x), y = by(g.y), col = { thinky: '#4da3ff', gawky: g.mode === 'A' ? '#ff3b3b' : '#3bffff', bossy: '#ff9a1f', doze: '#a7adb5' }[g.id];
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 2, 11, Math.PI, 0); ctx.lineTo(x + 11, y + 10); ctx.lineTo(x - 11, y + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 6, y - 6, 5, 6); ctx.fillRect(x + 1, y - 6, 5, 6); ctx.fillStyle = '#123'; ctx.fillRect(x - 4, y - 4, 2, 3); ctx.fillRect(x + 3, y - 4, 2, 3);
  }
  if (B.phase === 'dodge' || B.phase === 'intro') drawMacAt(bx(B.mac.x), by(B.mac.y), TS1 * 0.3);
  if (B.phase === 'attack') {
    ctx.fillStyle = '#10101e'; ctx.fillRect(BX0, by(4), BW * TS1, TS1);
    ctx.fillStyle = 'rgba(80,255,120,.25)'; ctx.fillRect(BX0 + BW * TS1 * 0.3, by(4), BW * TS1 * 0.4, TS1); ctx.fillStyle = 'rgba(80,255,120,.5)'; ctx.fillRect(BX0 + BW * TS1 * 0.44, by(4), BW * TS1 * 0.12, TS1);
    ctx.fillStyle = '#fff'; ctx.fillRect(BX0 + B.bar * BW * TS1 - 3, by(4) - 6, 6, TS1 + 12);
    if (B.barDone && B.result) { ctx.font = 'bold 28px ' + k.FONT; ctx.textAlign = 'center'; ctx.fillStyle = B.result.dmg ? '#7dff6a' : '#ff4d6d'; ctx.fillText(B.result.dmg ? '-' + B.result.dmg + '%' : 'MISS', k.CW / 2, by(2.2)); }
  }
  ctx.restore();
  ctx.restore();
  if (B.phase === 'trans') { ctx.fillStyle = 'rgba(255,255,255,' + clamp(B.flash, 0, 1) + ')'; ctx.fillRect(0, 0, k.CW, k.CH); }
  drawSpeech(); k.drawSay();
}
function drawStage2() {
  const k = K(), ctx = k.ctx; drawHUD(false);
  ctx.save(); if (B.shake > 0) ctx.translate(rnd(-3, 3), rnd(-3, 3));
  for (let r = 0; r < MH; r++) for (let c = 0; c < MW; c++) {
    const ch = B.map[r][c], x = mx2(c), y = my2(r);
    if (ch === '#') { ctx.fillStyle = '#3a3f6b'; ctx.fillRect(x, y, TS2, TS2); ctx.strokeStyle = '#5b63a8'; ctx.strokeRect(x + .5, y + .5, TS2 - 1, TS2 - 1); }
    else if (ch === 'x') { const h = B.cover[c + ',' + r] || 0; ctx.fillStyle = '#6a5a3a'; ctx.fillRect(x, y, TS2, TS2); ctx.strokeStyle = '#a58b52'; ctx.strokeRect(x + .5, y + .5, TS2 - 1, TS2 - 1); if (h) { ctx.strokeStyle = '#2a2010'; ctx.beginPath(); for (let i = 0; i < h; i++) { ctx.moveTo(x + 3 + i * 5, y + 2); ctx.lineTo(x + 8 + i * 4, y + TS2 - 3); } ctx.stroke(); } }
  }
  drawBoss(mx2(B.boss.x), my2(B.boss.y) + 4, 30, B.sayT > 0);
  if (B.sp.volF > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx2(B.boss.x), my2(B.boss.y) + 4, 36 + (0.5 - B.sp.volF) * 20, 0, 7); ctx.stroke(); }
  const cr = B.sp.crack; if (cr) { const [c, r] = cr.at; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx2(c) + 3, my2(r) + 3); ctx.lineTo(mx2(c) + 11, my2(r) + 12); ctx.lineTo(mx2(c) + 6, my2(r) + 19); ctx.lineTo(mx2(c) + 18, my2(r) + 9); ctx.stroke(); }
  for (const mk of B.marks) { const on = Math.floor(mk.t * 10) % 2 === 0; ctx.fillStyle = on ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.08)'; if (mk.kind === 'row2') ctx.fillRect(mx2(1), my2(mk.idx), (MW - 2) * TS2, TS2); else ctx.fillRect(mx2(mk.idx), my2(1), TS2, (MH - 2) * TS2); }
  for (const b of B.beams) { ctx.fillStyle = '#fff'; k.neon('#fff', 12); if (b.horiz) ctx.fillRect(mx2(1), my2(b.idx) + 4, (MW - 2) * TS2, TS2 - 8); else ctx.fillRect(mx2(b.idx) + 4, my2(1), TS2 - 8, (MH - 2) * TS2); k.noGlow(); }
  for (const p of B.P) { ctx.fillStyle = p.own === 'mac' ? '#ffd400' : '#fff'; k.neon(p.own === 'mac' ? '#ffd400' : '#fff', 8); ctx.beginPath(); ctx.arc(mx2(p.x), my2(p.y), p.r * TS2, 0, 7); ctx.fill(); k.noGlow(); }
  for (const g of B.ghosts) { const x = mx2(g.x), y = my2(g.y), col = { thinky: '#4da3ff', gawky: g.mode === 'A' ? '#ff3b3b' : '#3bffff', bossy: '#ff9a1f', doze: '#a7adb5' }[g.id]; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - 1, 9, Math.PI, 0); ctx.lineTo(x + 9, y + 8); ctx.lineTo(x - 9, y + 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 5, y - 4, 4, 5); ctx.fillRect(x + 1, y - 4, 4, 5); }
  drawMacAt(mx2(B.mac.x), my2(B.mac.y), TS2 * 0.4);
  ctx.restore();
  if (B.trans2 > 0) { ctx.fillStyle = 'rgba(255,255,255,' + clamp(B.flash, 0, 1) + ')'; ctx.fillRect(0, 0, k.CW, k.CH); }
  drawSpeech(); k.drawSay();
}
function drawStage3() {
  const k = K(), ctx = k.ctx, s = B.s3; ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, k.CW, k.CH);
  drawBoss(k.CW / 2, 150, 70, s.t < 14);
  ctx.textAlign = 'center';
  if (s.t < 14) {
    const idx = s.t < 7 ? 0 : 1, txt = s.say[idx], shown = Math.floor((s.t - idx * 7) * 22);
    ctx.font = 'bold 20px ' + k.FONT; ctx.fillStyle = '#ffe9b0'; wrap(txt.slice(0, Math.max(0, shown)), 46).forEach((l, i) => ctx.fillText(l, k.CW / 2, 300 + i * 28));
    if (Math.floor(s.t * 20) % 3 === 0) k.beep(200 + Math.random() * 60, 0.03, 'square', 0.02);
  } else {
    const left = Math.max(0, 22 - s.t), q = left > 2 ? Math.min(2, Math.floor((22 - 2 - left) / 8 * 0) + 0) : 3;
    const qc = left > 2 ? (s.t > 19 ? 2 : s.t > 16 ? 1 : 0) : 3;
    ctx.save(); ctx.translate(k.CW / 2, 330); ctx.scale(-1, 1); ctx.font = 'bold 24px ' + k.FONT; ctx.fillStyle = '#ff4d6d'; ctx.fillText('please enter 4 quarters to continue', 0, 0); ctx.restore();
    ctx.font = 'bold 40px ' + k.FONT; ctx.fillStyle = '#ffd400'; ctx.fillText(qc + ' / 4', k.CW / 2, 410);
    ctx.font = 'bold 22px ' + k.FONT; ctx.fillStyle = '#aaa'; ctx.fillText(String(Math.ceil(left)).padStart(2, '0'), k.CW / 2, 470);
  }
  k.drawSay();
}
function drawEnd() {
  const k = K(), ctx = k.ctx; ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, k.CW, k.CH); ctx.textAlign = 'center';
  k.neon('#ffd400', 24); ctx.fillStyle = '#ffd400'; ctx.font = 'bold 84px ' + k.FONT; ctx.fillText('YOU WIN', k.CW / 2, 220); k.noGlow();
  ctx.fillStyle = '#ccc'; ctx.font = 'bold 28px ' + k.FONT; ctx.fillText('(technically)', k.CW / 2, 280);
  if (CFG.fakeBest) { ctx.fillStyle = '#7dff6a'; ctx.font = '18px ' + k.FONT; ctx.fillText('Best time: ' + CFG.fakeBest, k.CW / 2, 350); }
  ctx.fillStyle = '#8b92b8'; ctx.font = '16px ' + k.FONT; wrap(B.tip || '', 60).forEach((l, i) => ctx.fillText(l, k.CW / 2, 420 + i * 22));
}
function render() {
  if (!B) return;
  if (B.stage === 1) drawStage1(); else if (B.stage === 2) drawStage2(); else if (B.stage === 3) drawStage3(); else drawEnd();
  if (B.dead > 0) { const k = K(); k.ctx.fillStyle = 'rgba(0,0,0,' + (1 - B.dead / 1.8) * 0.8 + ')'; k.ctx.fillRect(0, 0, k.CW, k.CH); }
}

window.MPBoss = {
  start, update, render, key, active: () => !!B, setConfig(c) { if (!c) return; for (const kk of Object.keys(c)) if (kk in CFG) { if (kk === 'patterns') Object.assign(CFG.patterns, c.patterns); else CFG[kk] = c[kk]; } },
  jump(n) { if (!B) start(n); else { B.dead = 0; enter(clamp(n, 1, 3)); } },
  debug: () => B, CFG,
};
})();
