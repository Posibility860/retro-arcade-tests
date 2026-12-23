// Cloud layer shared by the game and the panel.
// With Firebase configured (firebase-config.js) it uses Realtime Database. Without it, it falls back to a
// local store shared between tabs of the same site, so the game and panel can be tested with no setup.
(() => {
'use strict';
const cfg = window.MP_FIREBASE || {};
const configured = !!(cfg.apiKey && cfg.databaseURL && !/YOUR_/.test(cfg.apiKey + cfg.databaseURL));
const Cloud = { mode: configured ? 'firebase' : 'local', uid: null, user: null, ownerUid: cfg.ownerUid || '' };
const seg = (p) => String(p).split('/').filter(Boolean);
const newKey = () => Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 5);

// ---------- local backend ----------
function localBackend() {
  const KEY = 'mp_localdb';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const getAt = (db, path) => { let o = db; for (const s of seg(path)) { if (o == null || typeof o !== 'object') return null; o = o[s]; } return o === undefined ? null : o; };
  const setAt = (db, path, val) => {
    const s = seg(path); if (!s.length) return val === null ? {} : val;
    let o = db; for (let i = 0; i < s.length - 1; i++) { if (typeof o[s[i]] !== 'object' || o[s[i]] === null) o[s[i]] = {}; o = o[s[i]]; }
    if (val === null || val === undefined) delete o[s[s.length - 1]]; else o[s[s.length - 1]] = val;
    return db;
  };
  const subs = [];
  const j = (v) => JSON.stringify(v === undefined ? null : v);
  function notify() {
    const db = load();
    for (const s of subs.slice()) {
      if (s.child) {
        const obj = getAt(db, s.path) || {};
        for (const k of Object.keys(obj).sort()) if (!s.seen.has(k)) { s.seen.add(k); s.cb(k, obj[k]); }
      } else {
        const v = getAt(db, s.path), sv = j(v);
        if (sv !== s.last) { s.last = sv; s.cb(v); }
      }
    }
  }
  window.addEventListener('storage', (e) => { if (e.key === KEY) notify(); });
  return {
    async get(path) { return getAt(load(), path); },
    async set(path, val) { const db = setAt(load(), path, val); save(db); notify(); },
    async update(path, obj) { let db = load(); for (const k of Object.keys(obj)) db = setAt(db, path + '/' + k, obj[k]); save(db); notify(); },
    async push(path, val) { const k = newKey(); await this.set(path + '/' + k, val); return k; },
    async remove(path) { await this.set(path, null); },
    on(path, cb) { const s = { path, cb, last: undefined }; subs.push(s); const v = getAt(load(), path); s.last = j(v); setTimeout(() => cb(v), 0); return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }; },
    onChildAdded(path, cb, limit) {
      const s = { path, cb, child: true, seen: new Set() }; subs.push(s);
      const obj = getAt(load(), path) || {}; const keys = Object.keys(obj).sort();
      keys.forEach(k => s.seen.add(k));
      setTimeout(() => keys.slice(-(limit || 50)).forEach(k => cb(k, obj[k])), 0);
      return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); };
    },
    async signInAnonymous() { Cloud.uid = 'local-player'; return Cloud.uid; },
    async signInGoogle() { Cloud.uid = 'local-owner'; Cloud.user = { displayName: 'Local test owner', email: 'local' }; authCbs.forEach(f => f(Cloud.user)); return Cloud.uid; },
    async signOut() { Cloud.uid = null; Cloud.user = null; authCbs.forEach(f => f(null)); },
    async initAuth() { const u = (() => { try { return localStorage.getItem('mp_localowner') === '1'; } catch (e) { return false; } })(); if (u) { await this.signInGoogle(); } },
  };
}

// ---------- firebase backend ----------
function firebaseBackend() {
  const V = '10.12.2', base = 'https://www.gstatic.com/firebasejs/' + V + '/';
  let M = null;
  const init = async () => {
    if (M) return M;
    const [a, au, d] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-database.js')]);
    const app = a.initializeApp(cfg); const auth = au.getAuth(app); const db = d.getDatabase(app);
    M = { a, au, d, app, auth, db };
    au.onAuthStateChanged(auth, (u) => { Cloud.uid = u ? u.uid : null; Cloud.user = u && !u.isAnonymous ? { displayName: u.displayName, email: u.email } : null; authCbs.forEach(f => f(Cloud.user, u)); });
    return M;
  };
  const ref = (m, p) => m.d.ref(m.db, p);
  return {
    async get(p) { const m = await init(); return (await m.d.get(ref(m, p))).val(); },
    async set(p, v) { const m = await init(); return m.d.set(ref(m, p), v === undefined ? null : v); },
    async update(p, o) { const m = await init(); return m.d.update(ref(m, p), o); },
    async push(p, v) { const m = await init(); const r = m.d.push(ref(m, p)); await m.d.set(r, v); return r.key; },
    async remove(p) { const m = await init(); return m.d.remove(ref(m, p)); },
    on(p, cb) { let off = () => {}, dead = false; init().then(m => { if (!dead) off = m.d.onValue(ref(m, p), s => cb(s.val())); }); return () => { dead = true; off(); }; },
    onChildAdded(p, cb, limit) { let off = () => {}, dead = false; init().then(m => { if (!dead) off = m.d.onChildAdded(m.d.query(ref(m, p), m.d.limitToLast(limit || 50)), s => cb(s.key, s.val())); }); return () => { dead = true; off(); }; },
    async signInAnonymous() { const m = await init(); await m.auth.authStateReady(); if (!m.auth.currentUser) await m.au.signInAnonymously(m.auth); Cloud.uid = m.auth.currentUser.uid; return Cloud.uid; },
    async signInGoogle() { const m = await init(); const prov = new m.au.GoogleAuthProvider(); const r = await m.au.signInWithPopup(m.auth, prov); return r.user.uid; },
    async signOut() { const m = await init(); return m.au.signOut(m.auth); },
    async initAuth() { const m = await init(); await m.auth.authStateReady(); },
  };
}

const authCbs = [];
const B = configured ? firebaseBackend() : localBackend();
Object.assign(Cloud, {
  get: (p) => B.get(p), set: (p, v) => B.set(p, v), update: (p, o) => B.update(p, o), push: (p, v) => B.push(p, v), remove: (p) => B.remove(p),
  on: (p, cb) => B.on(p, cb), onChildAdded: (p, cb, n) => B.onChildAdded(p, cb, n),
  signInAnonymous: () => B.signInAnonymous(), signInGoogle: () => B.signInGoogle(), signOut: () => B.signOut(), initAuth: () => B.initAuth(),
  onAuth(cb) { authCbs.push(cb); },
  isOwner() { return !!Cloud.uid && (Cloud.mode === 'local' || !Cloud.ownerUid || Cloud.uid === Cloud.ownerUid) && !!Cloud.user; },
});
window.Cloud = Cloud;
})();
