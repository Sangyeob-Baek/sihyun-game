// 도트 그림만 있는 파일. 작은 격자에 점을 찍어 캔버스로 만든다. 번짐 없이 한 점은 한 색.
// 주인공, 손님은 손그림(2026-12-27)을, STYLES는 그림으로 받은 손님을 도트로 옮긴 것.
const Art = (() => {
  const INK = '#3e2a30';
  const dk = (h, f = .74) => { const n = parseInt(h.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v * f).toString(16).padStart(2, '0')).join(''); };

  /* ---------- 격자 ---------- */
  class Px {
    constructor(w, h) { this.w = w; this.h = h; this.g = new Array(w * h).fill(null); }
    p(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = c; return this; }
    r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); return this; }
    e(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) this.p(x, y, c); return this; }
    poly(a, c) {
      const ys = a.map(q => q[1]);
      for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
        const X = []; a.forEach((q, i) => { const s = a[(i + 1) % a.length], m = y + .5; if ((q[1] <= m) !== (s[1] <= m)) X.push(q[0] + (m - q[1]) / (s[1] - q[1]) * (s[0] - q[0])); });
        X.sort((m, n) => m - n); for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.round(X[i]); x < Math.round(X[i + 1]); x++) this.p(x, y, c);
      }
      return this;
    }
    // 칠해진 곳에만 덧칠 (그늘, 무늬)
    on(f) { const t = new Px(this.w, this.h); f(t); t.g.forEach((c, i) => { if (c && this.g[i]) this.g[i] = c; }); return this; }
    s(x, y, rows, map) { rows.forEach((r, j) => [...r].forEach((k, i) => { if (map[k]) this.p(x + i, y + j, map[k]); })); return this; }
    out(c = INK) { const o = this.g.slice(), at = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && o[y * this.w + x]; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!o[y * this.w + x] && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.p(x, y, c); return this; }
    // 한 겹을 따로 그려 테두리를 두르고 얹는다
    lay(f, line = INK) { const t = new Px(this.w, this.h); f(t); if (line) t.out(line); t.g.forEach((c, i) => { if (c) this.g[i] = c; }); return this; }
    cv() { const n = document.createElement('canvas'); n.width = this.w; n.height = this.h; const c = n.getContext('2d'); this.g.forEach((v, i) => { if (v) { c.fillStyle = v; c.fillRect(i % this.w, i / this.w | 0, 1, 1); } }); return n; }
  }
  const memo = new Map();
  const keep = (k, f) => { let v = memo.get(k); if (!v) { if (memo.size > 400) memo.clear(); v = f().cv(); memo.set(k, v); } return v; };

  /* ---------- 꾸미기 목록 ---------- */
  const SKIN = ['#ffdcb8', '#f2bd90', '#cf8f5e', '#8f5a3c'];
  const HAIRC = ['#3a2a30', '#7a4428', '#d0963c', '#d8d4d0', '#d8567c', '#4070c0'];
  const COL = ['#e04830', '#f8b830', '#38945c', '#3878c8', '#f088a8', '#8058b0', '#f4eee0', '#484450'];
  // [이름, 값]. 값이 0이면 처음부터 있음.
  const HAIR = [['들쭉날쭉', 0], ['단발', 0], ['긴 머리', 0], ['양갈래', 0], ['뽀글', 0], ['민머리', 0]];
  const HAT = [['없음', 0], ['챙 모자', 0], ['털모자', 0], ['귀마개', 0], ['요리사', 3000], ['토끼 귀', 5000], ['붕어빵', 8000], ['왕관', 12000]];
  const FACE = [['없음', 0], ['안경', 0], ['볼터치', 0], ['주근깨', 0], ['선글라스', 4000], ['콧수염', 4000]];
  const ROOF = [['간판만', 0], ['큰 붕어빵', 0], ['어묵 꼬치', 3000], ['바람개비', 5000]];
  const DECO = [['없음', 0], ['꼬마전구', 0], ['깃발 줄', 0], ['하트', 3000], ['별', 3000], ['풍선', 6000]];
  const PET = [['없음', 0], ['눈사람', 0], ['고양이', 4000], ['강아지', 4000], ['펭귄', 9000]];
  const LOOK = [{ k: 'skin', n: '피부', colors: SKIN }, { k: 'hair', n: '머리', items: HAIR }, { k: 'hc', n: '머리 색', colors: HAIRC }, { k: 'top', n: '옷 색', colors: COL }, { k: 'hat', n: '모자', items: HAT }, { k: 'hatc', n: '모자 색', colors: COL }, { k: 'face', n: '얼굴', items: FACE }];
  const TRUCK = [{ k: 'body', n: '트럭 색', colors: COL }, { k: 'awn', n: '천막 색', colors: COL }, { k: 'wheel', n: '바퀴 색', colors: COL }, { k: 'roof', n: '지붕', items: ROOF }, { k: 'deco', n: '장식', items: DECO }, { k: 'pet', n: '친구', items: PET }];
  const LOOK0 = { skin: 0, hair: 0, hc: 0, top: 3, hat: 1, hatc: 0, face: 0 }, TRUCK0 = { body: 1, awn: 0, wheel: 0, roof: 1, deco: 1, pet: 1 };
  const fix = (parts, v, d) => { const o = {}; for (const p of parts) { const n = (p.colors || p.items).length, x = v && v[p.k]; o[p.k] = Number.isInteger(x) && x >= 0 && x < n ? x : d[p.k]; } return o; };
  const look = v => fix(LOOK, v, LOOK0), truck = v => fix(TRUCK, v, TRUCK0);
  // 예술점수: 지금 달고 있는 것으로 계산. 비싼 것일수록 높다.
  const artOf = (c, i) => c ? Math.round(c / 1000 * 2.7) : i ? 1 : 0;
  const artScore = (l, t) => Math.min(100, [[LOOK, l], [TRUCK, t]].reduce((a, [ps, v]) => a + ps.reduce((n, p) => n + (p.items ? artOf(p.items[v[p.k]][1], v[p.k]) : 0), 0), 0));

  /* ---------- 붕어빵과 속 ---------- */
  // [바탕, 그늘, 밝은 곳, 테두리]
  const FISHC = { hole: ['#565059', '#423d46', '#6c6670', '#322d36'], batter: ['#fff3cc', '#ecd8a0', '#fffdf0', '#a88850'], raw: ['#fce3a0', '#e8c070', '#fff4cc', '#9c7434'], gold: ['#fcb834', '#e0901c', '#ffe184', '#80400c'], dark: ['#c0701c', '#8c4a10', '#e09a48', '#4c2408'], burnt: ['#46404a', '#2e2932', '#645d68', '#1c181f'] };
  // 통통한 붕어빵 (56x37, 왼쪽을 봄): 등지느러미, 부채꼴 꼬리, 겹친 비늘. 노릇하게 익으면 볼이 붉어지고 웃는다.
  const SCALE = [[23, 10], [29, 10], [20, 15], [26, 15], [32, 15], [23, 20], [29, 20], [35, 20], [20, 25], [26, 25], [32, 25]];
  function fishPx(kind) {
    const [c, d, l, o] = FISHC[kind], P = new Px(56, 37), good = kind === 'gold';
    P.lay(t => t.poly([[13, 9], [18, 1], [22, 3], [25, 1], [29, 3], [32, 3], [36, 11]], c).poly([[17, 29], [20, 35], [24, 33], [28, 35], [31, 28]], c)
      .poly([[38, 15], [45, 7], [50, 3], [54, 5], [53, 10], [51, 14], [54, 19], [54, 25], [54, 31], [50, 33], [44, 29], [38, 23]], c).e(22, 18.5, 20.5, 13, c), o);
    P.on(t => { const k = new Px(56, 37).e(22, 18.5, 20.5, 13, 'x').e(21, 16, 20.5, 12.5, null); k.g.forEach((v, n) => { if (v) t.g[n] = d; }); t.r(20, 31, 11, 4, d).poly([[44, 27], [54, 27], [54, 34], [48, 34]], d); });
    P.r(19, 3, 1, 3, d).r(24, 3, 1, 3, d).r(29, 5, 1, 2, d);
    for (const [y, x] of [[10, 46], [14, 44], [19, 44], [23, 44], [27, 46]]) P.r(x, y, 6, 1, d);
    for (const [x, y] of SCALE) P.p(x, y, d).p(x + 1, y + 1, d).p(x + 2, y + 2, d).p(x + 2, y + 3, d).p(x + 1, y + 4, d).p(x, y + 5, d).r(x - 2, y + 2, 2, 1, l);
    P.r(13, 8, 8, 1, l).r(10, 9, 5, 1, l).r(8, 10, 3, 1, l).r(48, 6, 3, 1, l);
    P.p(16, 10, d).r(17, 11, 1, 2, d).r(18, 13, 1, 9, d).r(17, 22, 1, 3, d).p(16, 25, d);
    if (kind === 'hole') return P.e(10, 16, 2.5, 2.5, d);
    P.e(10.5, 15.5, 3.5, 3.5, l).r(9, 14, 3, 3, o).p(9, 14, '#ffffff');
    if (good) return P.r(11, 20, 4, 2, '#ff8a5c').p(4, 20, o).r(5, 21, 3, 1, o).p(8, 20, o);
    return P.r(3, 21, 4, 1, o);
  }
  const ICONS = {
    pat: [['............', '..aaaa......', '.aabbaa.....', '.abaaaaaaa..', '.aaaaaabbaa.', '..aaaabaaaa.', '..aaaaaaaaa.', '.aabbaaaaa..', '.abaaaa.....', '.aaaaaa.....', '..aaaa......', '............'], { a: '#8c2038', b: '#e090a0' }],
    cream: [['............', '....aaaa....', '..aabbaaaa..', '.aaaaaaaaaa.', '.cccccccccc.', 'cccdcccccccc', 'ccccccccdccc', '.ccc.ccc.cc.', '.aaaaaaaaaa.', '.eaaaaaaaae.', '..eeeeeeee..', '............'], { a: '#d89040', b: '#ffd890', c: '#ffe040', d: '#fff8b0', e: '#a86020' }],
    choco: [['............', '.aaaaaaaaaa.', '.abbabbabba.', '.abaabaabaa.', '.aaaaaaaaaa.', '.abbabbabba.', '.abaabaabaa.', '.aaaaaaaaaa.', '.ccccccccca.', '.cdccdccdcc.', '.cccccccccc.', '............'], { a: '#5c3018', b: '#9a6040', c: '#e8e8f0', d: '#b0b0c8' }],
    pizza: [['............', '..aaaaaaaa..', '.aaaaaaaaaa.', '.bbbbbbbbbb.', '..brrbbbbb..', '..brrbbrrb..', '...bbbbrrb..', '...bgbbbb...', '....brrb....', '....brrb....', '.....bb.....', '............'], { a: '#c87830', b: '#ffcc40', r: '#e03020', g: '#38945c' }],
  };
  const iconPx = f => new Px(14, 14).lay(t => t.s(1, 1, ...ICONS[f]));
  const fish = k => keep('f' + k, () => fishPx(k)), icon = f => keep('i' + f, () => iconPx(f));
  function miniPx(good) {
    const [c, d, l, o] = FISHC[good ? 'gold' : 'dark'], P = new Px(32, 21);
    P.lay(t => t.poly([[7, 6], [10, 1], [17, 2], [20, 7]], c).poly([[21, 9], [27, 2], [30, 3], [29, 10], [30, 17], [27, 18], [21, 13]], c).e(12.5, 11, 11, 8, c), o).on(t => t.r(6, 17, 14, 2, d).r(26, 14, 4, 3, d));
    for (const [x, y] of [[14, 6], [18, 6], [14, 11], [18, 11]]) P.p(x, y, d).r(x + 1, y + 1, 1, 2, d).p(x, y + 3, d);
    P.r(7, 5, 5, 1, l).r(5, 6, 3, 1, l).r(10, 8, 1, 6, d).r(5, 9, 2, 2, o).r(26, 7, 3, 1, d).r(25, 10, 4, 1, d).r(26, 13, 3, 1, d);
    return good ? P.r(6, 12, 3, 1, '#ff8a5c') : P;
  }
  const mini = good => keep('mini' + good, () => miniPx(good));

  /* ---------- 사람 ---------- */
  // 모자. (x, y)는 머리 가운데, 머리 반지름 약 11.
  function hat(P, i, c, x, y) {
    const d = dk(c);
    if (i === 1) P.lay(t => t.e(x + 1, y - 9, 10, 9, c).r(x - 9, y - 7, 20, 3, c).on(q => q.poly([[x + 5, y - 20], [x + 12, y - 18], [x + 12, y - 4], [x + 6, y - 4]], d))).lay(t => t.poly([[x - 15, y - 5], [x - 6, y - 7], [x + 8, y - 8], [x + 16, y - 7], [x + 12, y - 4], [x - 4, y - 3], [x - 13, y - 2]], c));
    if (i === 2) P.lay(t => t.e(x, y - 6, 11, 9, c).on(q => q.poly([[x + 5, y - 20], [x + 12, y - 18], [x + 12, y - 4], [x + 6, y - 4]], d))).lay(t => t.r(x - 12, y - 7, 24, 4, '#ffffff')).lay(t => t.e(x, y - 16, 3, 3, '#ffffff'));
    if (i === 3) P.lay(t => { t.e(x, y - 2, 13.5, 13.5, c); const k = new Px(P.w, P.h).e(x, y - 1, 11.5, 11.5, 'x'); k.g.forEach((v, n) => { if (v || (n / P.w | 0) > y - 2) t.g[n] = null; }); }).lay(t => t.r(x - 15, y - 3, 5, 9, c).r(x + 10, y - 3, 5, 9, d));
    if (i === 4) P.lay(t => t.r(x - 9, y - 13, 18, 8, '#ffffff').e(x - 7, y - 15, 5, 4.500, '#ffffff').e(x + 7, y - 15, 5, 4.500, '#ffffff').e(x, y - 17, 6, 5, '#ffffff').on(q => q.r(x + 5, y - 20, 8, 16, '#d8dce8'))).lay(t => t.r(x - 10, y - 8, 20, 4, '#ffffff'));
    if (i === 5) P.lay(t => t.poly([[x - 9, y - 9], [x - 10, y - 22], [x - 5, y - 23], [x - 3, y - 9]], c).poly([[x + 3, y - 9], [x + 5, y - 23], [x + 10, y - 22], [x + 9, y - 9]], c)).on(t => t.r(x - 8, y - 20, 2, 9, '#ffb8cc').r(x + 6, y - 20, 2, 9, '#ffb8cc')).lay(t => t.poly([[x - 11, y - 1], [x - 10, y - 8], [x - 4, y - 12], [x + 4, y - 12], [x + 10, y - 8], [x + 11, y - 1], [x + 7, y - 5], [x - 7, y - 5]], c));
    if (i === 6) { const f = fishPx('gold'); for (let v = 0; v < 20; v++) for (let u = 0; u < 31; u++) { const c = f.g[Math.floor(v / .55) * f.w + Math.floor(u / .55)]; if (c) P.p(x - 15 + u, y - 24 + v, c); } }
    if (i === 7) P.lay(t => t.poly([[x - 10, y - 5], [x - 11, y - 18], [x - 5, y - 11], [x, y - 20], [x + 5, y - 11], [x + 11, y - 18], [x + 10, y - 5]], '#ffd030').on(q => q.r(x + 5, y - 20, 8, 18, '#e0a010'))).r(x - 1, y - 9, 2, 2, '#e03020').r(x - 7, y - 8, 2, 2, '#3878c8').r(x + 5, y - 8, 2, 2, '#3878c8');
  }
  // 얼굴. e = 눈과 눈 사이 반. 손님은 그림처럼 눈이 가깝다.
  function face(P, m, x, y, e) {
    const L = x - e - 1, R = x + e;
    if (m === 'joy') { for (const q of [L, R]) P.r(q - 1, y, 1, 2, INK).r(q, y - 1, 1, 1, INK).r(q + 1, y, 1, 2, INK); P.r(x - 4, y + 4, 8, 1, INK).r(x - 3, y + 5, 6, 2, '#d84058').r(x - 2, y + 7, 4, 1, INK).p(x - 4, y + 5, INK).p(x + 3, y + 5, INK).p(x - 3, y + 6, INK).p(x + 2, y + 6, INK); return; }
    P.r(L, y - 1, 1, 4, INK).r(R, y - 1, 1, 4, INK);
    if (m === 'ok') P.p(x - 4, y + 4, INK).p(x - 3, y + 5, INK).r(x - 2, y + 6, 4, 1, INK).p(x + 2, y + 5, INK).p(x + 3, y + 4, INK);
    if (m === 'wait') P.r(x - 2, y + 5, 5, 1, INK);
    if (m === 'mad') P.p(L - 2, y - 4, INK).r(L - 1, y - 3, 2, 1, INK).p(R + 2, y - 4, INK).r(R, y - 3, 2, 1, INK).p(x - 3, y + 6, INK).r(x - 2, y + 5, 4, 1, INK).p(x + 2, y + 6, INK).r(x - 9, y + 3, 3, 2, '#f07060').r(x + 6, y + 3, 3, 2, '#f07060');
  }
  function extra(P, i, x, y, e) {
    const L = x - e - 1, R = x + e;
    if (i === 1) for (const q of [L, R]) P.r(q - 2, y - 2, 5, 1, INK).r(q - 2, y + 3, 5, 1, INK).r(q - 3, y - 1, 1, 4, INK).r(q + 3, y - 1, 1, 4, INK);
    if (i === 2) P.r(x - 9, y + 3, 3, 2, '#ff8898').r(x + 6, y + 3, 3, 2, '#ff8898');
    if (i === 3) for (const q of [-9, -7, 6, 8]) P.p(x + q, y + 3, '#a86038').p(x + q + 1, y + 5, '#a86038');
    if (i === 4) P.r(L - 3, y - 2, 6, 4, INK).r(R - 2, y - 2, 6, 4, INK).r(L, y - 2, R - L, 1, INK).p(L - 2, y - 1, '#ffffff').p(R - 1, y - 1, '#ffffff');
    if (i === 5) P.r(x - 5, y + 4, 4, 2, '#3a2620').r(x + 1, y + 4, 4, 2, '#3a2620').p(x - 6, y + 5, '#3a2620').p(x + 5, y + 5, '#3a2620');
  }
  // 주인공: 챙 모자, 들쭉날쭉한 앞머리, 목도리, 넓은 소매, 다리
  function heroPx(v, m) {
    const L = look(v), P = new Px(48, 74), x = 24, y = 34, s = SKIN[L.skin], h = HAIRC[L.hc], c = COL[L.top], d = dk(c);
    if (L.hair === 1) P.lay(t => t.r(x - 13, y - 6, 26, 17, h)); if (L.hair === 2) P.lay(t => t.r(x - 13, y - 6, 26, 32, h));
    if (L.hair === 3) P.lay(t => t.e(x - 15, y + 4, 4, 8, h).e(x + 15, y + 4, 4, 8, h));
    if (L.hair === 4) P.lay(t => { for (const [a, b] of [[-10, -6], [-6, -11], [0, -12], [6, -11], [10, -6], [-12, 0], [12, 0]]) t.e(x + a, y + b, 5, 5, h); });
    P.lay(t => t.r(x - 6, y + 25, 5, 11, '#46506c')).lay(t => t.r(x + 1, y + 25, 5, 11, '#46506c')).lay(t => t.r(x - 8, y + 36, 7, 3, '#ffffff')).lay(t => t.r(x + 1, y + 36, 7, 3, '#ffffff'));
    P.lay(t => t.r(x - 17, y + 24, 4, 3, s)).lay(t => t.r(x + 13, y + 24, 4, 3, s));
    P.lay(t => t.poly([[x - 4, y + 11], [x - 19, y + 22], [x - 12, y + 26], [x - 3, y + 19]], c)).lay(t => t.poly([[x + 4, y + 11], [x + 19, y + 22], [x + 12, y + 26], [x + 3, y + 19]], d));
    P.lay(t => t.poly([[x - 5, y + 11], [x + 5, y + 11], [x + 7, y + 27], [x - 7, y + 27]], c)).on(t => t.r(x + 4, y + 13, 3, 13, d)).r(x, y + 15, 1, 11, INK);
    P.lay(t => t.e(x, y, 11.5, 11.5, s)).lay(t => t.r(x - 5, y + 11, 10, 3, '#ffffff').r(x + 1, y + 13, 3, 3, '#ffffff'));
    const F = [['.xxxxxxxxxxxxxxxxxx.', 'xxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxx', 'xx.xxx.xxxx.xxx.xxxx', 'x...x...xx...x...x.x'], ['.xxxxxxxxxxxxxxxxxx.', 'xxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxx', 'xx................xx'], ['.xxxxxxxxxxxxxxxxxx.', 'xxxxxxxxxx.xxxxxxxxx', 'xxxxxxxxx...xxxxxxxx', 'xxxxxxx.......xxxxxx', 'xxxx............xxxx'], ['.xxxxxxxxx.xxxxxxxx.', 'xxxxxxxxx...xxxxxxxx', 'xxxxxxx.......xxxxxx', 'xxxx............xxxx', 'xx................xx'], ['.xxxxxxxxxxxxxxxxxx.', 'xxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxx', '.xx.xxx.xxx.xxx.xxx.', '....................'], null][L.hair];
    if (F) { P.on(t => t.r(x - 12, y - 12, 24, 5, h)); P.s(x - 10, y - 8, F, { x: h }); }
    face(P, m, x, y + 1, 4); extra(P, L.face, x, y + 1, 4); hat(P, L.hat, COL[L.hatc], x, y);
    return P;
  }
  // 손님: 동그란 얼굴, 팔 없이 아래로 퍼지는 몸
  function guestPx(v, m) {
    const L = look(v), P = new Px(48, 66), x = 24, y = 26, c = COL[L.top], d = dk(c);
    P.lay(t => t.poly([[x - 6, y + 9], [x + 6, y + 9], [x + 18, y + 36], [x + 15, y + 40], [x - 15, y + 40], [x - 18, y + 36]], c)).on(t => t.poly([[x + 4, y + 13], [x + 8, y + 13], [x + 18, y + 36], [x + 16, y + 39], [x + 9, y + 39]], d));
    P.lay(t => t.e(x, y, 12.5, 12.5, SKIN[L.skin])); face(P, m, x, y, 2); if (L.face === 2 || L.face === 3) extra(P, L.face, x, y, 2); hat(P, L.hat, COL[L.hatc], x, y - 1);
    return P;
  }

  // 그림으로 받은 손님들. 새 손님은 여기에 { name, draw(P, mood) } 하나만 더하면 게임에 나온다.
  // P는 48x66 격자: 머리는 가운데 (24, 26)쯤, 몸은 아래 끝까지. mood는 ok, wait, mad, joy.
  const STYLES = [
    { name: '보라 머리', draw(P, m) {
      const H = '#cc88f0', H2 = '#a040d8', S = '#ffe0c0', K = '#2c2634', x = 22, y = 27;
      P.lay(t => t.poly([[x + 8, y - 13], [x + 15, y - 12], [x + 21, y - 2], [x + 24, y + 12], [x + 23, y + 26], [x + 17, y + 16], [x + 11, y + 6], [x + 9, y - 2]], H)).on(t => t.poly([[x + 16, y - 6], [x + 19, y - 2], [x + 22, y + 10], [x + 22, y + 20], [x + 19, y + 14], [x + 17, y + 2]], H2)).r(x + 12, y - 9, 2, 1, '#f4dcff').r(x + 13, y - 8, 2, 2, '#f4dcff');
      P.lay(t => t.poly([[x - 12, y - 2], [x - 8, y - 2], [x - 6, y + 14], [x - 9, y + 17], [x - 12, y + 8]], H)).lay(t => t.poly([[x + 8, y - 2], [x + 12, y - 2], [x + 12, y + 8], [x + 9, y + 15], [x + 7, y + 12]], H));
      P.lay(t => t.r(x - 7, y + 34, 14, 5, '#2848e0')).r(x, y + 35, 1, 4, INK).lay(t => t.r(x - 6, y + 17, 12, 17, '#ffffff')).lay(t => t.poly([[x - 3, y + 12], [x + 3, y + 12], [x + 3, y + 18], [x, y + 21], [x - 3, y + 18]], S));
      P.lay(t => t.poly([[x - 4, y + 16], [x - 11, y + 18], [x - 16, y + 25], [x - 18, y + 38], [x - 9, y + 38], [x - 8, y + 33], [x - 4, y + 35], [x - 3, y + 24]], K)).lay(t => t.poly([[x + 4, y + 16], [x + 11, y + 18], [x + 16, y + 25], [x + 18, y + 38], [x + 9, y + 38], [x + 8, y + 33], [x + 4, y + 35], [x + 3, y + 24]], K)).r(x - 13, y + 23, 1, 5, '#5a5068').r(x + 9, y + 20, 3, 1, '#5a5068');
      P.lay(t => t.r(x - 4, y + 14, 8, 2, '#c8f838'));
      P.lay(t => t.poly([[x - 11, y - 8], [x + 11, y - 8], [x + 11, y + 4], [x + 6, y + 10], [x + 1, y + 13], [x - 1, y + 13], [x - 6, y + 10], [x - 11, y + 4]], S)).r(x - 10, y + 5, 4, 2, '#f46878').r(x + 6, y + 5, 4, 2, '#f46878');
      for (const [q, c] of [[x - 8, '#3850e8'], [x + 3, '#f08090']]) m === 'joy' ? P.r(q, y + 1, 1, 2, INK).r(q + 1, y, 3, 1, INK).r(q + 4, y + 1, 1, 2, INK) : P.r(q - 1, y - 2, 7, 1, INK).r(q, y - 1, 5, 4, '#ffffff').r(q + 1, y - 1, 3, 4, c).p(q + 1, y - 1, '#ffffff').r(q + 1, y + 3, 3, 1, INK);
      if (m === 'joy') P.r(x - 3, y + 7, 6, 1, INK).r(x - 2, y + 8, 4, 2, '#d84058'); else if (m === 'ok') P.r(x - 1, y + 7, 3, 2, '#e87888').r(x - 1, y + 6, 3, 1, INK); else if (m === 'wait') P.r(x - 2, y + 8, 4, 1, INK); else P.p(x - 3, y + 9, INK).r(x - 2, y + 8, 4, 1, INK).p(x + 2, y + 9, INK).r(x - 6, y - 3, 3, 1, INK).r(x + 3, y - 3, 3, 1, INK);
      P.lay(t => t.poly([[x - 13, y + 1], [x - 12, y - 9], [x - 6, y - 16], [x + 5, y - 16], [x + 12, y - 9], [x + 13, y], [x + 8, y - 6], [x + 2, y - 4], [x - 4, y - 5], [x - 9, y - 3]], H)).r(x - 5, y - 14, 7, 1, '#f4dcff').on(t => t.r(x + 9, y - 8, 4, 7, H2));
      P.lay(t => t.r(x - 11, y - 11, 9, 5, '#101014').r(x + 2, y - 11, 9, 5, '#101014').r(x - 2, y - 10, 4, 2, '#101014'), '#000000').r(x - 9, y - 10, 2, 1, '#ffffff').r(x + 4, y - 10, 2, 1, '#ffffff');
    } },
  ];
  function randomLook(n) { const r = m => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return (n >>> 12) % m; }; return { skin: r(3), hair: r(5), hc: r(4), top: r(8), hat: [0, 0, 0, 2, 3][r(5)], hatc: r(8), face: [0, 2, 3, 0][r(4)] }; }
  const js = JSON.stringify, hero = (v, m = 'ok') => keep('h' + js(look(v)) + m, () => heroPx(v, m));
  // 네 명에 한 명쯤은 그림으로 받은 손님
  const guest = (seed, m = 'ok') => keep('g' + seed + m, () => { if (Math.floor(seed / 7) % 4) return guestPx(randomLook(seed), m); const P = new Px(48, 66); STYLES[Math.floor(seed / 31) % STYLES.length].draw(P, m); return P; });

  /* ---------- 트럭 (174x112) ---------- */
  function petOn(P, i, x, y) {
    if (i === 1) P.lay(t => t.e(x, y - 7, 8, 7.5, '#ffffff')).lay(t => t.e(x, y - 18, 6, 6, '#ffffff')).r(x - 2, y - 20, 1, 2, INK).r(x + 2, y - 20, 1, 2, INK).r(x, y - 17, 4, 1, '#f08020').r(x - 5, y - 13, 10, 2, '#e04830').r(x - 5, y - 25, 10, 1, INK).r(x - 3, y - 30, 7, 5, INK);
    if (i === 2) P.lay(t => t.r(x + 7, y - 14, 3, 12, '#f0a850')).lay(t => t.r(x - 6, y - 11, 13, 11, '#f0a850')).lay(t => t.r(x - 7, y - 22, 15, 11, '#f0a850').r(x - 7, y - 25, 3, 3, '#f0a850').r(x + 5, y - 25, 3, 3, '#f0a850')).r(x - 3, y - 18, 1, 3, INK).r(x + 3, y - 18, 1, 3, INK).r(x - 1, y - 14, 3, 1, INK).r(x - 2, y - 8, 5, 8, '#fff4e0');
    if (i === 3) P.lay(t => t.r(x - 6, y - 11, 13, 11, '#fff0d8')).lay(t => t.r(x - 7, y - 22, 15, 11, '#fff0d8')).lay(t => t.r(x - 9, y - 21, 4, 9, '#a86838').r(x + 6, y - 21, 4, 9, '#a86838')).r(x - 3, y - 19, 1, 2, INK).r(x + 3, y - 19, 1, 2, INK).r(x - 1, y - 16, 3, 2, INK).r(x - 1, y - 13, 3, 2, '#ff8898').r(x - 6, y - 10, 13, 2, '#e04830');
    if (i === 4) P.lay(t => t.e(x, y - 11, 8, 11, '#34405c')).lay(t => t.e(x, y - 7, 5, 7, '#ffffff'), null).r(x - 5, y - 18, 10, 5, '#ffffff').r(x - 3, y - 17, 1, 2, INK).r(x + 2, y - 17, 1, 2, INK).r(x - 1, y - 14, 3, 2, '#f8b830').r(x - 6, y - 1, 5, 2, '#f8b830').r(x + 1, y - 1, 5, 2, '#f8b830');
  }
  function truckPx(tv) {
    const T = truck(tv), P = new Px(174, 112), b = COL[T.body], d = dk(b, .8), a = COL[T.awn];
    if (T.roof === 1) { const f = fishPx('gold'); f.g.forEach((c, i) => { if (c) P.p(90 + i % f.w, -2 + (i / f.w | 0), c); }); }
    if (T.roof === 2) P.lay(t => t.r(114, 2, 2, 28, '#c89858')).lay(t => t.r(109, 5, 12, 5, '#f4cc88')).lay(t => t.r(107, 12, 16, 5, '#f4cc88')).lay(t => t.r(109, 19, 12, 5, '#f4cc88'));
    if (T.roof === 3) P.lay(t => t.r(115, 14, 2, 16, '#8a6a58')).lay(t => t.poly([[116, 14], [116, 2], [126, 8]], '#e04830').poly([[116, 14], [128, 14], [122, 24]], '#f8b830').poly([[116, 14], [116, 26], [106, 20]], '#3878c8').poly([[116, 14], [104, 14], [110, 4]], '#38945c')).r(115, 13, 2, 2, '#ffffff');
    if (T.deco === 5) P.r(140, 22, 1, 12, INK).r(150, 24, 1, 10, INK).lay(t => t.e(140, 14, 7, 8, '#ff8898')).lay(t => t.e(151, 17, 7, 8, '#f8c838')).r(137, 9, 2, 3, '#ffffff').r(148, 12, 2, 3, '#ffffff');
    // 운전석, 몸통
    P.lay(t => t.poly([[132, 52], [154, 52], [160, 58], [167, 74], [170, 78], [170, 98], [132, 98]], b)).lay(t => t.poly([[138, 57], [152, 57], [156, 61], [161, 74], [138, 74]], '#b8e4f8')).r(141, 59, 3, 8, '#ffffff').r(146, 59, 2, 5, '#ffffff').r(166, 82, 4, 5, '#ffe870');
    P.lay(t => t.r(4, 30, 130, 68, b)).on(t => t.r(4, 86, 170, 12, d).r(6, 32, 126, 1, '#ffffff'));
    P.lay(t => t.r(16, 40, 106, 34, '#6c4030')).r(18, 52, 26, 2, '#96603c').r(94, 52, 26, 2, '#96603c').r(21, 47, 5, 5, '#f4eee0').r(29, 46, 5, 6, '#f4eee0').r(98, 46, 5, 6, '#e04830').r(107, 47, 5, 5, '#f4eee0');
    return { P, T, a };
  }
  function truckCv(tv, lv, m) {
    return keep('t' + js(truck(tv)) + js(look(lv)) + m, () => {
      const { P, T, a } = truckPx(tv), H = heroPx(lv, m);
      H.g.forEach((c, i) => { const x = i % 48, y = i / 48 | 0; if (c && y < 48) P.p(45 + x, 27 + y, c); });
      P.lay(t => t.r(12, 75, 114, 5, '#d89c58')).r(12, 78, 114, 2, '#a86c34');
      const mi = (x, y) => { const f = miniPx(true); f.g.forEach((c, i) => { if (c) P.p(x + i % f.w, y + (i / f.w | 0), c); }); }; mi(14, 55); mi(92, 55);
      P.lay(t => { for (let i = 0; i < 12; i++) t.r(14 + i * 9, 32, 9, 10, i % 2 ? '#ffffff' : a).r(15 + i * 9, 42, 7, 2, i % 2 ? '#ffffff' : a); });
      P.lay(t => t.r(14, 10, 76, 20, a)).r(16, 12, 72, 16, '#ffffff');
      if (T.deco === 1) for (let i = 0; i < 11; i++) P.lay(t => t.r(17 + i * 10, 45 + (i % 2) * 2, 3, 3, ['#ffe870', '#ff8898', '#90e0b0', '#90c8ff'][i % 4]));
      if (T.deco === 2) for (let i = 0; i < 9; i++) P.lay(t => t.poly([[16 + i * 12, 44], [25 + i * 12, 44], [20.5 + i * 12, 52]], ['#ffe870', '#ff8898', '#90e0b0', '#90c8ff'][i % 4]));
      if (T.deco === 3) for (const x of [44, 64, 84]) P.s(x, 82, ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], { x: '#ffffff' });
      if (T.deco === 4) for (const x of [44, 64, 84]) P.s(x, 82, ['...x...', '..xxx..', 'xxxxxxx', '.xxxxx.', '.xx.xx.', 'x.....x'], { x: '#ffffff' });
      for (const x of [32, 146]) P.lay(t => t.e(x, 98, 11, 11, '#403844')).lay(t => t.e(x, 98, 5.5, 5.5, COL[T.wheel]), null).r(x - 1, 97, 2, 2, '#ffffff');
      petOn(P, T.pet, 100, 110); return P;
    });
  }

  /* ---------- 눈 오는 길 (240x112) ---------- */
  const street = () => keep('street', () => {
    const P = new Px(240, 112).r(0, 0, 240, 112, '#78c0e8').r(0, 24, 240, 88, '#90d0f0').r(0, 48, 240, 64, '#b0e0f4');
    P.poly([[0, 70], [40, 44], [80, 62], [130, 38], [180, 60], [240, 46], [240, 112], [0, 112]], '#a0c8e0');
    for (const [x, y, w] of [[4, 52, 30], [40, 40, 22], [96, 56, 34], [150, 46, 24], [186, 38, 26], [214, 58, 24]]) { P.r(x, y, w, 60, '#6c94b8').r(x - 1, y - 3, w + 2, 4, '#ffffff'); for (let j = y + 6; j < 90; j += 9) for (let i = x + 4; i < x + w - 4; i += 7) P.r(i, j, 3, 4, (i * 7 + j * 3) % 5 < 2 ? '#ffe890' : '#547ca0'); }
    for (const x of [74, 140, 232, 0]) { P.r(x - 1, 84, 4, 12, '#6c4838'); for (let k = 0; k < 3; k++) P.lay(t => t.poly([[x + 1, 48 + k * 10], [x + 8 + k * 3, 64 + k * 10], [x - 6 - k * 3, 64 + k * 10]], '#38845c'), '#205840').poly([[x + 1, 49 + k * 10], [x + 5, 55 + k * 10], [x - 3, 55 + k * 10]], '#ffffff'); }
    P.poly([[0, 92], [60, 87], [140, 92], [240, 86], [240, 112], [0, 112]], '#ffffff').poly([[0, 104], [90, 100], [170, 105], [240, 100], [240, 112], [0, 112]], '#d0e4f0'); return P;
  });
  const cat = () => keep('cat', () => { const P = new Px(34, 22); P.lay(t => t.r(6, 8, 16, 8, '#f0a850').r(18, 3, 11, 9, '#f0a850').r(18, 1, 3, 3, '#f0a850').r(26, 1, 3, 3, '#f0a850').r(2, 3, 3, 8, '#f0a850').r(8, 16, 3, 4, '#f0a850').r(17, 16, 3, 4, '#f0a850')); return P.r(22, 6, 1, 2, INK).r(26, 6, 1, 2, INK).lay(t => t.r(27, 10, 6, 4, '#e89830'), '#5a2c10'); });

  return { INK, dk, COL, LOOK, TRUCK, LOOK0, TRUCK0, look, truck, artOf, artScore, STYLES, randomLook, fish, mini, icon, hero, guest, truckCv, street, cat };
})();
