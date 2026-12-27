// 각자 기기로 잇기. "시현의 장난감 공장"과 같은 방식: 방 번호 4자리, 방장이 시작, 같은 Firebase 주소와 rooms 자리를 쓴다.
// 장난감 공장의 방과 섞이지 않게 내 상태에 ap: 'bung'을 붙이고, 누가 쓰는 번호로는 방을 만들지 않는다. rooms 밖은 건드리지 않는다.
// 내 상태만 계속 알리고 남의 상태를 읽는다. 누구나 쓸 수 있는 곳이라 받은 값은 모두 다듬어서 쓴다.
const Net = (() => {
  const N = { room: null, tried: false, busy: false, on: false, host: false, code: '', st: 'lobby', gid: '', seed: 0, pub: null };
  const me = Array.from({ length: 8 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  const KEYS = ['ap', 'g', 'id', 'nm', 'lk', 'tr', 'host', 'st', 'gid', 'seed', 'money', 'rep', 'fin', 'atk'];
  const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
  const text = (v, n, d) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);

  function clean(q) {
    return { id: text(q.id, 12, ''), code: text(q.g, 4, ''), name: text(q.nm, 8, '친구'), look: Art.look(q.lk), truck: Art.truck(q.tr),
      host: q.host === 1, st: q.st === 'play' ? 'play' : 'lobby', gid: text(q.gid, 12, ''), seed: num(q.seed, 0, 2 ** 31) | 0,
      money: Math.round(num(q.money, 0, 9999999)), rep: num(q.rep, 1, 5), fin: q.fin === 1,
      atk: Array.isArray(q.atk) ? { n: num(q.atk[0], 0, 999) | 0, kind: ['smoke', 'cat', 'wind'].includes(q.atk[1]) ? q.atk[1] : 'smoke', to: text(q.atk[2], 12, '') } : null };
  }
  const others = ps => ps.filter(p => !p.sameTab && p.presence && p.presence.ap === 'bung').map(p => clean(p.presence)).filter(p => p.id && p.id !== me);
  const mates = () => N.room ? others(N.room.peers()).filter(p => p.code === N.code).slice(0, 3) : [];
  function send(state) {
    if (!N.room) return;
    const o = {}; for (const k of KEYS) o[k] = null;
    if (N.on) Object.assign(o, { ap: 'bung', g: N.code, id: me, host: N.host ? 1 : null, st: N.st, gid: N.gid || null, seed: N.seed || null }, state);
    Promise.resolve(N.room.presence(o)).catch(() => {});
  }
  const OFF = '연결이 안 돼요. 인터넷을 확인해요.';
  // 둘 다 문제가 있으면 알릴 말을, 잘 되면 ''를 준다
  async function make() {
    if (N.busy) return ''; N.busy = true;
    try {
      for (let i = 0; i < 8; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if ((await N.room.peek(c)).length) continue; Object.assign(N, { on: true, host: true, code: c, st: 'lobby', gid: '', seed: 0 }); return ''; }
      return '빈 방을 못 찾았어요. 다시 눌러요.';
    } catch (e) { return OFF; } finally { N.busy = false; }
  }
  async function join(code) {
    if (!/^\d{4}$/.test(code)) return '방 번호 4자리를 넣어요.';
    if (N.busy) return ''; N.busy = true;
    try {
      const ps = others(await N.room.peek(code)).filter(p => p.code === code);
      if (!ps.some(p => p.host)) return '그 번호의 방이 없어요. 번호를 다시 봐요.';
      if (ps.length >= 4) return '방이 꽉 찼어요. 4명까지예요.';
      Object.assign(N, { on: true, host: false, code, st: 'lobby', gid: '', seed: 0 }); return '';
    } catch (e) { return OFF; } finally { N.busy = false; }
  }
  function start() { N.gid = Math.random().toString(36).slice(2, 10); N.seed = 1 + Math.floor(Math.random() * 2e9); N.st = 'play'; }
  function leave() { N.on = N.host = false; N.code = N.gid = ''; N.st = 'lobby'; send(); }

  /* ---------- Firebase Realtime Database: rooms/<번호>/peers/<id>, 바뀐 것만 보낸다 ---------- */
  const DB = 'https://sh-game01-default-rtdb.asia-southeast1.firebasedatabase.app', FBV = '13.5.1';
  const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  async function fire() {
    const [a, F] = await Promise.all(['app', 'database'].map(k => import(`https://www.gstatic.com/firebasejs/${FBV}/firebase-${k}.js`)));
    const db = F.getDatabase(a.initializeApp({ databaseURL: DB })), at = p => F.ref(db, p), quiet = p => p.catch(() => {}), path = c => `rooms/${c}/peers`;
    let mine = {}, code = '', sent = {}, peers = {}, off = null, od = null, last = 0, skew = 0;
    F.onValue(at('.info/serverTimeOffset'), s => { skew = +s.val() || 0; });
    // 휴대폰 화면을 껐다 켜거나 인터넷이 끊겼다 붙으면 내 자리를 통째로 다시 올린다
    F.onValue(at('.info/connected'), s => { if (s.val() && code) { sent = {}; last = 0; od = F.onDisconnect(at(`${path(code)}/${me}`)); quiet(od.remove()); quiet(push()); } });
    const now = () => Date.now() + skew, live = v => v && now() - (+v.t || 0) < 20000;
    const list = (v, skip) => Object.keys(v || {}).filter(k => k !== skip && live(v[k])).map(k => ({ sameTab: false, presence: v[k] }));
    const quit = () => { if (!code) return; off(); quiet(F.remove(at(`${path(code)}/${me}`))); if (od) quiet(od.cancel()); off = od = null; code = ''; peers = {}; sent = {}; };
    function push() {
      const u = {}; for (const k in mine) { const j = JSON.stringify(mine[k]); if (sent[k] !== j) { u[k] = mine[k]; sent[k] = j; } }
      for (const k in sent) if (!(k in mine)) { u[k] = null; delete sent[k]; }
      if (Date.now() - last > 4000) { u.t = F.serverTimestamp(); last = Date.now(); }
      return Object.keys(u).length ? F.update(at(`${path(code)}/${me}`), u) : Promise.resolve();
    }
    setInterval(() => { if (code && Date.now() - last > 4000) quiet(push()); }, 1000);
    await wait(F.get(at(path('0000'))), 8000); // 이어지는지 먼저 확인
    return {
      presence(p) {
        for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k];
        const c = /^\d{4}$/.test(mine.g || '') ? mine.g : '';
        if (c !== code) { quit(); if (!c) return Promise.resolve(); code = c; last = 0; od = F.onDisconnect(at(`${path(c)}/${me}`)); quiet(od.remove()); off = F.onValue(at(path(c)), s => { peers = s.val() || {}; }); }
        return code ? push() : Promise.resolve();
      },
      peers: () => list(peers, me),
      peek: async c => list((await wait(F.get(at(path(c))), 6000)).val(), me),
    };
  }
  // 클로드 아티팩트로 열었을 때: 모두가 한 방에 있고 번호로 나눈다
  const claudeRoom = r => ({ presence: p => r.presence(p), peers: () => r.peers(), peek: async c => r.peers().filter(p => !p.sameTab && p.presence && p.presence.g === c) });
  // 시험용 (?mock): 같은 브라우저의 두 탭을 잇는다.
  function mock() {
    const bc = new BroadcastChannel('bung-mock'), id = Math.random().toString(36).slice(2), ps = new Map(); let mine = {};
    const out = () => bc.postMessage({ id, p: mine });
    bc.onmessage = e => ps.set(e.data.id, { p: e.data.p, t: Date.now() }); setInterval(out, 500);
    return claudeRoom({ presence(p) { mine = { ...mine }; for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; out(); return Promise.resolve(); },
      peers: () => [...ps.values()].filter(v => Date.now() - v.t < 3000).map(v => ({ sameTab: false, presence: v.p })) });
  }
  async function connect() {
    try {
      if (/[?&]mock/.test(location.search)) N.room = mock();
      else if (window.claude && window.claude.use) { const r = await window.claude.use('room'); N.room = r && claudeRoom(r); }
      else N.room = await fire();
    } catch (e) { /* 연결 없이도 혼자 하기는 된다 */ }
    N.tried = true;
  }
  return Object.assign(N, { me, mates, send, make, join, start, leave, connect });
})();
