// 화면과 진행. "한밤의 장난감 공장"의 구조를 따른다:
// 캔버스 하나, G.scr로 화면 구분, frame → update → render 한 줄기, say()로 알림, SEQ 음 목록으로 소리, 방은 net.js.
{
const $ = id => document.getElementById(id), E = Engine, A = Art, INK = A.INK, W = 240, H = 320;
// buf = 240x320 도트 화면. 보이는 캔버스(cv)에는 정수 배로 키워 옮겨서 어느 폰에서도 도트가 고르다.
const cv = $('game'), out = cv.getContext('2d'), buf = document.createElement('canvas'); buf.width = W; buf.height = H; const c = buf.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
const VER = 'v0.3.0';
const WHY = { smoke: '연기', cat: '고양이', wind: '찬 바람' };

/* ---------- 저장 (이 기기) ---------- */
const S = { day: 1, money: 0, rep: 3, up: {}, look: A.LOOK0, truck: A.TRUCK0, sign: '붕어빵', name: '', own: [], snd: 2, v: 2 };
function take(v) {
  if (!v || typeof v !== 'object') return;
  for (const k of ['day', 'money', 'rep']) if (Number.isFinite(v[k]) && v[k] >= 0) S[k] = v[k];
  S.day = Math.max(1, S.day | 0); S.rep = Math.min(5, Math.max(1, S.rep));
  if (v.up) for (const u of E.UPGRADES) S.up[u.id] = Math.min(u.cost.length, Math.max(0, v.up[u.id] | 0));
  if (v.v !== 2 && S.up.mold) S.up.mold++; // 틀이 4칸에서 시작하던 때의 저장
  S.look = A.look(v.look); S.truck = A.truck(v.truck);
  if (typeof v.sign === 'string' && v.sign) S.sign = v.sign.slice(0, 6); if (typeof v.name === 'string') S.name = v.name.slice(0, 6);
  if (Array.isArray(v.own)) S.own = v.own.filter(x => typeof x === 'string'); if ([0, 1, 2].includes(v.snd)) S.snd = v.snd;
}
const save = () => { try { localStorage.setItem('bung-save', JSON.stringify(S)); } catch (e) {} };
try { take(JSON.parse(localStorage.getItem('bung-save'))); } catch (e) {}
const art = () => A.artScore(S.look, S.truck), fame = () => Math.min(5, S.rep + E.artBonus(art()));

/* ---------- 소리: 네모파 한 음씩 ---------- */
let ac = null;
function initAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
const SEQ = { pour: [[262, .05], [196, .06]], fill: [[523, .05], [659, .06]], flip: [[392, .04], [587, .06]], take: [[659, .05], [880, .08]], pick: [[523, .04]], give: [[659, .04], [784, .05]], gold: [[1319, .07]], sold: [[784, .06], [988, .06], [1319, .14]], wrong: [[208, .1], [156, .18]], angry: [[262, .1], [208, .1], [156, .2]], burnt: [[131, .2]], trash: [[165, .06]], no: [[196, .06]],
  tick: [[659, .08]], go: [[1047, .22]], hit: [[330, .08], [220, .08], [330, .08]], review: [[659, .08], [784, .08], [988, .08], [1319, .28]], win: [[523, .1], [659, .1], [784, .1], [1047, .12], [784, .1], [1047, .35]], lose: [[392, .15], [330, .15], [262, .3]], key: [[880, .03]] };
function note(f, t, d, v) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .01); }
function sfx(k) { if (!ac || !S.snd || !SEQ[k]) return; try { let t = ac.currentTime; for (const [f, d] of SEQ[k]) { note(f, t, d, .05); t += d; } } catch (e) {} }
// 벨소리 같은 짧은 곡 (새로 지은 가락). 숫자는 반음, null은 쉼.
const TUNE = [0, 4, 7, 4, 9, 7, 4, null, 2, 5, 9, 5, 7, 4, 2, null, 0, 4, 7, 12, 11, 9, 7, null, 5, 4, 2, 7, 0, null, 0, null];
let bt = 0, bi = 0;
function music() { if (!ac || S.snd < 2 || document.hidden || !['home', 'play', 'dress'].includes(G.scr) || G.pause) { bt = 0; return; } try { const n = ac.currentTime; if (bt < n) bt = n + .05; while (bt < n + .2) { const v = TUNE[bi++ % TUNE.length], d = G.scr === 'play' && B && B.left < 15 ? .13 : .18; if (v !== null) note(392 * 2 ** (v / 12), bt, d * .8, .014); bt += d; } } catch (e) {} }

/* ---------- 그리기 도구 ---------- */
const box = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
c.textBaseline = 'alphabetic';
function text(s, x, y, col = INK, al = 0, o = {}) {
  const k = o.k || 1; c.font = `${12 * k}px Galmuri11, sans-serif`; s = String(s); const w = Math.ceil(c.measureText(s).width); x = Math.round(al === 1 ? x - w / 2 : al === 2 ? x - w : x); y += 10 * k;
  if (o.line) { c.fillStyle = o.line; for (let i = -k; i <= k; i += k) for (let j = -k; j <= k; j += k) if (i || j) c.fillText(s, x + i, y + j); if (k > 1) c.fillText(s, x, y + 2 * k); }
  c.fillStyle = col; c.fillText(s, x, y); return w;
}
const wide = s => { c.font = '12px Galmuri11, sans-serif'; return c.measureText(s).width; };
function para(s, x, y, w, col, lh = 15) { for (const ln of s.split('\n')) { let cur = ''; for (const wd of ln.split(' ')) { const t = cur ? cur + ' ' + wd : wd; if (wide(t) > w && cur) { text(cur, x, y, col); y += lh; cur = wd; } else cur = t; } text(cur, x, y, col); y += lh; } return y; }
// 옛날 게임 창: 검은 테, 흰 줄, 색 테
function win(x, y, w, h, o = {}) { box(x, y, w, h, INK); box(x + 1, y + 1, w - 2, h - 2, o.edge || '#f8b830'); box(x + 3, y + 3, w - 6, h - 6, INK); box(x + 4, y + 4, w - 8, h - 8, o.fill || '#fff8e0'); }
const img = (i, x, y, fl) => { if (fl) { c.save(); c.translate(Math.round(x) + i.width, Math.round(y)); c.scale(-1, 1); c.drawImage(i, 0, 0); c.restore(); } else c.drawImage(i, Math.round(x), Math.round(y)); };
const STAR = ['...x...', '...x...', '.xxxxx.', 'xxxxxxx', '.xxxxx.', '.xx.xx.', 'x.....x'];
function stars(n, x, y) { for (let i = 0; i < 5; i++) STAR.forEach((r, j) => [...r].forEach((k, q) => { if (k === 'x') box(x + i * 9 + q, y + j, 1, 1, n - i >= (q + 1) / 7 - .05 ? '#f0a000' : '#c8bcb0'); })); }
// 누를 수 있는 곳. 그릴 때마다 새로 모은다 (zone id는 시험과 자판 이동에 쓴다).
let Z = [], focus = '';
function zone(id, x, y, w, h, fn, o = {}) { Z.push({ id, x, y, w, h, fn, off: o.off }); if (focus === id && !o.off) { c.strokeStyle = '#e04830'; c.lineWidth = 2; c.strokeRect(x, y, w, h); } }
function btn(id, x, y, w, h, s, fn, o = {}) { const f = o.off ? '#c8c0c0' : o.f || '#ffffff'; box(x, y, w, h, INK); box(x + 1, y + 1, w - 2, h - 2, f); box(x + 1, y + h - 3, w - 2, 2, A.dk(f, .8)); text(s, x + w / 2, y + (h - 12) / 2 - 1, o.off ? '#80787c' : o.c || INK, 1); zone(id, x, y, w, h, fn, o); }

