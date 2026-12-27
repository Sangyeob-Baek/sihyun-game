// 게임 규칙만 있는 파일. 화면과 소리는 ui.js.
(function (root) {
  // 값과 재료비는 한 개 기준. 팥과 슈크림 값, 재료비, 봉투값은 2025년 11월 기사에 나온 노점과 가게의 숫자를 따랐다
  // (팥앙금 3kg 8천원과 반죽 5kg 1만원으로 80~100개, 슈크림 3kg 9천원, 봉투 1,000장 2만원). 초코와 피자는 어림값.
  const FILLS = {
    pat:   { name: '팥',     price: 1000, cost: 200 },
    cream: { name: '슈크림', price: 1000, cost: 210 },
    choco: { name: '초코',   price: 1200, cost: 260 },
    pizza: { name: '피자',   price: 1500, cost: 400 },
  };
  const BAG = 20;
  // 하루에 드는 돈. 게임의 하루는 80초라 실제보다 작게 줄였다. 센 불은 가스를 더 쓴다.
  const CAR = 1500, gasOf = fire => 600 + 200 * (fire || 0);
  const KEYS = Object.keys(FILLS);

  // 한 면을 굽는 시간(초). T까지 익고, GOLD 동안 노릇, DARK 동안 진하게, 그 뒤 탐.
  const COOK = { T: 3.4, GOLD: 3, DARK: 2.5 };

  const UPGRADES = [
    { id: 'mold',  name: '붕어빵 틀',   desc: ['틀 4칸으로', '틀 6칸으로', '틀 8칸으로'], cost: [3000, 7000, 15000] },
    { id: 'fire',  name: '센 불',       desc: ['더 빨리 익어요', '훨씬 빨리 익어요', '제일 빨리 익어요'], cost: [5000, 11000, 20000] },
    { id: 'soup',  name: '어묵 국물',   desc: ['손님이 더 기다려요', '훨씬 더 기다려요', '제일 오래 기다려요'], cost: [4000, 9000, 16000] },
    { id: 'tray',  name: '진열대',      desc: ['8개까지 올려요', '10개까지 올려요'], cost: [3000, 8000] },
    { id: 'sign',  name: '반짝 간판',   desc: ['손님이 더 자주 와요', '손님이 훨씬 자주 와요'], cost: [7000, 18000] },
  ];

  // 하루 목표는 판 돈이 아니라 비용을 빼고 남은 돈. 천천히 하는 연습 봇(1.6초에 한 번 누름)이 처음 며칠은 넘기게 잡았다.
  const goalOf = d => Math.min(6000, 1800 + (d - 1) * 300);

  // 평판(1~5)이 높을수록 손님이 자주 온다. 3이 보통.
  const crowd = rep => 1 + (3 - rep) * 0.17;

  // 예술점수(0~100)는 평판에 최대 0.7을 더한다. 맛과 서비스(1~5)가 더 크게 좌우한다.
  const artBonus = art => Math.min(100, Math.max(0, art || 0)) * 0.007;

  function dayOpts(day, up, rep, seed, art) {
    up = up || {};
    return {
      time: 80, seed: seed || day * 7919 + 13, rep: rep || 3, bonus: artBonus(art),
      every: Math.max(4.2, 9 - day * 0.7) * (1 - 0.12 * (up.sign || 0)),
      patience: Math.max(28, 46 - day * 2) * (1 + 0.15 * (up.soup || 0)),
      sizes: day === 1 ? [1] : day === 2 ? [1, 1, 2] : day < 6 ? [1, 2, 2, 3] : [1, 2, 3, 3, 4],
      molds: [3, 4, 6, 8][up.mold || 0], tray: [6, 8, 10][up.tray || 0],
      speed: 1 + 0.18 * (up.fire || 0), car: CAR, gas: gasOf(up.fire),
    };
  }
  const duelOpts = seed => ({
    time: 90, seed, rep: 3, every: 5, patience: 34, sizes: [1, 1, 2, 2, 3], molds: 6, tray: 6, speed: 1.15, car: 0, gas: 0, duel: true,
  });

  function rngOf(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Board {
    constructor(o, emit) {
      this.o = o; this.emit = emit || (() => {});
      this.rng = rngOf(o.seed);
      this.t = 0; this.money = 0; this.stuff = 0; // money = 판 돈, stuff = 재료비와 봉투값
       this.served = 0; this.lost = 0; this.wrong = 0; this.burnt = 0;
      this.combo = 0; this.bestCombo = 0; this.charge = 0; this.attacks = 0;
      this.smoke = 0; this.wind = 0;
      this.molds = Array.from({ length: o.molds }, () => ({ s: 'empty' }));
      this.tray = []; this.bag = []; this.guests = [null, null, null];
      this.rep = o.rep || 3; this.bonus = o.bonus || 0; this.review = null;
      this.critic = 2 + Math.floor(this.rng() * 3); // 몇 번째 손님이 암행 평가단인지
      this.next = 0.4; this.id = 0; this.over = false;
    }
    get fame() { return Math.min(5, this.rep + this.bonus); }
    get cost() { return this.o.duel ? 0 : this.stuff + this.o.gas + this.o.car; }
    get net() { return this.money - this.cost; } // 남은 돈
    get left() { return Math.max(0, this.o.time - this.t); }

    // cook → gold → dark → burnt
    stage(m) {
      if (m.s !== 'cook') return m.s;
      const h = m.h;
      return h < COOK.T ? 'cook' : h < COOK.T + COOK.GOLD ? 'gold' : h < COOK.T + COOK.GOLD + COOK.DARK ? 'dark' : 'burnt';
    }

    step(dt) {
      if (this.over) return;
      this.t += dt;
      this.smoke = Math.max(0, this.smoke - dt);
      if (this.wind > 0) this.wind = Math.max(0, this.wind - dt);
      else this.molds.forEach((m, i) => {
        if (m.s !== 'cook') return;
        const was = this.stage(m);
        // 다 익은 뒤에는 센 불이어도 똑같은 빠르기로 탄다
        m.h += dt * (m.h < COOK.T ? this.o.speed : 1);
        const now = this.stage(m);
        if (was !== now) { if (now === 'burnt') this.burnt++; this.emit(now, { i, side: m.side }); }
      });
      this.guests.forEach((g, i) => {
        if (!g) return;
        if (g.out) {
          g.outT -= dt;
          if (g.score && g.outT < 1.8) this.reveal(g, i);
          if (g.outT <= 0) this.guests[i] = null;
          return;
        }
        g.p -= dt;
        if (g.p <= 0) { this.lost++; this.combo = 0; this.charge = 0; if (g.id === this.critic) g.score = { taste: 0, speed: 0, right: 0 }; else this.addRep(-0.1);
          this.leave(g, 'mad'); this.emit('angry', { i }); }
      });
      this.next -= dt;
      if (this.next > 1.5 && this.guests.every(g => !g)) this.next = 1.5;
      if (this.next <= 0) {
        const i = this.guests.findIndex(g => !g);
        if (i >= 0) { this.guests[i] = this.makeGuest(); this.next = this.o.every * crowd(this.fame); this.emit('guest', { i }); }
      }
      if (this.t >= this.o.time) {
        this.guests.forEach((g, i) => { if (g && g.score) this.reveal(g, i); });
        this.over = true; this.emit('over', {}); }
    }
    makeGuest() {
      const r = this.rng, n = this.o.sizes[Math.floor(r() * this.o.sizes.length)];
      const want = Array.from({ length: n }, () => KEYS[Math.floor(r() * 4)]).sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b));
      const max = this.o.patience * (1 + 0.25 * (n - 1));
      return { id: ++this.id, want, p: max, max, look: Math.floor(r() * 1e6) };
    }
    leave(g, how) { g.out = how; g.outT = g.score ? 2.8 : 0.9; }
    // 암행 평가: 맛 0~2, 빠르기 0~1, 주문대로 0~1, 기본 1. 별 1~5개.
    reveal(g, i) {
      const s = g.score, stars = 1 + s.taste + s.speed + s.right, from = this.fame; g.score = null; g.known = true;
      this.addRep((stars - this.rep) * 0.4);
      this.review = { i, stars, taste: s.taste, speed: s.speed, right: s.right, from, to: this.fame };
      this.emit('review', this.review);
    }
    addRep(d) { this.rep = Math.round(Math.min(5, Math.max(1, this.rep + d)) * 100) / 100; return d; }
    no(why, x) { this.emit('no', Object.assign({ why }, x)); return false; }

    tapMold(i) {
      const m = this.molds[i]; if (this.over || !m) return false;
      const st = this.stage(m);
      if (st === 'empty') { this.molds[i] = { s: 'batter' }; this.emit('pour', { i }); return true; }
      if (st === 'batter') return this.no('fill', { i });
      if (st === 'cook') return this.no('wait', { i });
      if (st === 'burnt') { this.molds[i] = { s: 'empty' }; this.emit('trash', { i }); return true; }
      if (m.side === 1) { m.side = 2; m.h = 0; m.good = st === 'gold'; this.emit('flip', { i }); return true; }
      if (this.tray.length + this.bag.length >= this.o.tray) return this.no('full', { i });
      this.tray.push({ f: m.f, good: m.good && st === 'gold' });
      this.molds[i] = { s: 'empty' }; this.emit('take', { i }); return true;
    }
    tapFill(f) {
      if (this.over) return false;
      const i = this.molds.findIndex(m => m.s === 'batter');
      if (i < 0) return this.no('batter');
      this.molds[i] = { s: 'cook', f, side: 1, h: 0 }; this.stuff += FILLS[f].cost; this.emit('fill', { i, f }); return true;
    }
    tapTray(i) {
      if (this.over || !this.tray[i]) return false;
      if (this.bag.length >= 4) return this.no('bag');
      this.bag.push(this.tray.splice(i, 1)[0]); this.emit('bag', {}); return true;
    }
    tapBag() {
      if (this.over || !this.bag.length) return false;
      this.tray.push(this.bag.pop()); this.emit('bag', {}); return true;
    }
    tapGuest(i) {
      const g = this.guests[i]; if (this.over || !g || g.out) return false;
      if (!this.bag.length) return this.no('emptybag', { i });
      const key = a => a.slice().sort().join();
      if (key(this.bag.map(b => b.f)) !== key(g.want)) {
        g.p -= g.max * 0.2; g.miss = true; this.wrong++; this.combo = 0; this.charge = 0;
        this.emit('wrong', { i }); return false;
      }
      let up = 0, pay = 0;
      for (const b of this.bag) pay += FILLS[b.f].price;
      this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.charge = Math.min(3, this.charge + 1);
      {
        const good = this.bag.filter(b => b.good).length / this.bag.length, p = g.p / g.max;
        const s = { taste: Math.round(good * 4) / 2, speed: p > 0.5 ? 1 : p > 0.25 ? 0.5 : 0, right: g.miss ? 0 : 1 };
        // 보통 손님도 굽기, 빠르기, 주문이 좋으면 평판을 조금 올린다
        if (g.id === this.critic) g.score = s; else up = this.addRep((s.taste + s.speed + s.right - 2) * 0.02);
      }
      this.money += pay; this.stuff += BAG; this.served++; this.bag = [];
      this.leave(g, 'joy'); this.emit('sold', { i, pay, up }); return true;
    }
    // 대결: 손님 3명을 잇달아 만족시키면 방해 한 번
    attack() {
      if (this.over || this.charge < 3) return null;
      this.charge = 0; return ['smoke', 'cat', 'wind'][this.attacks++ % 3];
    }
    hit(kind) {
      if (kind === 'smoke') this.smoke = 5;
      if (kind === 'wind') this.wind = 5;
      if (kind === 'cat') (this.tray.length ? this.tray : this.bag).pop();
      this.emit('hit', { kind });
    }
  }

  // 다음에 할 일 하나를 고른다. 컴퓨터 상대, 첫날 안내, 시험에 같이 쓴다.
  function advise(b) {
    const guests = b.guests.map((g, i) => ({ g, i })).filter(x => x.g && !x.g.out).sort((x, y) => x.g.p - y.g.p);
    const at = b.molds.map((m, i) => ({ m, i, st: b.stage(m) }));
    const hot = at.filter(x => x.st === 'gold' || x.st === 'dark').sort((x, y) => y.m.h - x.m.h);
    const room = b.tray.length + b.bag.length < b.o.tray;
    const has = b.bag.map(x => x.f);
    const sub = (small, big) => { const c = big.slice(); return small.every(f => { const k = c.indexOf(f); if (k < 0) return false; c.splice(k, 1); return true; }); };
    if (b.smoke <= 0) {
      const urgent = hot.find(x => x.m.side === 1 || room);
      if (urgent) return { a: 'mold', i: urgent.i, why: urgent.m.side === 1 ? 'flip' : 'take' };
    }
    for (const { g, i } of guests) if (has.length === g.want.length && sub(has, g.want)) return { a: 'guest', i, why: 'give' };
    for (const { g } of guests) {
      if (!sub(has, g.want) || !sub(g.want, has.concat(b.tray.map(x => x.f)))) continue;
      const rest = g.want.slice(); has.forEach(f => rest.splice(rest.indexOf(f), 1));
      return { a: 'tray', i: b.tray.findIndex(x => x.f === rest[0]), why: 'bag' };
    }
    if (has.length && !guests.some(({ g }) => sub(has, g.want))) return { a: 'bag', i: 0, why: 'unbag' };
    if (b.smoke > 0) return null;
    const burnt = at.find(x => x.st === 'burnt'); if (burnt) return { a: 'mold', i: burnt.i, why: 'trash' };
    const have = has.concat(b.tray.map(x => x.f), b.molds.filter(m => m.s === 'cook').map(m => m.f));
    const need = [];
    guests.forEach(({ g }) => g.want.forEach(f => { const k = have.indexOf(f); if (k >= 0) have.splice(k, 1); else need.push(f); }));
    if (need.length) {
      if (at.some(x => x.st === 'batter')) return { a: 'fill', i: need[0], why: 'fill' };
      const e = at.find(x => x.st === 'empty'); if (e) return { a: 'mold', i: e.i, why: 'pour' };
    }
    return null;
  }
  function act(b, x) {
    return x.a === 'mold' ? b.tapMold(x.i) : x.a === 'fill' ? b.tapFill(x.i) : x.a === 'tray' ? b.tapTray(x.i) : x.a === 'bag' ? b.tapBag() : b.tapGuest(x.i);
  }

  const api = { FILLS, KEYS, COOK, UPGRADES, goalOf, crowd, artBonus, dayOpts, duelOpts, Board, advise, act };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
