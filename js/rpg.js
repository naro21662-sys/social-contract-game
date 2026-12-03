// 위에서 내려다보는 RPG 지도 장면 (지금은 홉스 섬)
// 가로 10칸 × 세로 8칸, 한 칸은 16점. 화면에서는 크게 확대해서 보여 준다.
// 카드의 show(이 카드에 나오는 인물)와 set(선택 후 섬에 남는 변화)에 따라 지도가 바뀌고,
// 선택지를 누르면 ACTS 의 짧은 동작이 재생된다.
window.RPG = (function () {
  const T = 16, COLS = 10, ROWS = 8, W = T * COLS, H = T * ROWS;
  const OUT = '#1d1b2c';
  let ctx = null, running = false, t = 0;
  let scene = { island: 'hobbes', flags: [], show: [], gauge: 0 };
  let born = {};
  let act = null;
  let layer = [], lights = [], emotes = [], marks = [];
  let curA = 1;

  // ---------- 기본 도구 ----------
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(x, y, c) { R(x, y, 1, 1, c); }
  const L = (a, b, k) => a + (b - a) * k;
  const seg = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
  const tick = (ms) => Math.floor(t / ms);
  function shade(c, k = 0.75) {
    const n = parseInt(c.slice(1), 16);
    return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k)).join(',') + ')';
  }

  const slow = { leviathan: 1800, wall1: 1000, wall2: 1000 };
  const actK = () => act ? Math.min(1, (performance.now() - act.start) / act.def.dur) : 0;
  function early(k) {
    if (!act || !act.def.early || !act.def.early.flags.includes(k) || actK() < act.def.early.at) return false;
    if (!born[k]) born[k] = performance.now();
    return true;
  }
  function has(k) { return scene.flags.includes(k) || scene.show.includes(k) || early(k); }
  function alpha(k) { return born[k] ? Math.min(1, (performance.now() - born[k]) / (slow[k] || 600)) : 1; }
  const hidden = k => !!(act && act.def.hide.includes(k));
  function when(k, fn) {
    if (!has(k) || hidden(k)) return;
    const prev = curA; curA = alpha(k); fn(); curA = prev;
  }
  function add(y, draw) { layer.push({ y, a: curA, draw }); }
  function light(draw) { lights.push({ a: curA, draw }); }
  function emo(px, py, g) { emotes.push({ x: px, y: py, g }); }

  // ---------- 그림 조각(스프라이트) ----------
  // 글자 하나가 점 하나. '.' 은 빈칸. 테두리(외곽선)는 자동으로 그린다.
  const cache = {};
  function sprite(id, rows, pal, flip) {
    const key = id + JSON.stringify(pal) + (flip ? 'f' : '');
    if (cache[key]) return cache[key];
    const w = rows[0].length, h = rows.length;
    const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
    const g = c.getContext('2d');
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? '.' : rows[y][flip ? w - 1 - x : x];
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      const ch = at(x, y);
      if (ch !== '.') { g.fillStyle = pal[ch] || '#ff00ff'; g.fillRect(x + 1, y + 1, 1, 1); }
      else if (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.') {
        g.fillStyle = OUT; g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return (cache[key] = c);
  }
  const HEAD_DOWN = [
    '................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...',
    '...HSSSSSSSSH...', '...HSESSSSESH...', '...HSESSSSESH...', '....SSSSSSSS....'];
  const HEAD_UP = [
    '................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...',
    '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '....HHHHHHHH....'];
  const BODY = ['.....CCCCCC.....', '...SCCCCCCCCS...', '...SCCCCCCCCS...', '....DDDDDDDD....'];
  const LEGS0 = ['.....PP..PP.....', '.....PP..PP.....', '.....BB..BB.....', '................'];
  const LEGS1 = ['.....PP..PP.....', '.....BB..PP.....', '.........BB.....', '................'];
  const SIDE = [
    '................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...',
    '...HHHHSSSSSS...', '...HHHSSSSESS...', '...HHHSSSSESS...', '....HSSSSSSS....',
    '.....CCCCCC.....', '.....CCSSCCC....', '.....CCSSCCC....', '.....DDDDDD.....'];
  const SLEGS0 = ['......PPPP......', '......PPPP......', '......BBBB......', '................'];
  const SLEGS1 = ['.....PP..PP.....', '....PP....PP....', '....BB....BB....', '................'];
  const TPL = {
    down0: HEAD_DOWN.concat(BODY, LEGS0), down1: HEAD_DOWN.concat(BODY, LEGS1),
    up0: HEAD_UP.concat(BODY, LEGS0), up1: HEAD_UP.concat(BODY, LEGS1),
    side0: SIDE.concat(SLEGS0), side1: SIDE.concat(SLEGS1)
  };
  const TREE = [
    '................', '.....GGGGGG.....', '...GGGLLLLGGG...', '..GGLLLLLLLLGG..',
    '.GGLLLLGLLLLLGG.', '.GLLLLGGGLLLLLG.', 'GGLLLGGGGGLLLLGG', 'GGLLLLGGGLLLGLGG',
    'GGGLLLLLLLLGGGGG', '.GGGGLLLLLGGGGG.', '.GGGGGGGGGGGGGG.', '..GGGGGGGGGGGG..',
    '....GGGGGGGG....', '......KKKK......', '......KKKK......', '................'];
  const DEER = [
    '...........A.A..', '...........AAA..', '..........DDD...', '..........DDED..',
    '...DDDDDDDDDD...', '..DDDDDDDDDDD...', '..WDDDDDDDDD....', '...DDDDDDDDD....',
    '...D.D....D.D...', '...D.D....D.D...', '...K.K....K.K...'];
  const RABBIT = ['..A.A...', '..A.A...', '.WWWW...', 'WWWEWW..', 'WWWWWW..', '.W..W...'];
  const ROCK = ['................', '................', '................', '................',
    '................', '................', '.....GGGGG......', '....GLLLLGG.....',
    '...GLLLLLLGG....', '...GLLLLGGGG....', '...GGGGGGGGG....', '....GGGGGGG.....'];

  // ---------- 사람 ----------
  const ME = { hair: '#5a3418', shirt: '#3f7cac', pants: '#2b3048', me: 1 };
  const STR = { hair: '#5b4a72', shirt: '#4b3f5c' };
  const NB = { hair: '#7a4a22', shirt: '#8a6d3b' };
  const THIEF = { hair: '#2a2a2a', shirt: '#a33b3b' };
  const TAX = { hair: '#2a2a2a', shirt: '#2f3e46', hat: '#1d262c' };
  const SOL = { hair: '#a8b0bc', shirt: '#596273', helmet: 1 };
  const AGI = { hair: '#3a2a1a', shirt: '#9c2f2f' };
  const VILL = ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2', '#f79646', '#4bacc6', '#7f6a5a', '#d4a017', '#2a9d8f']
    .map((c, i) => ({ hair: ['#3a2a1a', '#6b4f2a', '#222', '#8a5a2a'][i % 4], shirt: c }));

  // o: { look, dir:'down'|'up'|'left'|'right', walk, sit, rope, spear, bow, torch, bag, meat, stone, club, raise }
  function chara(px, py, o) {
    add(py + 15, () => drawChara(px, py, o));
    if (o.look.me) marks.push({ x: px, y: py + (o.sit ? 3 : 0) });
  }
  function drawChara(px, py, o) {
    const lk = o.look;
    const pal = { H: lk.hair, S: '#f6c79c', E: '#26222e', C: lk.shirt, D: shade(lk.shirt), P: lk.pants || '#3a3a58', B: '#4a3020' };
    const step = o.walk ? tick(170) % 2 : 0;
    const base = o.dir === 'up' ? 'up' : o.dir === 'down' || !o.dir ? 'down' : 'side';
    const img = sprite(base + step, TPL[base + step], pal, o.dir === 'left');
    const bob = o.walk && step ? -1 : 0;
    const y = py + bob + (o.sit ? 3 : 0);
    const ax = (off, w = 1) => o.dir === 'left' ? px + 16 - off - w : px + off;
    if (o.sit) {
      ctx.drawImage(img, 0, 0, 18, 13, px - 1, y - 1, 18, 13);
      R(px + 3, y + 11, 10, 2, pal.P); R(px + 2, y + 11, 1, 2, OUT); R(px + 13, y + 11, 1, 2, OUT); R(px + 3, y + 13, 10, 1, OUT);
    } else ctx.drawImage(img, px - 1, y - 1);
    if (lk.hat) { R(px + 2, y + 3, 12, 1, lk.hat); R(px + 4, y, 8, 3, lk.hat); }
    if (lk.helmet) { R(px + 7, y - 1, 2, 2, '#d0d8e0'); }
    if (lk.crown) { R(px + 4, y, 8, 2, '#f5c518'); P(px + 4, y - 1, '#f5c518'); P(px + 8, y - 1, '#f5c518'); P(px + 11, y - 1, '#f5c518'); }
    if (o.rope) { R(px + 3, y + 10, 10, 1, '#c8a060'); }
    if (o.spear) { R(ax(13), y - 4, 1, 17, '#8b5a2b'); R(ax(13), y - 7, 1, 3, '#e0e6ee'); }
    if (o.bow) { R(ax(1), y + 7, 1, 6, '#8b5a2b'); P(ax(2), y + 6, '#8b5a2b'); P(ax(2), y + 13, '#8b5a2b'); }
    if (o.torch) { R(ax(13), y + 4, 1, 7, '#6b4226'); light(() => flame(ax(12), y + 1, 1)); }
    if (o.bag) { R(ax(12, 4), y + 10, 4, 4, '#c9a227'); P(ax(13), y + 9, '#8b6d1e'); }
    if (o.meat) { R(ax(11, 4), y + 9, 4, 3, '#a0522d'); P(ax(15), y + 9, '#f5f5f5'); }
    if (o.stone) { R(px + 3, y - 4, 10, 4, '#9aa5b1'); R(px + 3, y - 1, 10, 1, '#6c7682'); }
    if (o.club) { R(ax(13, 2), y + 2, 2, 9, '#6b4226'); }
    if (o.raise) { R(ax(13, 2), y + 3, 2, 5, '#f6c79c'); R(ax(13, 2), y + 3, 2, 1, OUT); }
    if (o.paper) { R(ax(12, 3), y + 9, 3, 3, '#f3e5c0'); }
  }

  // ---------- 지도 타일 ----------
  const MAPS = {
    hobbes: [
      'TTTTTTTTTT',
      'TggggggrgT',
      'TgggoggggT',
      'Tggggggggp',
      'Tgpppggggg',
      'Tgggpggggg',
      'ssssssssss',
      'wwwwwwwwww']
  };
  function ground(ch, x, y) {
    const n = (x * 7 + y * 13) % 5;
    if (ch === 'w') {
      R(x, y, T, T, '#4a8ee0');
      const o = tick(400) % 2;
      R(x + 2 + o * 2, y + 5, 5, 1, '#8cc4f8'); R(x + 9 - o * 2, y + 11, 5, 1, '#8cc4f8');
      return;
    }
    if (ch === 's') {
      R(x, y, T, T, '#f2e2a8'); P(x + 3 + n, y + 4, '#d9c584'); P(x + 11, y + 9 + (n % 3), '#d9c584');
      R(x, y + 14, T, 2, '#e8f4ff');   // 물가 거품
      return;
    }
    if (ch === 'p') {
      R(x, y, T, T, '#e3c98f'); P(x + 4, y + 5 + n, '#c9ad72'); P(x + 11 - n, y + 10, '#c9ad72'); return;
    }
    R(x, y, T, T, '#7cc45a');
    P(x + 3 + n, y + 4, '#5ea842'); P(x + 4 + n, y + 3, '#5ea842');
    P(x + 11 - n, y + 11, '#5ea842'); P(x + 12 - n, y + 10, '#5ea842');
    if (ch === 'o') { P(x + 5, y + 9, '#ff8fab'); P(x + 10, y + 5, '#ffd166'); P(x + 8, y + 12, '#ffffff'); }
  }
  function drawGround(map) {
    map.forEach((row, ty) => [...row].forEach((ch, tx) => ground(ch, tx * T, ty * T)));
  }
  function drawTrees(map) {
    const pal = { G: '#2f7a3a', L: '#4ea04a', K: '#6b4226' };
    map.forEach((row, ty) => [...row].forEach((ch, tx) => {
      if (ch === 'T') ctx.drawImage(sprite('tree', TREE, pal), tx * T - 1, ty * T - 1);
      if (ch === 'r') ctx.drawImage(sprite('rock', ROCK, { G: '#6c7682', L: '#9aa5b1' }), tx * T - 1, ty * T - 1);
    }));
  }

  // ---------- 물건 ----------
  function flame(x, y, small) {
    const f = tick(110) % 3, cols = ['#ffd166', '#f77f00', '#e03131'];
    if (small) { P(x + 1, y, cols[f]); P(x + 1, y - 1, cols[(f + 1) % 3]); P(x, y, cols[(f + 2) % 3]); return; }
    R(x + 4, y + 6, 8, 5, cols[f]); R(x + 5, y + 3 - f % 2, 6, 4, cols[(f + 1) % 3]); R(x + 7, y + f, 2, 3, cols[(f + 2) % 3]);
  }
  function campfire(tx, ty, meat) {
    const x = tx * T, y = ty * T;
    add(y + 12, () => {
      R(x + 3, y + 11, 10, 2, '#6b4226'); R(x + 6, y + 9, 4, 5, '#5a361f');
      if (meat) { R(x + 2, y + 5, 12, 1, '#8b5a2b'); R(x + 6, y + 3, 5, 3, '#a0522d'); }
    });
    light(() => flame(x, y + 2));
  }
  function bigFire(tx, ty) {
    const x = tx * T, y = ty * T;
    light(() => { flame(x - 2, y); flame(x + 4, y + 2); smoke(x + 6, y - 2); });
  }
  function smoke(x, y) {
    ctx.globalAlpha *= 0.45;
    for (let i = 0; i < 4; i++) R(x + Math.sin(t / 500 + i) * 2, y - i * 4 - (t / 90 % 4), 3, 3, '#6a6a72');
    ctx.globalAlpha = 1;
  }
  function hut() {
    const x = T, y = T;   // 1~3칸, 1~3줄
    add(y + 47, () => {
      R(x - 1, y + 2, 50, 31, OUT);
      R(x, y + 3, 48, 29, '#8a5a32');
      for (let i = 0; i < 6; i++) R(x, y + 6 + i * 5, 48, 1, '#6e4424');
      R(x, y + 3, 48, 2, '#a8744a');
      R(x - 1, y + 32, 50, 1, OUT);
      R(x, y + 33, 48, 14, '#b8865a');
      for (let i = 0; i < 3; i++) R(x, y + 37 + i * 4, 48, 1, '#9a6c44');
      R(x - 1, y + 33, 1, 15, OUT); R(x + 48, y + 33, 1, 15, OUT); R(x - 1, y + 47, 50, 1, OUT);
      // 문 (2번째 칸)
      const open = has('robbed');
      R(x + 19, y + 34, 10, 13, OUT);
      R(x + 20, y + 35, 8, 12, open ? '#120c08' : '#6b3e1e');
      if (!open) P(x + 26, y + 41, '#f5c518');
      if (has('locked')) R(x + 17, y + 40, 14, 2, '#3a2414');
      // 창문
      R(x + 35, y + 36, 9, 7, OUT);
      R(x + 36, y + 37, 7, 5, has('locked') ? '#283040' : '#ffd166');
    });
    if (!has('locked')) light(() => { ctx.globalAlpha *= 0.85; R(x + 36, y + 37, 7, 5, '#ffe08a'); ctx.globalAlpha = 1; });
  }
  function field() {
    const x = 6 * T, y = 4 * T, trampled = has('raided') || has('field-lost');
    add(y + 4, () => {
      R(x - 1, y - 1, 3 * T + 2, 2 * T + 2, OUT);
      R(x, y, 3 * T, 2 * T, '#a8703c');
      for (let r = 0; r < 4; r++) {
        R(x, y + 3 + r * 8, 3 * T, 1, '#8c5a2e');
        for (let i = 0; i < 12; i++) {
          if (trampled && (i + r) % 3 === 0) { R(x + 2 + i * 4, y + 2 + r * 8, 2, 1, '#7a5030'); continue; }
          R(x + 2 + i * 4, y + r * 8, 1, 3, '#6aa84f'); P(x + 1 + i * 4, y + r * 8, '#e0c040'); P(x + 3 + i * 4, y + r * 8 + 1, '#e0c040');
        }
      }
    });
  }
  function wallTiles(c0, c1) {
    const y = T;
    add(y + 15, () => {
      for (let c = c0; c <= c1; c++) {
        const x = c * T;
        R(x, y + 2, T, 14, '#9aa3ad');
        R(x, y + 2, T, 2, '#c4ccd4');
        for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) R(x + i * 8 + (r % 2) * 4, y + 6 + r * 4, 1, 4, '#6f7882');
        for (let r = 0; r < 3; r++) R(x, y + 5 + r * 4, T, 1, '#6f7882');
        R(x + 2, y, 4, 2, '#9aa3ad'); R(x + 10, y, 4, 2, '#9aa3ad');
        R(x, y + 15, T, 1, OUT);
      }
      R(c0 * T, y - 1, 1, 17, OUT); R((c1 + 1) * T - 1, y - 1, 1, 17, OUT);
    });
  }
  function table(tx, ty, signed) {
    const x = tx * T, y = ty * T;
    add(y + 14, () => {
      R(x, y + 6, 16, 8, OUT); R(x + 1, y + 7, 14, 6, '#8b5a2b'); R(x + 2, y + 13, 2, 3, '#5a361f'); R(x + 12, y + 13, 2, 3, '#5a361f');
      R(x + 3, y + 2, 10, 7, OUT); R(x + 4, y + 3, 8, 5, '#f3e5c0');
      R(x + 5, y + 4, 6, 1, '#b39b6a'); R(x + 5, y + 6, 4, 1, '#b39b6a');
      if (signed) R(x + 9, y + 6, 2, 2, '#c1121f');
    });
  }
  function weaponPile(tx, ty) {
    const x = tx * T, y = ty * T;
    add(y + 12, () => { for (let i = 0; i < 4; i++) { R(x + 1 + i, y + 6 + i * 2, 13, 1, '#8b5a2b'); P(x + 14 + i, y + 6 + i * 2, '#e0e6ee'); } });
  }
  function crate(tx, ty) {
    const x = tx * T, y = ty * T;
    add(y + 15, () => { R(x + 1, y + 8, 14, 8, OUT); R(x + 2, y + 9, 12, 6, '#a0703c'); R(x + 2, y + 11, 12, 1, '#7a5030'); });
  }
  function deer(px, py, left) { add(py + 14, () => ctx.drawImage(sprite('deer', DEER, { A: '#d7c4a3', D: '#a0703c', E: '#222', W: '#f5f5f5', K: '#5a361f' }, left), px - 1, py + 3)); }
  function deerDown(px, py) { add(py + 14, () => { R(px + 1, py + 9, 14, 6, OUT); R(px + 2, py + 10, 12, 4, '#a0703c'); P(px + 13, py + 9, '#d7c4a3'); }); }
  function rabbit(px, py) { add(py + 14, () => ctx.drawImage(sprite('rabbit', RABBIT, { A: '#d0d0d0', W: '#e8e8e8', E: '#333' }), px + 3, py + 8)); }
  function item(px, py, kind) {
    add(py + 16, () => {
      if (kind === 'meat') { R(px, py, 5, 4, OUT); R(px + 1, py + 1, 3, 2, '#a0522d'); P(px + 4, py + 1, '#fff'); }
      if (kind === 'coin') { R(px, py, 4, 4, OUT); R(px + 1, py + 1, 2, 2, '#f5c518'); }
      if (kind === 'stone') { R(px, py, 8, 5, OUT); R(px + 1, py + 1, 6, 3, '#9aa5b1'); }
      if (kind === 'bag') { R(px, py, 5, 5, OUT); R(px + 1, py + 1, 3, 3, '#c9a227'); }
      if (kind === 'paper') { R(px, py, 5, 4, OUT); R(px + 1, py + 1, 3, 2, '#f3e5c0'); }
    });
  }
  function leviathan() {
    const cx = 80, sh = tick(400) % 2;
    ctx.globalAlpha = curA * 0.95;
    for (let y = 20; y < 52; y++) {
      const w = 14 + Math.floor((y - 20) * 0.7);
      for (let x = -w; x <= w; x++) {
        const dot = ((x + y + sh) % 3 === 0) && y % 2 === 0;
        P(cx + x, y, dot ? '#c8d3e6' : '#3d4a66');
      }
    }
    for (let i = 0; i < 14; i++) { R(cx + 14 + i, 24 - Math.floor(i / 2), 3, 3, '#3d4a66'); R(cx - 17 - i, 24 - Math.floor(i / 2), 3, 3, '#3d4a66'); }
    R(cx + 27, 2, 2, 24, '#d7dee6'); R(cx + 24, 19, 8, 2, '#8b6d1e');
    R(cx - 29, 4, 2, 24, '#8b6d1e'); R(cx - 32, 3, 4, 2, '#8b6d1e');
    for (let dy = -8; dy <= 8; dy++) { const w = Math.round(Math.sqrt(64 - dy * dy)) * 2 + 1; R(cx - (w >> 1), 13 + dy, w, 1, '#f2c79b'); }
    R(cx - 6, 14, 13, 7, '#5a3a22');
    R(cx - 3, 10, 2, 2, '#222'); R(cx + 2, 10, 2, 2, '#222');
    R(cx - 8, 2, 17, 3, '#f5c518');
    [-8, -4, 0, 4, 7].forEach(dx => R(cx + dx, 0, 2, 2, '#f5c518'));
    ctx.globalAlpha = 1;
  }

  // ---------- 말풍선 ----------
  const GLYPH = {
    '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '...#.', '..#..', '.....', '..#..'],
    'x': ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    'heart': ['.#.#.', '#####', '#####', '.###.', '..#..'],
    'z': ['####.', '..#..', '.#...', '####.', '.....'],
    'crown': ['.....', '#.#.#', '#####', '#####', '.....'],
    '...': ['.....', '.....', '#.#.#', '.....', '.....'],
    'ok': ['.....', '....#', '...#.', '#.#..', '.#...'],
    'note': ['..##.', '..#.#', '..#..', '###..', '##...']
  };
  const GCOL = { '!': '#e03131', 'x': '#e03131', 'heart': '#e03131', 'crown': '#e0a800', 'ok': '#2f9e44' };
  function drawEmote(e) {
    const bx = Math.round(e.x) + 3, by = Math.round(e.y) - 12 - tick(320) % 2;
    R(bx, by, 11, 10, OUT); R(bx + 1, by + 1, 9, 8, '#ffffff');
    R(bx + 2, by + 10, 3, 1, OUT); P(bx + 2, by + 9, '#ffffff'); P(bx + 3, by + 9, '#ffffff');
    GLYPH[e.g].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') P(bx + 3 + i, by + 2 + j, GCOL[e.g] || '#191f28'); }));
  }
  function drawMark(m) {
    const y = m.y - 6 - tick(320) % 2, x = Math.round(m.x);
    R(x + 5, y - 1, 7, 1, OUT); R(x + 5, y, 7, 1, '#ffd43b'); R(x + 6, y + 1, 5, 1, '#ffd43b'); R(x + 7, y + 2, 3, 1, '#ffd43b'); P(x + 8, y + 3, '#ffd43b');
  }

  // ---------- 움직임 도구 ----------
  // pts: [[k, 칸x, 칸y, (멈춰 있을 때 바라볼 방향)], ...] → { x, y(점), walk, dir }
  function at(k, pts) {
    let dir = pts[0][3] || 'down';
    if (k <= pts[0][0]) return { x: pts[0][1] * T, y: pts[0][2] * T, walk: false, dir };
    for (let i = 0; i < pts.length - 1; i++) {
      const [k0, x0, y0, d0] = pts[i], [k1, x1, y1] = pts[i + 1];
      const dx = x1 - x0, dy = y1 - y0;
      if (dx || dy) dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      else if (d0) dir = d0;
      if (k <= k1) { const q = seg(k, k0, k1); return { x: L(x0, x1, q) * T, y: L(y0, y1, q) * T, walk: !!(dx || dy), dir }; }
    }
    const e = pts[pts.length - 1];
    return { x: e[1] * T, y: e[2] * T, walk: false, dir: e[3] || dir };
  }
  function ch(p, look, extra = {}) { chara(p.x, p.y, Object.assign({ look, dir: p.dir, walk: p.walk }, extra)); return p; }
  const still = (tx, ty, dir) => ({ x: tx * T, y: ty * T, walk: false, dir });
  function fly(k, a, b, kind) { if (k > 0 && k < 1) item(L(a[0], b[0], k), L(a[1], b[1], k) - Math.sin(k * Math.PI) * 8, kind); }
  const shake = (on) => on && tick(60) % 2 ? 1 : 0;

  // 홉스 섬 자리 (칸 단위)
  const CROWD = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [3, 5]];
  const FOLLOW = [[4, 6], [5, 6], [6, 6], [7, 6]];
  function crowdAt(o = {}) {
    CROWD.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[i], dir: 'up', spear: o.spear && i % 2 === 1, raise: o.raise && i % 2 === 0 }));
  }
  const crowdEmo = (g) => CROWD.forEach(([x, y], i) => { const e = typeof g === 'function' ? g(i) : g; if (e) emo(x * T, y * T, e); });

  // ---------- 선택 동작 ----------
  // dur: 길이(ms), hide: 동작 중 기본 장면에서 감출 인물, early: 동작 도중 미리 나타나는 섬 변화
  const ACTS = {
    'h1-give': { dur: 3600, hide: ['me', 'stranger'], draw(k) {
      const S = at(k, [[0, 1.3, 4, 'right'], [0.4, 1.3, 4], [0.47, 2, 3.5, 'up'], [0.63, 2, 3.5, 'up'], [0.7, 2, 4.6], [1, -1, 5.5]]);
      const M = at(k, [[0, 4, 4, 'left'], [0.22, 2.4, 4, 'left'], [0.7, 2.4, 4, 'left'], [0.95, 4, 4, 'left']]);
      if (k > 0.45 && k < 0.66) add(T + 47, () => R(T + 20, T + 35, 8, 12, '#120c08'));
      ch(S, STR, { meat: k > 0.36 });
      ch(M, ME, { meat: k < 0.28 });
      fly(seg(k, 0.28, 0.36), [M.x + 1, M.y + 8], [S.x + 11, S.y + 8], 'meat');
      if (k > 0.47 && k < 0.66) emo(S.x, S.y, '?');
      if (k > 0.66) emo(M.x, M.y, '...');
    } },
    'h1-lock': { dur: 3200, hide: ['me', 'stranger'], draw(k) {
      const M = at(k, [[0, 4, 4, 'left'], [0.15, 2.4, 4.2], [0.3, 2.3, 3.3, 'up']]);
      if (k < 0.3) ch(M, ME);
      if (k > 0.3) add(T + 47, () => { R(T + 17, T + 40, 14, 2, '#3a2414'); R(T + 36, T + 37, 7, 5, '#283040'); });
      const knock = k > 0.35 && k < 0.78;
      const S = at(k, [[0, 1.3, 4, 'right'], [0.8, 1.3, 4, 'right'], [1, -1, 5]]);
      ch({ x: S.x + shake(knock), y: S.y, walk: S.walk, dir: S.dir }, STR, { raise: knock && tick(150) % 2 });
      if (knock) emo(S.x, S.y, '!');
    } },
    'h2-betray': { dur: 4200, hide: ['me', 'neighbor', 'deer'], draw(k) {
      hunt(k);
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 7, 3, 'right'], [0.5, 7, 3, 'right'], [0.56, 7.8, 2.4], [0.9, 10.5, 5.6]]);
      const M = at(k, [[0, 4, 4], [0.28, 6, 3, 'right']]);
      ch(N, NB, { bow: 1, meat: k > 0.55 });
      ch(M, ME);
      if (k > 0.6) emo(M.x, M.y, '!');
      if (k > 0.62 && k < 0.85) emo(N.x, N.y, 'note');
    } },
    'h2-share': { dur: 4400, hide: ['me', 'neighbor', 'deer'], draw(k) {
      hunt(k);
      const sit = k > 0.86;
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 7, 3, 'right'], [0.5, 7, 3, 'right'], [0.56, 7.8, 2.4], [0.85, 6, 2, 'left']]);
      const M = at(k, [[0, 4, 4], [0.28, 6, 3, 'right'], [0.56, 6, 3, 'right'], [0.85, 4, 2, 'right']]);
      if (k > 0.7) { const p = curA; campfire(5, 2, sit); curA = p; }
      ch(N, NB, { bow: !sit, meat: k > 0.55 && !sit, sit });
      ch(M, ME, { sit });
      if (sit) { emo(M.x, M.y + 3, 'heart'); emo(N.x, N.y + 3, 'heart'); }
    } },
    'h2-alone': { dur: 3400, hide: ['me', 'neighbor', 'deer'], draw(k) {
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 5, 3, 'left'], [0.7, 10.5, 3]]);
      ch(N, NB, { bow: 1 });
      if (k < 0.25) emo(N.x, N.y, '?');
      const D = at(k, [[0, 8, 2], [0.3, 8, 2], [0.55, 10.5, 1]]);
      deer(D.x, D.y, false);
      const B = at(k, [[0, 3, 5.6], [0.45, 3, 5.6], [0.72, 1.6, 4.6]]);
      if (k < 0.78) rabbit(B.x, B.y);
      const M = at(k, [[0, 4, 4, 'left'], [0.3, 4, 4, 'left'], [0.7, 2.4, 4.4, 'left']]);
      ch(M, ME);
      if (k > 0.8) emo(M.x, M.y, 'ok');
    } },
    'h3-relax': { dur: 4000, hide: ['me'], draw(k) {
      const awake = k > 0.7;
      ch(still(4, 4, 'down'), ME, { sit: !awake });
      if (!awake && k > 0.05) emo(4 * T, 4 * T + 3, 'z');
      const R_ = at(k, [[0, 10.5, 5], [0.15, 10.5, 5], [0.42, 8, 5, 'left'], [0.54, 8, 5, 'left'], [0.82, 10.5, 5.5]]);
      ch(R_, THIEF, { torch: k < 0.5, spear: 1 });
      if (k > 0.48) bigFire(7, 5);
      if (awake) emo(4 * T, 4 * T, '!');
    } },
    'h3-watch': { dur: 3400, hide: ['me'], draw(k) {
      const armed = k > 0.18;
      const M = at(k, [[0, 4, 4], [0.15, 3, 4.6], [0.2, 3, 4.6, 'down'], [0.45, 5.4, 3], [0.55, 5.4, 3, 'up'], [0.75, 3, 4.6], [0.95, 4, 4, 'up']]);
      ch(M, ME, { spear: armed, torch: armed });
      if (k > 0.3 && k < 0.85) emo(7 * T, 1 * T, '!');
    } },
    'h4-fight': { dur: 3800, hide: ['me', 'thief'], draw(k) {
      const fight = k > 0.35 && k < 0.65, s = shake(fight);
      const M = at(k, [[0, 4, 4], [0.35, 6.2, 4, 'right'], [0.65, 6.2, 4, 'right'], [1, 5, 4, 'left']]);
      const Th = at(k, [[0, 7, 4, 'left'], [0.65, 7, 4, 'left'], [0.85, 10.5, 4.5]]);
      ch({ x: Th.x - s, y: Th.y, walk: Th.walk, dir: Th.dir }, THIEF, { bag: k < 0.65, raise: k > 0.7 });
      ch({ x: M.x + s, y: M.y, walk: M.walk, dir: M.dir }, ME, { club: k < 0.7 });
      if (fight) light(() => { const f = tick(80) % 2; [[0, 0], [3, -3], [-3, -2], [2, 3]].forEach(([dx, dy], i) => { if ((i + f) % 2) R(7 * T - 2 + dx, 4 * T + 6 + dy, 2, 2, '#ffd166'); }); });
      if (k > 0.68) emo(Th.x, Th.y, '!');
      if (k > 0.66) item(6.8 * T, 4.6 * T, 'bag');
    } },
    'h4-retreat': { dur: 3200, hide: ['me', 'thief'], draw(k) {
      const M = at(k, [[0, 4, 4, 'right'], [0.35, 3, 4.5, 'right']]);
      ch(M, ME);
      if (k > 0.4) emo(M.x, M.y, '...');
      const Th = at(k, [[0, 7, 4, 'left'], [0.35, 7, 4, 'left'], [0.7, 7.4, 4.3, 'left']]);
      ch(Th, THIEF, { spear: k > 0.7, bag: k <= 0.7 });
      if (k > 0.72 && k < 0.95) emo(Th.x, Th.y, 'note');
    } },
    'h5-alone': { dur: 3000, hide: ['me'], draw(k) {
      ch(still(4, 4, 'down'), ME, { sit: 1 });
      emo(4 * T, 4 * T + 3, '...');
      if (k > 0.3) {
        bigFire(8.6, 1);
        const r = at(k, [[0.3, 7, 2], [1, 9.6, 2.2]]);
        ch(r, THIEF, { spear: 1 });
        emo(8 * T, 0.6 * T, '!');
      }
    } },
    'h5-power': { dur: 3400, hide: ['me'], draw(k) {
      ch(still(4, 4, 'down'), ME, { sit: k < 0.2 });
      if (k > 0.3) emo(4 * T, 4 * T, 'crown');
      if (k > 0.55) { ch(at(k, [[0.55, 10.5, 2], [0.75, 8, 2, 'left']]), VILL[1]); if (k > 0.75) emo(8 * T, 2 * T, 'crown'); }
      if (k > 0.65) { ch(at(k, [[0.65, 10.5, 5], [0.85, 8.8, 5, 'left']]), VILL[2]); if (k > 0.85) emo(8.8 * T, 5 * T, 'crown'); }
    } },
    'h6-watch': { dur: 3200, hide: ['me'], draw(k) {
      ch(still(4, 4, 'down'), ME, { spear: k > 0.2 });
      if (k > 0.25) crowdEmo(i => (tick(250) + i) % 3 === 0 ? (i % 2 ? '!' : 'x') : null);
    } },
    'h6-lay': { dur: 3600, hide: ['me'], draw(k) {
      const M = at(k, [[0, 4, 4], [0.28, 2.6, 4.6, 'left'], [0.5, 2.6, 4.6, 'left'], [0.78, 4, 4, 'down']]);
      ch(M, ME, { spear: k < 0.38 });
      CROWD.forEach(([x, y], i) => fly(seg(k, 0.38 + i * 0.05, 0.5 + i * 0.05), [x * T + 6, y * T + 4], [2 * T + 4, 5 * T + 8], 'stone'));
      if (k > 0.85) crowdEmo(i => i % 3 === 0 ? 'z' : null);
    } },
    'h7-part': { dur: 3400, hide: ['me'], draw(k) {
      const M = at(k, [[0, 4, 4], [0.3, 5, 4, 'down'], [0.55, 5, 4, 'down'], [0.85, 4, 4, 'down']]);
      ch(M, ME, { paper: k > 0.4 && k < 0.85 });
      if (k > 0.4) add(5 * T + 15, () => R(5 * T + 9, 5 * T + 3, 3, 3, '#7a5030'));
      if (k > 0.6) crowdEmo(i => i % 2 ? '!' : 'x');
    } },
    'h7-all': { dur: 3800, hide: ['me'], draw(k) {
      const M = at(k, [[0, 4, 4], [0.28, 5, 4, 'down'], [0.6, 5, 4, 'down'], [0.85, 4, 4, 'down']]);
      ch(M, ME);
      const w = Math.floor(seg(k, 0.3, 0.6) * 6);
      if (w) add(5 * T + 15, () => { R(5 * T + 5, 5 * T + 4, w, 1, '#3a2a1a'); R(5 * T + 5, 5 * T + 6, Math.max(0, w - 2), 1, '#3a2a1a'); });
      crowdEmo(i => k > 0.55 + i * 0.035 ? 'ok' : null);
      if (k > 0.9) add(5 * T + 15, () => R(5 * T + 9, 5 * T + 6, 2, 2, '#c1121f'));
    } },
    'h8-all': { dur: 3400, hide: ['me'], draw(k) {
      ch(still(4, 4, 'down'), ME);
      if (k > 0.5) emo(4 * T, 4 * T, '?');
      if (k > 0.1) crowdEmo(i => (tick(200) + i) % 2 ? ['!', '?', 'x'][i % 3] : null);
      if (k > 0.6) bigFire(1, 5);
    } },
    'h8-one': { dur: 4600, hide: ['me'], early: { at: 0.45, flags: ['leviathan'] }, draw(k) {
      ch(still(4, 4, 'up'), ME);
      CROWD.concat([[4, 4]]).forEach(([x, y], i) => {
        const q = seg(k, 0.05 + i * 0.03, 0.5 + i * 0.03);
        if (q > 0 && q < 1) light(() => { R(L(x * T + 7, 80, q), L(y * T + 4, 24, q), 2, 2, '#e8eeff'); });
      });
      if (k > 0.6) emo(4 * T, 4 * T, '!');
    } },
    'h9-refuse': { dur: 3200, hide: ['me', 'taxman'], draw(k) {
      ch(still(4, 4, 'right'), ME);
      if (k < 0.5) emo(4 * T, 4 * T, 'x');
      const X = at(k, [[0, 5, 4, 'left'], [0.5, 5, 4, 'left'], [1, 10.5, 4.6]]);
      ch(X, TAX, { bag: 1 });
      if (k > 0.25 && k < 0.5) emo(X.x, X.y, '!');
      if (k > 0.55) { item(4.4 * T, 1.6 * T, 'stone'); item(5 * T, 1.6 * T, 'stone'); item(4.7 * T, 1.3 * T, 'stone'); emo(4.6 * T, 1.4 * T, 'x'); }
    } },
    'h9-pay': { dur: 3600, hide: ['me', 'taxman'], early: { at: 0.55, flags: ['wall1'] }, draw(k) {
      ch(still(4, 4, 'right'), ME);
      const X = at(k, [[0, 5, 4, 'left'], [0.5, 5, 4, 'left'], [0.9, 10.5, 4.6]]);
      ch(X, TAX, { bag: 1 });
      fly(seg(k, 0.27, 0.42), [4 * T + 10, 4 * T + 8], [5 * T + 2, 4 * T + 9], 'coin');
      if (k > 0.42 && k < 0.6) emo(X.x, X.y, 'ok');
      if (k > 0.6) emo(4 * T, 4 * T, 'ok');
    } },
    'h10-join': { dur: 3400, hide: ['me'], draw(k) {
      const M = at(k, [[0, 4, 4], [0.35, 3, 5, 'right']]);
      ch(M, ME, { raise: k > 0.35 && tick(200) % 2 });
      if (k > 0.35) emo(M.x, M.y, '!');
      if (k > 0.5) bigFire(7, 5);
      if (k > 0.65) { bigFire(2, 6); bigFire(8.6, 3); }
    } },
    'h10-refuse': { dur: 3400, hide: ['me', 'agitator'], draw(k) {
      ch(still(4, 4, 'left'), ME);
      if (k < 0.5) emo(4 * T, 4 * T, 'x');
      if (k > 0.6) emo(4 * T, 4 * T, 'ok');
      if (k < 0.5) crate(5, 5);
      const A = at(k, [[0, 5, 4.6, 'down'], [0.4, 5, 4.6, 'down'], [0.5, 5.6, 5.4], [0.95, 10.5, 5.6]]);
      ch(A, AGI, { raise: k < 0.4 && tick(200) % 2 });
      FOLLOW.forEach(([x, y], i) => ch(at(k, [[0, x, y, 'up'], [0.45 + i * 0.05, x, y, 'up'], [1, x + 7, y]]), VILL[i]));
    } },
    'h11-refuse': { dur: 3400, hide: ['me', 'workers'], draw(k) {
      ch(still(4, 4, 'right'), ME);
      if (k < 0.6) emo(4 * T, 4 * T, 'x');
      [[5, 3], [6, 3]].forEach(([x, y], i) => {
        ch(at(k, [[0, x, y, 'up'], [0.3, x, y, 'down'], [0.85, -1 - i, y + 0.5]]), VILL[6 + i], { stone: k < 0.3 });
        if (k > 0.3) item(x * T + 4, y * T + 10, 'stone');
      });
      ch(still(7, 3, 'left'), TAX, { raise: k > 0.4 && tick(200) % 2 });
      if (k > 0.4) emo(7 * T, 3 * T, '!');
      if (k > 0.55) add(T + 16, () => { R(5 * T + 2, T + 4, 12, 11, '#2a2f3a'); R(5 * T + 4, T + 2, 8, 2, '#2a2f3a'); });
    } },
    'h11-obey': { dur: 3800, hide: ['me', 'workers'], early: { at: 0.5, flags: ['wall2'] }, draw(k) {
      const M = at(k, [[0, 4, 4], [0.35, 7, 2.2, 'up'], [0.5, 7, 2.2, 'up'], [0.8, 4, 4, 'down']]);
      ch(M, ME, { stone: k < 0.45 });
      [[5, 3], [6, 3]].forEach(([x, y], i) => ch(at(k, [[0, x, y, 'up'], [0.35, 7.8 + i * 0.8, 2.2, 'up'], [0.5, 7.8 + i * 0.8, 2.2, 'up'], [0.8, x, y, 'up']]), VILL[6 + i], { stone: k < 0.45 }));
      ch(still(7, 3.4, 'left'), TAX);
      if (k > 0.5) emo(7 * T, 3.4 * T, 'ok');
    } },
    'h12-obey': { dur: 3400, hide: ['me', 'soldiers'], draw(k) {
      const sit = k > 0.55;
      ch(still(4, 4, 'down'), ME, { sit, rope: sit });
      ch(at(k, [[0, 5, 4, 'left'], [0.45, 5, 4, 'left']]), SOL, { spear: 1 });
      ch(at(k, [[0, 6, 4, 'left'], [0.15, 6, 5], [0.4, 3, 5], [0.5, 3, 4, 'right']]), SOL, { spear: 1 });
      if (k > 0.6) emo(4 * T, 4 * T + 3, k > 0.85 ? '?' : '...');
    } },
    'h12-flee': { dur: 3200, hide: ['me', 'soldiers'], draw(k) {
      const M = at(k, [[0, 4, 4, 'right'], [0.15, 4, 4, 'right'], [0.25, 4, 3], [0.8, 10.5, 3]]);
      ch(M, ME);
      if (k < 0.15) emo(M.x, M.y, '!');
      const S1 = at(k, [[0, 5, 4, 'left'], [0.2, 5, 4, 'left'], [0.3, 5, 3.2], [0.7, 8, 3.2, 'right']]);
      const S2 = at(k, [[0, 6, 4, 'left'], [0.24, 6, 4, 'left'], [0.7, 8.4, 4, 'right']]);
      ch(S1, SOL, { spear: 1 }); ch(S2, SOL, { spear: 1 });
      if (k > 0.72) { emo(S1.x, S1.y, '?'); emo(S2.x, S2.y, '?'); }
    } }
  };
  function hunt(k) {   // h2 공통: 이웃이 사슴을 쏜다
    const a = seg(k, 0.3, 0.42);
    if (a > 0 && a < 1) light(() => { const x = L(7.7 * T, 8.2 * T, a), y = L(3.3 * T, 2.6 * T, a); R(x, y, 4, 1, '#f5f5f5'); P(x + 4, y, '#9aa5b1'); });
    if (k < 0.42) deer(8 * T, 2 * T, true);
    else if (k < 0.56) deerDown(8 * T, 2 * T);
  }

  // ---------- 홉스 섬 ----------
  function buildHobbes() {
    hut();
    field();
    if (has('wall1') && !hidden('wall1')) when('wall1', () => wallTiles(4, 6));
    when('wall2', () => wallTiles(7, 8));
    when('raiders', () => { [[6, 1], [7, 1.2], [8, 1]].forEach(([x, y], i) => chara(x * T, y * T, { look: THIEF, dir: 'down', spear: 1 })); });
    when('raided', () => bigFire(7, 5));
    when('fire', () => bigFire(8, 4));
    when('chaos', () => bigFire(1, 5));
    when('field-lost', () => { if (!has('thief')) chara(7 * T, 4 * T, { look: THIEF, dir: 'left', spear: 1 }); });
    when('thief', () => chara(7 * T, 4 * T, { look: THIEF, dir: 'left', bag: 1 }));
    when('stranger', () => chara(1.3 * T, 4 * T, { look: STR, dir: 'right' }));
    when('neighbor', () => chara(5 * T, 3 * T, { look: NB, dir: 'left', bow: 1 }));
    when('deer', () => deer(8 * T, 2 * T, true));
    when('betrayed', () => chara(9.4 * T, 5.6 * T, { look: NB, dir: 'right', meat: 1 }));
    when('shared-meat', () => campfire(5, 2, 1));
    when('rabbit', () => rabbit(1 * T, 4.4 * T));
    when('weapons-down', () => weaponPile(2, 5));
    when('scroll', () => table(5, 5, has('signed')));
    when('crowd', () => crowdAt({ spear: has('watch'), raise: has('chaos') }));
    when('taxman', () => chara(5 * T, 4 * T, { look: TAX, dir: 'left', bag: 1 }));
    when('agitator', () => {
      crate(5, 5); chara(5 * T, 4.6 * T, { look: AGI, dir: 'down', raise: tick(300) % 2 });
      FOLLOW.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[i], dir: 'up', raise: i % 2 === 0 && tick(300) % 2 }));
    });
    when('workers', () => {
      chara(5 * T, 3 * T, { look: VILL[6], dir: 'up', stone: 1 }); chara(6 * T, 3 * T, { look: VILL[7], dir: 'up', stone: 1 });
      chara(7 * T, 3.4 * T, { look: TAX, dir: 'left' });
    });
    when('soldiers', () => { chara(5 * T, 4 * T, { look: SOL, dir: 'left', spear: 1 }); chara(6 * T, 4 * T, { look: SOL, dir: 'left', spear: 1 }); });
    // 나
    if (!hidden('me') && !has('fled')) {
      const sit = has('captured') || has('tired');
      chara(4 * T, 4 * T, {
        look: ME, dir: has('stranger') ? 'left' : sit ? 'down' : 'right', sit, rope: has('captured'),
        spear: has('lookout') || has('watch'), torch: has('lookout') && !has('leviathan')
      });
    }
    // 지금 말하는 사람 말풍선
    if (!act) {
      const sp = scene.show[0];
      const spot = { stranger: [1.3, 4], neighbor: [5, 3], crowd: [5, 6], taxman: [5, 4], agitator: [5, 4.6], workers: [7, 3.4], soldiers: [5, 4] }[sp];
      if (spot) emo(spot[0] * T, spot[1] * T, '...');
    }
  }

  // ---------- 그리기 ----------
  function draw() {
    layer = []; lights = []; emotes = []; marks = []; curA = 1;
    const map = MAPS[scene.island] || MAPS.hobbes;
    drawGround(map);
    drawTrees(map);
    if (scene.island === 'hobbes' && has('leviathan')) { curA = alpha('leviathan'); leviathan(); curA = 1; }
    buildHobbes();
    if (act) act.def.draw(actK());
    layer.sort((a, b) => a.y - b.y).forEach(it => { ctx.globalAlpha = it.a; it.draw(); });
    ctx.globalAlpha = 1;
    // 밤·새벽 색, 위험할수록 붉게
    const dawn = has('leviathan');
    ctx.fillStyle = dawn ? 'rgba(255,150,90,0.16)' : 'rgba(18,24,78,0.5)';
    ctx.fillRect(0, 0, W, H);
    if (scene.gauge >= 60) { ctx.fillStyle = `rgba(170,20,30,${Math.min(0.28, (scene.gauge - 60) / 40 * 0.28)})`; ctx.fillRect(0, 0, W, H); }
    lights.forEach(l => { ctx.globalAlpha = l.a; l.draw(); });
    ctx.globalAlpha = 1;
    emotes.forEach(drawEmote);
    marks.forEach(m => { if (!emotes.some(e => Math.abs(e.x - m.x) < 6 && Math.abs(e.y - m.y) < 8)) drawMark(m); });
    if (act && act.cb && actK() >= 1) { const cb = act.cb; act.cb = null; setTimeout(cb, 250); }
  }
  function loop(now) {
    if (!running) return;
    t = now || 0;
    if (ctx) draw();
    requestAnimationFrame(loop);
  }

  return {
    // 이 방식으로 그린 섬인지
    has(island) { return !!MAPS[island]; },
    mount(canvas) {
      canvas.width = W; canvas.height = H;
      ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      if (!running) { running = true; requestAnimationFrame(loop); }
    },
    set(next, instant) {
      const now = performance.now();
      if (act && (instant || next.island !== scene.island || (next.show || []).join() !== scene.show.join())) act = null;
      const keys = [...(next.flags || []), ...(next.show || [])];
      if (instant || next.island !== scene.island) born = {};
      else keys.forEach(k => { if (!scene.flags.includes(k) && !scene.show.includes(k) && !born[k]) born[k] = now; });
      Object.keys(born).forEach(k => { if (!keys.includes(k)) delete born[k]; });
      scene = Object.assign({}, scene, next);
    },
    play(name, cb) {
      const def = ACTS[name];
      if (!def || !ctx) { act = null; cb(); return; }
      act = { def, start: performance.now(), cb };
    }
  };
})();