/* ---------- 상태 ---------- */
const G = { scr: 'home', t: 0, msg: '', msgT: 0, pause: false, count: 0, tab: 'look', page: 0, code: '', lb: '' };
let B = null, D = null; // B = 내 가게, D = 대결 정보
let fx = [], pops = {};
let pick = null, hold = null; // pick = 눌러서 고른 붕어빵, hold = 손가락으로 끌고 있는 붕어빵
const FLY = .3, slotW = n => Math.floor(234 / n);
function say(t, s = 2) { G.msg = t; G.msgT = s; $('live').textContent = t; }
function show(s) { G.scr = s; focus = ''; keys(); }

/* ---------- 첫 화면 ---------- */
const snow = Array.from({ length: 26 }, (_, i) => [i * 37 % 240, i * 53 % 200, 12 + i % 3 * 8]);
function flakes(y0, h) { for (const [x, y, v] of snow) box(((x + Math.sin(G.t + x) * 4) | 0) & 255, y0 + ((y + (calm ? 0 : G.t * v)) % h | 0), x % 3 ? 1 : 2, x % 3 ? 1 : 2, '#ffffff'); }
function truckAt(x, y, l, t, s) { img(A.truckCv(t, l, 'joy'), x, y); text(s, x + 52, y + 14, INK, 1); }
function home() {
  box(0, 0, W, 112, '#78c0e8'); img(A.street(), 0, 76); box(0, 186, W, 134, '#d0e4f0'); flakes(0, 190);
  text('붕어빵 타이쿤', 120, 24, '#ffe040', 1, { k: 2, line: INK });
  box(0, 0, W, 16, INK); text(won(S.money), 4, 2, '#ffe890'); text('평판', 150, 2, '#ffffff'); stars(fame(), 178, 4);
  truckAt(33, 78, S.look, S.truck, S.sign);
  btn('day', 12, 192, 216, 30, `장사하기 ${S.day}일째`, () => begin('day'), { f: '#e04830', c: '#ffffff' });
  btn('duel', 12, 226, 106, 26, '대결하기', () => { G.lb = ''; show('lobby'); }, { f: '#f8b830' }); btn('how', 122, 226, 106, 26, '하는 법', () => { G.page = 0; show('how'); });
  btn('look', 12, 256, 106, 26, '캐릭터 꾸미기', () => { G.tab = 'look'; dressIn(); }); btn('truck', 122, 256, 106, 26, '트럭 꾸미기', () => { G.tab = 'truck'; dressIn(); });
  text(VER, 120, 307, '#5c7488', 1); btn('snd', 12, 286, 216, 20, ['소리 끔', '효과음만', '소리와 음악'][S.snd], () => { S.snd = (S.snd + 1) % 3; save(); }); text(`예술 ${art()}`, 96, 2, '#ffffff');
}

/* ---------- 하는 법 ---------- */
const HOW = [['굽기', ['batter'], '빈 틀을 누르면 반죽이 나와요. 아래 자판에서 팥, 슈크림, 초코, 피자 중 하나를 골라요.'], ['뒤집기', ['gold'], '노릇해지면 눌러서 뒤집고, 또 노릇해지면 눌러서 꺼내요. 늦으면 타요!'], ['주기', ['mini'], '손님에게 "주기"가 뜨면 손님을 눌러요. 붕어빵을 손님에게 끌어다 줘도 돼요. 말풍선에 있는 것을 다 줘야 돈을 받아요.'], ['돈', ['gold'], '판 돈에서 재료비, 가스비, 차량 운영비를 내고 남은 돈이 내 돈이에요. 태워서 버려도 재료비는 나가요!'], ['평판', ['guest'], '손님이 만족하면 평판이 올라요. 몰래 온 암행 평가단은 한입 먹고 별점을 줘요. 평판이 높으면 손님이 많이 와요.'], ['예술점수', ['truck'], '번 돈으로 캐릭터와 트럭을 꾸미면 예술점수가 올라요. 예술점수는 평판을 조금 올려 줘요.']];
function how() {
  box(0, 0, W, H, '#3878c8'); const [t, [p], d] = HOW[G.page]; win(8, 8, 224, 272); text(`${t}  ${G.page + 1}/${HOW.length}`, 120, 22, '#c03018', 1);
  if (p === 'mini') { img(A.mini(true), 70, 84); img(A.icon('cream'), 78, 104); img(A.guest(1009, 'joy'), 125, 60); } else if (p === 'guest') { img(A.guest(1009, 'ok'), 40, 60); img(A.guest(7, 'joy'), 96, 60); img(A.guest(2039, 'ok'), 152, 60); } else if (p === 'truck') truckAt(33, 40, { hat: 7 }, { body: 4, awn: 3, roof: 3, deco: 5, pet: 4 }, '예술'); else { c.drawImage(A.fish(p), 64, 56, 112, 74); if (p === 'batter') E.KEYS.forEach((k, i) => img(A.icon(k), 72 + i * 28, 134)); }
  para(d, 24, 168, 196, INK, 18); btn('next', 122, 286, 110, 28, G.page < HOW.length - 1 ? '다음' : '알겠어요', () => { if (++G.page >= HOW.length) show('home'); }, { f: '#f8b830' }); btn('back', 8, 286, 110, 28, '첫 화면', () => show('home'));
}

