// Connects the game to the cloud: saves progress, listens to the control panel.
(() => {
'use strict';
const Cloud = window.Cloud, H = () => window.MPHost, SH = () => window.MPShop;
if (!Cloud) return;
const KEYS = { seen: 'mp_seencmds' };
const seen = (() => { try { return new Set(JSON.parse(localStorage.getItem(KEYS.seen)) || []); } catch (e) { return new Set(); } })();
const remember = (id) => { seen.add(id); try { localStorage.setItem(KEYS.seen, JSON.stringify([...seen].slice(-60))); } catch (e) {} };
let ready = false, lastProg = '', lastBrain = '', lastLunge = null, lastStatus = '';
const safe = (f) => (...a) => { try { return f(...a); } catch (e) { console.warn('sync', e); } };
const quiet = (p) => p && p.catch && p.catch((e) => console.warn('sync', e && e.message));

async function start() {
  try { await Cloud.signInAnonymous(); } catch (e) { console.warn('sync: sign-in failed', e); return; }
  // pull saved state first so a cleared browser or a new computer still resumes
  try {
    const [prog, brain, lunge, cfg] = await Promise.all([Cloud.get('player/progress'), Cloud.get('brain'), Cloud.get('flags/bossyLunge'), Cloud.get('config')]);
    if (prog) H().hydrate(prog);
    if (brain && brain.j) H().brainSet(brain);
    if (lunge === true) H().lungeSet(true);
    if (cfg) H().applyConfig(cfg);
  } catch (e) { console.warn('sync: hydrate failed', e); }
  ready = true;
  H().onEvent = safe((k, d) => { if (ready) quiet(Cloud.push('live/events', Object.assign({ t: Date.now(), k }, d))); });
  Cloud.on('config', safe((c) => H().applyConfig(c)));
  Cloud.on('player/grants', safe((m) => { if (SH() && SH().applyGrants) SH().applyGrants(m); }));
  Cloud.onChildAdded('live/cmd', safe((id, c) => {
    if (!c || seen.has(id)) return; remember(id);
    if (Date.now() - (c.t || 0) > 10 * 60 * 1000) return; // stale
    H().cmd(c);
  }), 20);
  setInterval(safe(push), 4000);
  window.addEventListener('beforeunload', () => { try { quiet(Cloud.update('live/status', { online: false, t: Date.now() })); } catch (e) {} });
  quiet(Cloud.push('live/events', { t: Date.now(), k: 'open' }));
}
function push() {
  if (!ready) return;
  const st = H().status();
  const sj = JSON.stringify(st);
  quiet(Cloud.set('live/status', Object.assign({ online: true, t: Date.now() }, st)));
  const p = H().progress(), pj = JSON.stringify(p);
  if (pj !== lastProg) { lastProg = pj; quiet(Cloud.set('player/progress', p)); }
  const b = H().brainGet(), bj = JSON.stringify(b);
  if (bj !== lastBrain) { lastBrain = bj; quiet(Cloud.set('brain', b)); }
  const l = H().lungeUsed();
  if (l !== lastLunge) { lastLunge = l; quiet(Cloud.set('flags/bossyLunge', !!l)); }
}
start();
})();