/* ---------- 꾸미기 ---------- */
let trying = null;
const parts = () => G.tab === 'look' ? A.LOOK : A.TRUCK, owned = (p, i) => !p.items || !p.items[i][1] || S.own.includes(p.k + i);
function dressIn() { trying = { ...S[G.tab] }; show('dress'); }
function turn(p, d) { const n = (p.colors || p.items).length, i = (trying[p.k] + d + n) % n; trying[p.k] = i; if (owned(p, i)) { S[G.tab] = { ...S[G.tab], [p.k]: i }; save(); } sfx('key'); }
function dress() {
  const L = G.tab === 'look'; box(0, 0, W, 112, '#78c0e8'); img(A.street(), 0, 12); box(0, 122, W, 198, '#e8dcc8'); flakes(0, 120);
  if (L) { c.drawImage(A.hero(trying, 'joy'), 0, 0, 48, 63, 72, -4, 96, 126); } else truckAt(33, 12, S.look, trying, S.sign);
  box(0, 0, W, 16, INK); text(won(S.money), 4, 2, '#ffe890'); text(`예술점수 ${A.artScore(L ? trying : S.look, L ? S.truck : trying)}`, 236, 2, '#ffffff', 2);
  let y = 126; const h = L ? 20 : 22;
  text(L ? '이름' : '간판', 6, y + 4); btn('name', 62, y, 134, h - 1, (L ? S.name : S.sign) || '눌러서 써요', () => ask(L ? '내 이름 (6글자까지)' : '간판 글씨 (6글자까지)', L ? S.name : S.sign, v => { if (L) S.name = v; else S.sign = v || '붕어빵'; save(); })); y += h;
  for (const p of parts()) {
    const i = trying[p.k], ok = owned(p, i); text(p.n, 6, y + 4);
    btn(p.k + '-', 62, y, 28, h - 1, '◀', () => turn(p, -1)); btn(p.k + '+', 168, y, 28, h - 1, '▶', () => turn(p, 1));
    box(91, y, 76, h - 1, ok ? '#ffffff' : '#ffe8a0'); if (p.colors) box(97, y + 4, 64, h - 9, p.colors[i]); else text(p.items[i][0], 129, y + 3, INK, 1);
    if (!ok) btn(p.k + '$', 198, y, 40, h - 1, '사기', () => { const co = p.items[i][1]; if (S.money < co) { say(`${won(co)} 필요해요. ${won(co - S.money)} 모자라요.`, 3); sfx('no'); return; } S.money -= co; S.own.push(p.k + i); S[G.tab] = { ...S[G.tab], [p.k]: i }; save(); sfx('sold'); say(`${p.items[i][0]} 샀어요! 예술점수 ${art()}`); }, { f: '#f8b830' });
    else if (p.items && A.artOf(p.items[i][1], i)) text('+' + A.artOf(p.items[i][1], i), 218, y + 4, '#2c7048', 1);
    y += h;
  }
  const no = parts().find(p => !owned(p, trying[p.k]));
  bar(G.msgT > 0 ? G.msg : no ? `${no.items[trying[no.k]][0]}: ${won(no.items[trying[no.k]][1])}, 예술 +${A.artOf(no.items[trying[no.k]][1])}` : '좌우로 골라요. 비싼 것일수록 예술점수가 높아요.', L ? 288 : 282, L ? 32 : 38);
}
function bar(s, y, h) { box(0, y, W, h, INK); box(1, y + 1, W - 2, h - 2, '#283060'); if (wide(s) > 228) para(s, 6, y + (h - 28) / 2, 228, '#ffffff', 14); else text(s, 120, y + (h - 12) / 2 - 1, '#ffffff', 1); }
function ask(l, v, fn) { $('askL').textContent = l; const i = $('askI'); i.maxLength = 6; i.value = v; $('ask').hidden = false; i.focus(); $('ask').firstChild.onsubmit = e => { e.preventDefault(); $('ask').hidden = true; i.blur(); fn(i.value.trim().slice(0, 6)); }; }
$('ask').onclick = e => { if (e.target === $('ask')) $('ask').hidden = true; };

/* ---------- 가게 (판) ---------- */
function begin(mode, x = {}) {
  const duel = mode !== 'day'; fx = []; pops = {}; pick = hold = null; G.msgT = 0; G.pause = false; G.count = duel ? 3.4 : 0; G.cn = 9; G.rv = null; G.endT = 0;
  B = new E.Board(duel ? E.duelOpts(x.seed) : E.dayOpts(S.day, S.up, S.rep, 1 + Math.floor(Math.random() * 2e9), art()), onEvent);
  D = duel ? { mode, gid: x.gid || '', lvl: x.lvl, seen: {}, atk: null, n: 0, got: {}, wait: 0, pt: 0, bw: 1, rank: null } : null;
  if (mode === 'bot') { D.bot = new E.Board(E.duelOpts(x.seed)); D.look = A.randomLook(x.seed); }
  G.goal = E.goalOf(S.day); G.last = performance.now(); show('play');
}
const NO = { fill: '아래 자판에서 속을 골라요', wait: '아직 안 익었어요', full: '진열대가 꽉 찼어요', batter: '먼저 빈 틀을 눌러 반죽을 부어요', none: '이 손님이 원하는 붕어빵이 아직 없어요' };
function onEvent(k, d) {
  if (k === 'no') { say(NO[d.why], 1.6); sfx('no'); return; } sfx(k);
  if (k === 'give') { const w = slotW(B.o.tray); d.gave.forEach((q, j) => fx.push({ q, x: hold && hold.moved ? hold.x : 3 + d.from[j] * w + w / 2, y: hold && hold.moved ? hold.y : 153, to: d.i * 80 + 40, t: FLY + j * .07 })); }
  if (k === 'sold') { fx.push({ x: 40 + d.i * 80, y: 74, s: '+' + won(d.pay), t: 1.1, c: '#ffe040' }); if (d.up > 0) fx.push({ x: 40 + d.i * 80, y: 88, s: '평판 UP', t: 1.1, c: '#90f0b0' }); if (B.combo > 2) say(`${B.combo}명 연속 성공!`, 1.4); }
  if (k === 'wrong') { pops[d.i] = .5; say('주문이랑 달라요!', 1.6); }
  if (k === 'angry') { fx.push({ x: 40 + d.i * 80, y: 84, s: '평판 DOWN', t: 1.1, c: '#ff9080' }); }
  if (k === 'hit') { say({ smoke: '상대가 연기를 보냈어요!', cat: '고양이가 붕어빵을 물어 가요!', wind: '찬 바람에 불이 꺼졌어요!' }[d.kind], 2.4); if (d.kind === 'cat') fx.push({ cat: 1, t: 2 }); }
  if (k === 'review') { const g = B.guests[d.i]; G.rv = { ...d, look: g ? g.look : 1, t: 4 }; $('live').textContent = `암행 평가단이었어요. 별 ${d.stars}개`; }
  if (k === 'over') { G.endT = .8; if (D && D.mode === 'net') pub(); }
}
const TIP = { pour: '빈 틀을 눌러 반죽을 부어요', fill: '손님이 원하는 속을 자판에서 골라요', flip: '노릇해요! 눌러서 뒤집어요', take: '다 익었어요! 눌러서 꺼내요', give: '손님을 누르면 붕어빵을 줘요', trash: '탄 것은 눌러서 버려요' };
function press(a, v) { if (G.scr !== 'play' || G.pause || G.count > 0 || !B || B.over) return; if (a === 'mold') B.tapMold(v); else if (a === 'fill') B.tapFill(v); else if (a === 'tray') { const q = B.tray[v]; pick = q && q !== pick ? q : null; if (q) sfx('pick'); } else if (a === 'guest') giveTo(v, pick); }
function giveTo(i, q) { const k = q ? B.tray.indexOf(q) : -1; pick = null; if (k < 0) B.give(i); else B.give(i, k); }

const TICK = ['.........x', '........xx', '.......xx.', 'x.....xx..', 'xx...xx...', '.xx.xx....', '..xxx.....', '...x......'];
function tick(x, y) { TICK.forEach((r, j) => [...r].forEach((k, q) => { if (k === 'x') box(x + q, y + j, 1, 1, '#ffffff'); })); }
function play() {
  const b = B, tip = !D && S.day === 1 && b.served < 3 && !b.over ? E.advise(b) : null;
  const mark = (x, y, w, h) => { c.lineWidth = 4; c.strokeStyle = INK; c.strokeRect(x + 2, y + 2, w - 4, h - 4); c.lineWidth = 2; c.strokeStyle = '#ffe040'; c.strokeRect(x + 2, y + 2, w - 4, h - 4); };
  // 길과 손님
  c.drawImage(A.street(), 0, 8, 240, 104, 0, 32, 240, 104); flakes(32, 100);
  // 끌고 있거나 눌러서 고른 붕어빵이 있으면 그것을 원하는 손님을, 없으면 다 줄 수 있는 손님을 표시한다
  if (pick && !b.tray.includes(pick)) pick = null; if (hold && !b.tray.includes(hold.q)) hold = null;
  const drag = hold && hold.moved ? hold : null, sel = drag ? drag.q : pick, wants = g => g && !g.out && (sel ? E.left(g).includes(sel.f) : E.ready(b, g)), over = drag && drag.y < 136 ? Math.min(2, drag.x / 80 | 0) : -1, lit = new Set();
  if (!sel) b.guests.forEach(g => { if (wants(g)) E.match(b, g).forEach(k => lit.add(k)); });
  b.guests.forEach((g, i) => {
    const x = i * 80 + 16; if (g) {
      const f = g.p / g.max, eat = g.out === 'joy' && g.outT > (g.score ? 1.8 : .45), mood = g.out ? (eat ? 'joy' : g.out) : f > .55 ? 'ok' : f > .25 ? 'wait' : 'mad';
      pops[i] = Math.max(0, (pops[i] || 0) - 1 / 60); const sh = pops[i] > 0 ? ((G.t * 30 | 0) % 2 ? 2 : -2) : 0, away = g.out && !eat && !(g.known && g.outT > .5) ? Math.round((g.known ? .5 - g.outT : .45 - Math.min(.45, g.outT)) * 120) : 0;
      c.save(); c.beginPath(); c.rect(0, 32, 240, 104); c.clip(); img(A.guest(g.look, mood), x + sh, 71 + away + (mood === 'ok' && !calm ? (G.t * 2 + i | 0) % 2 : 0)); if (eat && g.outT < (g.score ? 2.8 : 1.2) - FLY) img(A.mini(true), x + 9, 100 - ((G.t * 8 | 0) % 2)); if (g.known && g.outT > .5) { box(x + 1, 56, 46, 11, INK); stars(b.review.stars, x + 2, 58); } c.restore();
      if (!g.out) { const w = g.want.length * 15 + 5, bx = Math.round(i * 80 + 40 - w / 2); box(bx, 41, w, 24, INK); box(bx + 1, 42, w - 2, 22, '#ffffff'); box(bx + w / 2 - 2 | 0, 65, 5, 1, INK); box(bx + w / 2 - 1 | 0, 64, 3, 3, '#ffffff'); const got = g.got.map(q => q.f); g.want.forEach((k, j) => { const ix = bx + 3 + j * 15, h = got.indexOf(k); if (h >= 0) { got.splice(h, 1); box(ix, 43, 14, 14, '#38945c'); tick(ix + 2, 46); } else img(A.icon(k), ix, 43); }); box(bx + 3, 59, w - 6, 3, '#d0c8c0'); box(bx + 3, 59, Math.max(1, Math.round((w - 6) * f)), 3, f > .55 ? '#38945c' : f > .25 ? '#f0a000' : '#e02818'); }
    }
    if (wants(g)) { mark(i * 80 + 1, 39, 78, 96); const bw = 40, bx = i * 80 + 20; box(bx, 117, bw, 17, INK); box(bx + 1, 118, bw - 2, 15, over === i ? '#ffffff' : '#ffe040'); text('주기', bx + bw / 2, 119, INK, 1); }
    zone('guest' + i, i * 80, 34, 80, 101, () => press('guest', i));
  });
  const aw = A.COL[S.truck.awn]; for (let i = 0; i < 15; i++) { box(i * 16, 30, 16, 6, i % 2 ? '#ffffff' : aw); box(i * 16 + 1, 36, 14, 2, i % 2 ? '#ffffff' : aw); } box(0, 38, W, 1, 'rgba(62,42,48,.35)');
  // 위쪽 줄
  box(0, 0, W, 30, INK); const lf = Math.ceil(b.left); text(D ? '대결' : `${S.day}일째`, 4, 2, '#ffffff'); text(`${lf}초`, 78, 2, lf <= 10 ? '#ff8070' : '#ffe890', 2); if (!D) { text('평판', 92, 2, '#ffffff'); text(b.fame.toFixed(1), 120, 2, '#ffe890'); } text(won(b.money), 236, 2, '#ffe040', 2);
  if (D) rivals().slice(0, 3).forEach((r, i, a) => { const w = W / a.length; box(i * w + 2, 17, w - 4, 12, '#50405c'); text(r.name.slice(0, a.length > 2 ? 2 : 5), i * w + 5, 17, '#ffffff'); text(a.length > 2 ? Math.round(r.money / 1000) + '천' : won(r.money), i * w + w - 5, 17, '#ffe890', 2); });
  else { box(2, 16, 236, 13, '#50405c'); box(2, 16, Math.max(0, Math.min(236, Math.round(236 * b.net / G.goal))), 13, b.net >= G.goal ? '#2c7048' : '#a04818'); text(`남은 돈 ${won(b.net)}`, 6, 17, b.net < 0 ? '#ffb0a0' : '#ffffff'); text(b.net >= G.goal ? '목표 달성!' : `목표 ${won(G.goal)}`, 234, 17, '#ffffff', 2); }
  // 진열대
  const body = A.COL[S.truck.body]; box(0, 135, W, 37, INK); box(0, 136, W, 35, '#d89c58'); box(0, 136, W, 2, '#f0c080'); box(0, 169, W, 2, '#a86c34');
  // 구운 붕어빵은 체크무늬 종이에 겹쳐 쌓는다. 자리가 늘면 더 촘촘히 겹친다.
  box(2, 138, 236, 31, '#c89048'); box(3, 139, 234, 29, '#fff0b8'); for (let i = 0; i < 30; i++) box(3 + i * 8, 139, 4, 29, 'rgba(255,196,64,.35)'); for (let i = 0; i < 4; i++) box(3, 139 + i * 8, 234, 4, 'rgba(255,196,64,.35)');
  const n = b.o.tray, cw = slotW(n), mw0 = A.mini(true).width;
  b.tray.forEach((q, i) => {
    const x = 3 + i * cw, fx0 = x + Math.max(0, (cw - mw0) >> 1), up = q === pick ? 4 : 0; if (drag && q === drag.q) return;
    if (lit.has(i) || q === pick) { box(x, 138, cw - 1, 31, INK); box(x + 1, 139, cw - 3, 29, '#ffe040'); }
    img(A.mini(q.good), fx0, 138 - up); img(A.icon(q.f), x + ((cw - 14) >> 1), 155 - up);
  });
  if (!b.tray.length) text('다 구운 붕어빵이 여기 놓여요', 120, 147, '#a08050', 1);
  for (let i = 0; i < n; i++) zone('tray' + i, 3 + i * cw, 136, cw, 35, () => press('tray', i));
  // 틀
  box(0, 172, W, 116, '#4a4048'); const m = b.molds.length, mc = m > 6 ? 4 : 3, mw = Math.floor(238 / mc), fw = mc * mw - 2; box(2, 174, fw, 112, '#f07818'); box(2, 229, fw, 2, '#ffc040');
  for (let i = m; i < mc * 2; i++) { const x = 2 + i % mc * mw, y = 174 + (i / mc | 0) * 57; box(x, y, mw - 2, 55, '#3a343e'); box(x + 1, y + 1, mw - 4, 53, '#4a4048'); text('빈자리', x + mw / 2 - 1, y + 20, '#8c8290', 1); }
  b.molds.forEach((q, i) => {
    const x = 2 + i % mc * mw, y = 174 + (i / mc | 0) * 57, w = mw - 2, st = b.stage(q), gold = st === 'gold'; box(x, y, w, 55, '#3a343e'); box(x + 1, y + 1, w - 2, 53, '#565059'); box(x + 1, y + 1, w - 2, 1, '#7c7480'); if (gold) { box(x + 1, y + 1, w - 2, 53, '#ffd050'); box(x + 3, y + 3, w - 6, 49, '#6c5648'); }
    const kind = { empty: 'hole', batter: 'batter', cook: q.h > E.COOK.T * .55 ? 'raw' : 'batter' }[st] || st, fxx = x + Math.round(w / 2) - 28, fy = y + 9; img(A.fish(kind), fxx, fy, q.side === 2);
    // 속은 반죽 위에 얹혀 있다가, 노릇해지면 구석의 표시로 옮겨 붕어빵 모양이 다 보인다
    if (q.f && st !== 'burnt') { if (st === 'cook' && q.side === 1) img(A.icon(q.f), fxx + 19, fy + 12); else { const bx = q.side === 2 ? x + 3 : x + w - 19; box(bx, y + 28, 16, 16, INK); box(bx + 1, y + 29, 14, 14, '#fff6e0'); img(A.icon(q.f), bx + 1, y + 29); } }
    if (q.s === 'cook' && st !== 'burnt') { const gw = Math.min(w - 8, 70), gx = x + Math.round((w - gw) / 2), T = E.COOK.T + E.COOK.GOLD + E.COOK.DARK, a = Math.round(gw * E.COOK.T / T), z = Math.round(gw * E.COOK.GOLD / T); box(gx - 1, y + 46, gw + 2, 6, INK); box(gx, y + 47, a, 4, '#f0e4c0'); box(gx + a, y + 47, z, 4, '#ffb020'); box(gx + a + z, y + 47, gw - a - z, 4, '#8c4818'); const p = gx + Math.round(gw * Math.min(1, q.h / T)); box(p - 2, y + 44, 4, 10, INK); box(p - 1, y + 45, 2, 8, '#ffffff'); }
    const s = gold ? (q.side === 1 ? '뒤집기' : '꺼내기') : { dark: '빨리!', burnt: '탔어요', batter: '속은?' }[st]; if (s) text(s, x + w / 2, y + 2, gold ? '#ffe040' : '#ffffff', 1, { line: INK });
    if (st === 'burnt' && !calm) for (let k = 0; k < 3; k++) box(x + w / 2 - 8 + k * 8, y + 16 - ((G.t * 12 + k * 5) % 12 | 0), 3, 3, '#908490');
    if (tip && tip.a === 'mold' && tip.i === i) mark(x, y, w, 55); zone('mold' + i, x, y, mw, 57, () => press('mold', i));
  });
  if (b.smoke > 0) { for (let i = 0; i < 40; i++) { const x = (i * 53 + (calm ? 0 : G.t * 14)) % 270 - 20, y = 174 + i * 29 % 104; box(x, y, 34, 18, i % 3 ? '#b8b0bc' : '#d8d4dc'); box(x + 4, y - 4, 24, 26, i % 3 ? '#b8b0bc' : '#d8d4dc'); } c.fillStyle = '#302834'; c.fillRect(0, 288, W, 32); text('연기 때문에 안 보여요!', 120, 224, '#ffffff', 1, { line: INK }); }
  if (b.wind > 0) { c.globalAlpha = .55; box(0, 172, W, 116, '#90d0f8'); c.globalAlpha = 1; text('불이 꺼졌어요!', 120, 224, '#ffffff', 1, { line: INK }); }
  fx = fx.filter(f => (f.t -= 1 / 60) > 0); for (const f of fx) if (f.q) { const u = Math.min(1, Math.max(0, 1 - f.t / FLY)), x = f.x + (f.to - f.x) * u, y = f.y + (106 - f.y) * u - Math.sin(u * Math.PI) * 14; img(A.mini(f.q.good), x - mw0 / 2, y - 15); img(A.icon(f.q.f), x - 7, y + 2); } else if (f.cat) img(A.cat(), 250 - f.t * 140, 148); else text(f.s, f.x, f.y - (1.1 - f.t) * 18 | 0, f.c, 1, { line: INK });
  if (drag) { img(A.mini(drag.q.good), drag.x - mw0 / 2, drag.y - 30); img(A.icon(drag.q.f), drag.x - 7, drag.y - 13); }
  // 아래 알림줄
  if (G.rv && G.rv.t > 0) { G.rv.t -= 1 / 60; const r = G.rv; box(0, 288, W, 32, INK); box(1, 289, W - 2, 30, '#c03018'); box(3, 290, 34, 28, '#fff8e0'); c.drawImage(A.guest(r.look, r.stars >= 3 ? 'joy' : 'mad'), 7, 12, 34, 28, 3, 290, 34, 28); text('암행 평가단이었어요!', 42, 290, '#ffffff'); box(190, 291, 48, 11, INK); stars(r.stars, 192, 293); text(`맛${r.taste}/2 속도${r.speed}/1 주문${r.right}/1`, 42, 304, '#ffe890'); text(`평판${r.to.toFixed(1)}`, 236, 304, '#ffffff', 2); }
  else bar(G.msgT > 0 ? G.msg : tip ? TIP[tip.why] : D ? '손님 3명 연속 성공하면 방해!' : sel ? '노란 테두리 손님에게 주세요' : lit.size ? '"주기"가 뜬 손님을 눌러요' : '주문대로 구워 주세요', 288, 32);
  if (G.count > 0) { c.fillStyle = 'rgba(20,14,26,.55)'; c.fillRect(0, 30, W, 258); const k = Math.ceil(G.count - .4); text(k > 0 ? k : '시작!', 120, 130, '#ffe040', 1, { k: 4, line: INK }); if (k !== G.cn) { G.cn = k; sfx(k > 0 ? 'tick' : 'go'); } }
  if (G.pause || G.quit) { Z = []; win(30, 104, 180, 104); text(D ? '그만할까요?' : '잠깐 멈췄어요', 120, 122, INK, 1); btn('res', 44, 144, 152, 26, '계속하기', () => { G.pause = G.quit = false; keys(); }, { f: '#f8b830' }); btn('stop', 44, 174, 152, 26, '첫 화면으로', quit); }
}
function quit() { G.pause = G.quit = false; if (Net.on) Net.leave(); B = D = null; show('home'); }

/* ---------- 하루 끝 ---------- */
function dayEnd() {
  const ok = B.net >= G.goal; S.money = Math.max(0, S.money + B.net); S.rep = B.rep; G.res = { ok, day: S.day }; if (ok) S.day++; save(); sfx(ok ? 'win' : 'lose'); show('result');
}
const crowdWord = r => r >= 4.3 ? '손님이 아주 많아요' : r >= 3.5 ? '손님이 많아요' : r >= 2.5 ? '손님이 보통이에요' : '손님이 적어요';
function result() {
  const b = B, r = b.review; box(0, 0, W, H, G.res.ok ? '#38845c' : '#50607c'); win(6, 6, 228, 276); text(G.res.ok ? `${G.res.day}일째 성공!` : '조금 모자라요', 120, 18, '#c03018', 1, { k: 2 });
  img(A.hero(S.look, G.res.ok ? 'joy' : 'wait'), 14, 50); let y = 44;
  for (const [k, v] of [['판 돈', b.money], ['재료비, 봉투', -b.stuff], ['가스비', -b.o.gas], ['차량 운영비', -b.o.car]]) { text(k, 74, y); text(won(v), 222, y, v < 0 ? '#3060a8' : INK, 2); y += 16; }
  box(74, y, 148, 1, INK); y += 3; text('남은 돈', 74, y, '#c03018'); text(won(b.net), 222, y, '#c03018', 2); y += 15; text(`목표 ${won(G.goal)}`, 222, y, '#6c5c60', 2); y += 19;
  box(16, y, 208, 1, '#c8b890'); y += 4; for (const [k, v] of [['맛있게 먹은 손님', b.served + '명'], ['그냥 간 손님', b.lost + '명'], ['태운 붕어빵', b.burnt + '개']]) { text(k, 18, y); text(v, 222, y, INK, 2); y += 16; }
  box(16, y, 208, 1, '#c8b890'); y += 4; text('암행 평가', 18, y); if (r) stars(r.stars, 178, y + 2); else text('못 만났어요', 222, y, INK, 2); y += 16; text('평판', 18, y); stars(b.fame, 150, y + 2); text(b.fame.toFixed(1), 222, y, INK, 2); y += 18; text(`내일은 ${crowdWord(b.fame)}`, 120, y, '#2c7048', 1);
  btn('home', 6, 288, 74, 27, '첫 화면', () => { B = null; show('home'); }); btn('shop', 84, 288, 74, 27, '가게 키우기', () => show('shop'), { f: '#f8b830' }); btn('next', 162, 288, 72, 27, G.res.ok ? '다음 날' : '다시', () => begin('day'), { f: '#e04830', c: '#ffffff' });
}
function shop() {
  box(0, 0, W, H, '#8058b0'); box(0, 0, W, 16, INK); text('가게 키우기', 4, 2, '#ffffff'); text(won(S.money), 236, 2, '#ffe890', 2);
  E.UPGRADES.forEach((u, i) => { const y = 20 + i * 50, n = S.up[u.id] || 0, co = u.cost[n]; win(4, y, 232, 48); text(u.name, 14, y + 8); for (let k = 0; k < u.cost.length; k++) box(100 + k * 12, y + 10, 9, 7, k < n ? '#38945c' : '#d8ccb0'); text(co ? u.desc[n] : '끝까지 키웠어요', 14, y + 26, '#6c5c60'); btn('up' + i, 158, y + 11, 68, 26, co ? won(co) : '최고', () => { if (S.money < co) { sfx('no'); return; } S.money -= co; S.up[u.id] = n + 1; save(); sfx('sold'); }, { f: '#f8b830', off: !co || S.money < co }); });
  btn('home', 6, 288, 112, 27, '첫 화면', () => { B = null; show('home'); }); btn('next', 122, 288, 112, 27, `${S.day}일째 하기`, () => begin('day'), { f: '#e04830', c: '#ffffff' });
}

/* ---------- 대결 ---------- */
const BOTS = { 1: ['쉬움', 1.7], 2: ['보통', 1.15], 3: ['어려움', .75] };
function rivals() {
  if (D.mode === 'bot') return [{ id: 'bot', name: '컴퓨터', look: D.look, money: D.bot.money, fin: D.bot.over }];
  const n = performance.now(); for (const p of Net.mates()) if (p.gid === D.gid) D.seen[p.id] = { ...p, at: n };
  return Object.values(D.seen).map(p => ({ ...p, gone: n - p.at > 5000 })); // 잠깐 끊겨도 마지막 점수는 남긴다
}
function pub() { const on = D && D.mode === 'net' && B; Net.send({ nm: S.name || '친구', lk: S.look, tr: S.truck, ...(on ? { gid: D.gid, money: B.money, rep: B.rep, fin: B.over ? 1 : null, atk: D.atk } : {}) }); }
function attack() {
  if (G.scr !== 'play' || !D || G.count > 0 || B.charge < 3) return; const r = rivals().filter(x => !x.gone && !x.fin).sort((x, y) => y.money - x.money)[0]; if (!r) return;
  const k = B.attack(); if (!k) return; sfx('go'); say(`${r.name}에게 ${WHY[k]} 보내기!`); if (D.mode === 'bot') D.bot.hit(k); else { D.atk = [++D.n, k, r.id]; pub(); }
}
function duelTick(dt) {
  if (D.mode === 'bot') { const o = D.bot; o.step(dt); if ((D.bw -= dt) <= 0) { const a = E.advise(o); if (a) E.act(o, a); D.bw = BOTS[D.lvl][1] * (.7 + Math.random() * .6); if (o.charge >= 3 && Math.random() < .3) B.hit(o.attack()); } return; }
  for (const p of rivals()) { const a = p.atk; if (a && a.n > (D.got[p.id] || 0)) { D.got[p.id] = a.n; if (a.to === Net.me && !B.over) B.hit(a.kind); } }
}
function duelEnd() {
  const rs = rivals(); if (D.mode === 'net' && !rs.every(r => r.fin || r.gone) && D.wait < 12) { say('친구가 끝날 때까지 기다려요', 1); return; }
  D.rank = [{ name: S.name || '나', look: S.look, money: B.money, me: true }, ...rs].sort((a, b) => b.money - a.money); const top = D.rank[0].money; D.won = B.money === top; D.tie = D.won && D.rank.filter(r => r.money === top).length > 1;
  D.pay = Math.round(B.money / 200) * 100; S.money += D.pay; save(); sfx(D.won ? 'win' : 'lose'); show('rank');
}
function rank() {
  box(0, 0, W, H, D.won ? '#e04830' : '#50607c'); text(D.tie ? '비겼어요!' : D.won ? '이겼어요!' : '졌어요...', 120, 14, '#ffe040', 1, { k: 2, line: INK });
  D.rank.forEach((r, i) => { const y = 50 + i * 52, t = r.money === D.rank[0].money; win(6, y, 228, 50, { fill: t ? '#ffe890' : '#fff8e0' }); c.drawImage(A.hero(r.look, t ? 'joy' : 'wait'), 4, 10, 40, 38, 14, y + 6, 40, 38); text(`${i + 1}등 ${r.name}${r.me && S.name ? ' (나)' : ''}${r.gone ? ' (나감)' : ''}`, 60, y + 9); text(won(r.money), 224, y + 27, '#c03018', 2); });
  text(`번 돈의 절반 ${won(D.pay)}을 받았어요`, 120, 266, '#ffffff', 1);
  btn('home', 6, 288, 112, 27, '첫 화면', quit); if (D.mode === 'bot') btn('again', 122, 288, 112, 27, '한 번 더', () => begin('bot', { lvl: D.lvl, seed: 1 + Math.floor(Math.random() * 2e9) }), { f: '#f8b830' }); else btn('room', 122, 288, 112, 27, '방으로', () => { if (Net.host) { Net.st = 'lobby'; Net.gid = ''; } B = D = null; show('lobby'); pub(); }, { f: '#f8b830' });
}

/* ---------- 방 (장난감 공장과 같은 방식) ---------- */
async function enter() {
  G.lb = '방을 찾는 중이에요...'; G.lb = await Net.join(G.code); if (!Net.on) { G.code = ''; sfx('no'); return; } if (G.scr !== 'code') { Net.leave(); return; }
  const h = Net.mates().find(p => p.host); G.done = h && h.st === 'play' ? h.gid : ''; G.miss = 0; pub(); sfx('win'); show('lobby');
}
function lobby() {
  box(0, 0, W, H, '#283060'); for (let i = 0; i < 12; i++) box(0, i * 28, W, 14, '#303a70'); box(0, 0, W, 16, INK); text('대결하기', 120, 2, '#ffffff', 1);
  if (!Net.on) {
    const ok = !!Net.room; win(6, 22, 228, 170); text('각자 폰으로 (2명부터 4명)', 120, 32, '#c03018', 1);
    btn('name', 16, 50, 208, 24, S.name ? `내 이름: ${S.name}` : '내 이름 쓰기', () => ask('내 이름 (6글자까지)', S.name, v => { S.name = v; save(); }));
    btn('make', 16, 80, 208, 30, '방 만들기', async () => { G.lb = await Net.make(); if (!Net.on) { sfx('no'); return; } if (G.scr !== 'lobby') { Net.leave(); return; } pub(); show('lobby'); sfx('win'); }, { f: '#e04830', c: '#ffffff', off: !ok || Net.busy }); btn('join', 16, 114, 208, 30, '방 번호로 들어가기', () => { G.code = ''; G.lb = ''; show('code'); }, { f: '#f8b830', off: !ok || Net.busy });
    para(G.lb || (ok ? '한 사람이 방을 만들고 친구가 번호로 들어와요.' : Net.tried ? '지금은 친구와 못 이어요. 아래에서 컴퓨터와 겨뤄 봐요!' : '연결하는 중이에요...'), 16, 152, 208, INK);
    win(6, 198, 228, 82); text('컴퓨터와 연습하기', 120, 210, '#c03018', 1); [1, 2, 3].forEach(i => btn('bot' + i, 16 + (i - 1) * 71, 232, 66, 32, BOTS[i][0], () => begin('bot', { lvl: i, seed: 1 + Math.floor(Math.random() * 2e9) })));
    btn('home', 6, 288, 228, 27, '첫 화면', () => show('home')); return;
  }
  const ms = Net.mates(); win(6, 20, 228, 56); text('방 번호', 60, 40, INK, 1); text([...Net.code].join(' '), 158, 28, '#c03018', 1, { k: 3 });
  const all = [{ name: S.name || '나', look: S.look, host: Net.host, me: 1 }, ...ms]; for (let i = 0; i < 4; i++) { const p = all[i], x = 4 + i * 59; box(x, 82, 55, 110, INK); box(x + 1, 83, 53, 108, p ? '#90d0f0' : '#404878'); if (p) { img(A.hero(p.look, 'ok'), x + 4, 88); text(p.name.slice(0, 4), x + 27, 163, INK, 1); text(p.host ? '방장' : p.me ? '나' : '친구', x + 27, 177, '#c03018', 1); } else text('?', x + 27, 130, '#8088b0', 1); }
  para('90초 동안 돈을 더 많이 번 사람이 이겨요. 손님 순서는 모두 같고, 꾸미기는 점수에 안 들어가요. 방해는 돈이 제일 많은 친구에게 가요.', 10, 200, 222, '#ffffff', 15);
  if (Net.host) btn('start', 122, 288, 112, 27, ms.length ? '시작!' : '친구 기다리는 중', () => { if (!Net.mates().length) return; Net.start(); begin('net', { seed: Net.seed, gid: Net.gid }); pub(); }, { f: '#e04830', c: '#ffffff', off: !ms.length }); else text(G.miss > 4 ? '방장이 안 보여요' : '방장을 기다려요', 178, 295, '#ffe890', 1);
  btn('leave', 6, 288, 112, 27, '방 나가기', () => { Net.leave(); G.lb = ''; show('lobby'); });
}
function code() {
  box(0, 0, W, H, '#283060'); win(6, 30, 228, 130); text('친구의 방 번호를 자판으로 눌러요', 120, 44, INK, 1); for (let i = 0; i < 4; i++) { box(36 + i * 44, 74, 36, 48, INK); box(38 + i * 44, 76, 32, 44, i === G.code.length ? '#ffe890' : '#ffffff'); if (G.code[i]) text(G.code[i], 54 + i * 44, 80, '#c03018', 1, { k: 3 }); }
  para(G.lb || '4자리를 다 누르면 들어가요.', 16, 134, 208, G.lb ? '#c03018' : INK); btn('back', 6, 288, 228, 27, '뒤로', () => { G.lb = ''; show('lobby'); });
}
function digit(d) { if (G.scr !== 'code') return; if (d === 'x') { if (!Net.busy) G.code = G.code.slice(0, -1); } else if (G.code.length < 4) { G.code += d; G.lb = ''; } sfx('key'); if (G.code.length === 4) enter(); }

/* ---------- 자판 ---------- */
const move = d => { const a = Z.filter(z => !z.off); if (!a.length) return; const i = a.findIndex(z => z.id === focus); focus = a[i < 0 ? (d > 0 ? 0 : a.length - 1) : (i + d + a.length) % a.length].id; sfx('key'); };
const ok = () => { const z = Z.find(q => q.id === focus && !q.off); if (z) z.fn(); else move(1); };
function menuKey() { if (G.scr === 'play') { if (B.over) return; if (D && D.mode === 'net') G.quit = true; else G.pause = true; } else if (G.scr === 'code') { show('lobby'); } else if (G.scr !== 'rank') { if (G.scr === 'lobby' && Net.on) return; if (G.scr !== 'result' || B) { B = null; show('home'); } } }
let KEYS = {}, ksig = '';
function keys() {
  const s = G.scr, sg = s + !!D; KEYS = { L: menuKey, OK: ok, '<': () => move(-1), '>': () => move(1), R: attack }; if (sg === ksig) return; ksig = sg; const k = $('keys'); k.textContent = '';
  const add = (id, label, cls, ic) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = id; b.className = cls || ''; if (ic) { const n = document.createElement('canvas'); n.width = n.height = 14; n.getContext('2d').drawImage(ic, 0, 0); b.append(n); } b.append(label); k.append(b); return b; };
  if (s === 'play') { add('L', D ? '그만' : '멈춤', 'soft'); add('R', '', 'soft'); E.KEYS.forEach((f, i) => add('f' + i, `${i + 1} ${E.FILLS[f].name}`, 'fill', A.icon(f))); }
  else if (s === 'code') { for (const d of '1234567890') add('d' + d, d); add('dx', '지움', 'soft'); }
  else { add('L', '첫 화면', 'soft'); add('OK', '확인', 'soft ok'); add('<', '▲', 'soft'); add('>', '▼', 'soft'); }
}
function rkey() { const b = document.querySelector('[data-k=R]'); if (!b || !B) return; const h = D && B.charge >= 3, t = D ? (h ? `방해! ${WHY[['smoke', 'cat', 'wind'][B.attacks % 3]]}` : `방해 ${B.charge}/3`) : `${B.combo}명 연속`; if (b.textContent !== t) b.textContent = t; b.classList.toggle('hot', !!h); }
function hitKey(k) { initAudio(); if (k[0] === 'f') press('fill', E.KEYS[+k[1]]); else if (k[0] === 'd') digit(k[1]); else if (KEYS[k]) KEYS[k](); }
$('keys').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); hitKey(b.dataset.k); } });
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) hitKey(b.dataset.k); });
// 화면을 직접 눌러도 된다. 여러 손가락도 됨.
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); focus = ''; const { x, y } = at(e);
  for (let i = Z.length - 1; i >= 0; i--) {
    const z = Z[i]; if (z.off || x < z.x || x >= z.x + z.w || y < z.y || y >= z.y + z.h) continue;
    // 진열대의 붕어빵은 끌 수도 있어서, 손을 뗄 때 눌렀는지 끌었는지 정한다
    if (z.id.startsWith('tray')) { const q = B && !B.over && G.count <= 0 && B.tray[+z.id.slice(4)]; if (q && !hold) { hold = { id: e.pointerId, q, x, y, x0: x, y0: y, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} } break; }
    if (G.scr !== 'play') sfx('key'); z.fn(); break;
  }
});
cv.addEventListener('pointermove', e => { if (!hold || hold.id !== e.pointerId) return; Object.assign(hold, at(e)); if (!hold.moved && Math.hypot(hold.x - hold.x0, hold.y - hold.y0) > 6) { hold.moved = true; pick = null; sfx('pick'); } });
cv.addEventListener('pointerup', e => {
  if (!hold || hold.id !== e.pointerId) return; const h = hold, k = B && G.scr === 'play' && !G.pause ? B.tray.indexOf(h.q) : -1;
  if (k >= 0) { if (!h.moved) press('tray', k); else if (h.y < 136) giveTo(Math.max(0, Math.min(2, h.x / 80 | 0)), h.q); }
  hold = null;
});
cv.addEventListener('pointercancel', e => { if (hold && hold.id === e.pointerId) hold = null; });
addEventListener('pointerup', initAudio);
addEventListener('keydown', e => { if (!$('ask').hidden || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (G.scr === 'code' && /^\d$/.test(k)) digit(k); else if (G.scr === 'code' && k === 'Backspace') digit('x'); else if (G.scr === 'play' && /^[1-4]$/.test(k)) hitKey('f' + (k - 1)); else if (k === 'ArrowRight' || k === 'ArrowDown') move(1); else if (k === 'ArrowLeft' || k === 'ArrowUp') move(-1); else if ((k === 'Enter' || k === ' ') && document.activeElement.tagName !== 'BUTTON') { initAudio(); ok(); } else if (k === 'Escape') menuKey(); else return; e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.scr === 'play' && B && !B.over && !(D && D.mode === 'net')) G.pause = true; });
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });

/* ---------- 크기: 도트가 고르게 보이도록 화면 점의 정수 배로 ---------- */
function resize() {
  const dp = devicePixelRatio || 1, w = innerWidth, h = innerHeight, side = w > h, low = h < 420, sh = !side && h < 720;
  document.body.className = (side ? 'wide ' : '') + (low ? 'low ' : '') + (sh ? 'short' : '');
  const k = side ? Math.min((w - Math.min(300, w * .42)) / W, h / H) : Math.min(w / W, (h - (sh ? 128 : 172)) / H), n = Math.max(1, Math.ceil(k * dp - .02));
  cv.width = W * n; cv.height = H * n;
  cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px';
}
addEventListener('resize', resize);

/* ---------- 시간 ---------- */
const VIEW = { home, how, dress, play, result, shop, rank, lobby, code };
let lt = 0;
function update(now) {
  if (G.scr === 'play' && B) {
    // 폰끼리 대결은 화면이 잠깐 꺼져도 같은 시계로 간다
    let dt = Math.min(D && D.mode === 'net' ? 120 : .1, (now - G.last) / 1000); G.last = now; if (G.pause) return;
    if (G.count > 0) { const u = Math.min(dt, G.count); G.count -= u; dt -= u; }
    const b = B; for (let r = dt; r > 0 && B === b; r -= .05) { const s = Math.min(r, .05); b.step(s); if (D && G.count <= 0) duelTick(s); }
    if (D && D.mode === 'net' && now - D.pt > 250) { D.pt = now; pub(); }
    if (b.over && (G.endT -= dt) <= 0) { if (D) { D.wait += dt; duelEnd(); } else dayEnd(); }
  } else if (Net.on && now - lt > 250) { lt = now; pub();
    if (G.scr === 'lobby' && !Net.host) { const h = Net.mates().find(p => p.host); G.miss = h ? 0 : (G.miss || 0) + .25; if (h && h.st === 'play' && h.gid && h.gid !== G.done) { G.done = h.gid; begin('net', { seed: h.seed, gid: h.gid }); pub(); } }
  }
}
let last = 0, drawn = 0;
function frame(ts) {
  try {
    const now = performance.now(), dt = Math.min(.1, (ts - last) / 1000 || 0); last = ts; G.t += dt; if (G.msgT > 0) G.msgT -= dt;
    update(now); if (ts - drawn > 15) { drawn = ts; Z = []; c.imageSmoothingEnabled = false; VIEW[G.scr](); rkey(); out.imageSmoothingEnabled = false; out.drawImage(buf, 0, 0, cv.width, cv.height); } music();
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => JSON.parse(JSON.stringify(S)));
const boot = d => { if (d && d.day) take(d); resize(); keys(); requestAnimationFrame(frame); };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
Net.connect(); if (document.fonts) document.fonts.load('12px Galmuri11', '붕어빵');
if (/[?&]mock/.test(location.search)) window.__t = { S, G, E, get B() { return B; }, get D() { return D; }, get Z() { return Z; }, show };
}
