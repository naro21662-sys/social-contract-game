// 위에서 내려다보는 RPG 지도 장면 (지금은 홉스 섬)
// 위쪽 하늘 띠(32점) + 가로 10칸 × 세로 8칸 지도, 한 칸은 16점.
// 학생은 지도를 누르거나 방향키로 걸어 다니며 ❗ 표시가 뜬 사람을 찾아가 대화(카드)를 한다. 화면에서는 크게 확대해서 보여 준다.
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
    if (o.hurt) { R(px + 3, y + 3, 10, 2, '#f8f9fa'); if (o.dir !== 'up') P(ax(10), y + 3, '#e03131'); }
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

  // ---------- 홉스 섬: 인물 자리와 찾아갈 곳 (칸 단위) ----------
  const CROWD = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6]];
  const FOLLOW = [[4, 6], [5, 6], [6, 6], [7, 6]];
  const SOLDIERS = [[2.5, 5.2], [3.5, 5.2]];
  const WORKERS = [[4, 2.4], [5, 2.4]];
  function crowdAt(o = {}) {
    CROWD.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[i], dir: 'up', spear: o.spear && i % 2 === 1, raise: o.raise && i % 2 === 0 }));
  }
  const crowdEmo = (g) => CROWD.forEach(([x, y], i) => { const e = g(i); if (e) emo(x * T, y * T, e); });
  // npc: ❗ 가 뜨는 곳, stand: 대화할 때 내가 서는 곳, face: 그때 바라보는 방향
  const SPOTS = {
    h1: { npc: [1.3, 4], stand: [3, 4], face: 'left' },
    h2: { npc: [5, 3], stand: [4, 3], face: 'right' },
    h3: { npc: [7, 1.2], stand: [7, 2.6], face: 'up' },
    h4: { npc: [7, 4], stand: [5.5, 4], face: 'right' },
    h5: { npc: [2.3, 3.2], stand: [2.3, 4.3], face: 'down' },
    h6: { npc: [4.5, 6], stand: [5, 5], face: 'down' },
    h7: { npc: [5, 5], stand: [5, 4], face: 'down' },
    h8: { npc: [4.5, 6], stand: [5, 5], face: 'down' },
    h9: { npc: [8, 3], stand: [7, 3], face: 'right' },
    h10: { npc: [5, 4.6], stand: [3.8, 4.6], face: 'right' },
    h11: { npc: [6, 3], stand: [5.2, 3.6], face: 'right' },
    h12: { npc: [3, 5.2], stand: [3, 4.2], face: 'down' }
  };
  const SPAWN = { hobbes: [7, 6] };

  // ---------- 선택 동작 ----------
  // dur: 길이(ms), hide: 동작 중 기본 장면에서 감출 인물, me: 내 움직임(끝 위치가 다음 카드의 내 자리),
  // end: 끝 위치를 따로 정할 때, early: 동작 도중 미리 나타나는 섬 변화
  const ACTS = {
    'h1-give': { dur: 3600, hide: ['me', 'stranger'], me: [[0, 3, 4, 'left'], [0.22, 2.4, 4, 'left'], [0.7, 2.4, 4, 'left'], [0.95, 3, 4, 'left']], draw(k, M) {
      const S = at(k, [[0, 1.3, 4, 'right'], [0.4, 1.3, 4], [0.47, 2, 3.5, 'up'], [0.63, 2, 3.5, 'up'], [0.7, 2, 4.6], [1, -1, 5.5]]);
      if (k > 0.45 && k < 0.66) add(T + 47, () => R(T + 20, T + 35, 8, 12, '#120c08'));
      ch(S, STR, { meat: k > 0.36 });
      ch(M, ME, { meat: k < 0.28 });
      fly(seg(k, 0.28, 0.36), [M.x + 1, M.y + 8], [S.x + 11, S.y + 8], 'meat');
      if (k > 0.47 && k < 0.66) emo(S.x, S.y, '?');
      if (k > 0.66) emo(M.x, M.y, '...');
    } },
    'h1-lock': { dur: 3200, hide: ['me', 'stranger'], me: [[0, 3, 4, 'left'], [0.15, 2.4, 4.2], [0.3, 2.3, 3.3, 'up']], end: [2.3, 4.2], draw(k, M) {
      if (k < 0.3) ch(M, ME);
      if (k > 0.3) add(T + 47, () => { R(T + 17, T + 40, 14, 2, '#3a2414'); R(T + 36, T + 37, 7, 5, '#283040'); });
      const knock = k > 0.35 && k < 0.78;
      const S = at(k, [[0, 1.3, 4, 'right'], [0.8, 1.3, 4, 'right'], [1, -1, 5]]);
      ch({ x: S.x + shake(knock), y: S.y, walk: S.walk, dir: S.dir }, STR, { raise: knock && tick(150) % 2 });
      if (knock) emo(S.x, S.y, '!');
    } },
    'h2-betray': { dur: 4200, hide: ['me', 'neighbor', 'deer'], me: [[0, 4, 3, 'right'], [0.28, 6, 3, 'right']], draw(k, M) {
      hunt(k);
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 7, 3, 'right'], [0.5, 7, 3, 'right'], [0.56, 7.8, 2.4], [0.9, 10.5, 5.6]]);
      ch(N, NB, { bow: 1, meat: k > 0.55 });
      ch(M, ME);
      if (k > 0.6) emo(M.x, M.y, '!');
      if (k > 0.62 && k < 0.85) emo(N.x, N.y, 'note');
    } },
    'h2-share': { dur: 4400, hide: ['me', 'neighbor', 'deer'], me: [[0, 4, 3, 'right'], [0.28, 6, 3, 'right'], [0.56, 6, 3, 'right'], [0.85, 4, 2, 'right']], draw(k, M) {
      hunt(k);
      const sit = k > 0.86;
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 7, 3, 'right'], [0.5, 7, 3, 'right'], [0.56, 7.8, 2.4], [0.85, 6, 2, 'left']]);
      if (k > 0.7) campfire(5, 2, sit);
      ch(N, NB, { bow: !sit, meat: k > 0.55 && !sit, sit });
      ch(M, ME, { sit });
      if (sit) { emo(M.x, M.y + 3, 'heart'); emo(N.x, N.y + 3, 'heart'); }
    } },
    'h2-alone': { dur: 3400, hide: ['me', 'neighbor', 'deer'], me: [[0, 4, 3, 'right'], [0.3, 4, 3, 'left'], [0.7, 2.4, 4.4, 'left']], draw(k, M) {
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 5, 3, 'left'], [0.7, 10.5, 3]]);
      ch(N, NB, { bow: 1 });
      if (k < 0.25) emo(N.x, N.y, '?');
      const D = at(k, [[0, 8, 2], [0.3, 8, 2], [0.55, 10.5, 1]]);
      deer(D.x, D.y, false);
      const B = at(k, [[0, 3, 5.6], [0.45, 3, 5.6], [0.72, 1.6, 4.6]]);
      if (k < 0.78) rabbit(B.x, B.y);
      ch(M, ME);
      if (k > 0.8) emo(M.x, M.y, 'ok');
    } },
    'h3-relax': { dur: 4000, hide: ['me'], me: [[0, 7, 2.6, 'down']], draw(k, M) {
      const awake = k > 0.7;
      ch(M, ME, { sit: !awake });
      if (!awake && k > 0.05) emo(M.x, M.y + 3, 'z');
      const X = at(k, [[0, 10.5, 5], [0.15, 10.5, 5], [0.42, 8, 5, 'left'], [0.54, 8, 5, 'left'], [0.82, 10.5, 5.5]]);
      ch(X, THIEF, { torch: k < 0.5, spear: 1 });
      if (k > 0.48) bigFire(7, 5);
      if (awake) emo(M.x, M.y, '!');
    } },
    'h3-watch': { dur: 3400, hide: ['me'], me: [[0, 7, 2.6, 'up'], [0.15, 6, 3], [0.2, 6, 3, 'up'], [0.45, 8.4, 3], [0.55, 8.4, 3, 'up'], [0.75, 6, 3], [0.95, 7, 2.6, 'up']], draw(k, M) {
      const armed = k > 0.18;
      ch(M, ME, { spear: armed, torch: armed });
      if (k > 0.3 && k < 0.85) emo(7 * T, 1.2 * T, '!');
    } },
    'h4-fight': { dur: 3800, hide: ['me', 'thief'], me: [[0, 5.5, 4, 'right'], [0.35, 6.2, 4, 'right'], [0.65, 6.2, 4, 'right'], [1, 5.5, 4, 'left']], draw(k, M) {
      const fight = k > 0.35 && k < 0.65, s = shake(fight);
      const Th = at(k, [[0, 7, 4, 'left'], [0.65, 7, 4, 'left'], [0.85, 10.5, 4.5]]);
      ch({ x: Th.x - s, y: Th.y, walk: Th.walk, dir: Th.dir }, THIEF, { bag: k < 0.65, raise: k > 0.7 });
      ch({ x: M.x + s, y: M.y, walk: M.walk, dir: M.dir }, ME, { club: k < 0.7 });
      if (fight) light(() => { const f = tick(80) % 2; [[0, 0], [3, -3], [-3, -2], [2, 3]].forEach(([dx, dy], i) => { if ((i + f) % 2) R(7 * T - 2 + dx, 4 * T + 6 + dy, 2, 2, '#ffd166'); }); });
      if (k > 0.68) emo(Th.x, Th.y, '!');
      if (k > 0.66) item(6.8 * T, 4.6 * T, 'bag');
    } },
    'h4-retreat': { dur: 3200, hide: ['me', 'thief'], me: [[0, 5.5, 4, 'right'], [0.35, 4.5, 4.4, 'right']], draw(k, M) {
      ch(M, ME);
      if (k > 0.4) emo(M.x, M.y, '...');
      const Th = at(k, [[0, 7, 4, 'left'], [0.35, 7, 4, 'left'], [0.7, 7.4, 4.3, 'left']]);
      ch(Th, THIEF, { spear: k > 0.7, bag: k <= 0.7 });
      if (k > 0.72 && k < 0.95) emo(Th.x, Th.y, 'note');
    } },
    'h5-alone': { dur: 3000, hide: ['me'], me: [[0, 2.3, 4.3, 'down']], draw(k, M) {
      ch(M, ME, { sit: 1 });
      emo(M.x, M.y + 3, '...');
      if (k > 0.3) {
        bigFire(8.6, 1);
        ch(at(k, [[0.3, 7, 2], [1, 9.6, 2.2]]), THIEF, { spear: 1 });
        emo(8 * T, 0.6 * T, '!');
      }
    } },
    'h5-power': { dur: 3400, hide: ['me'], me: [[0, 2.3, 4.3, 'down']], draw(k, M) {
      ch(M, ME, { sit: k < 0.2 });
      if (k > 0.3) emo(M.x, M.y, 'crown');
      if (k > 0.55) { ch(at(k, [[0.55, 10.5, 2], [0.75, 8, 2, 'left']]), VILL[1]); if (k > 0.75) emo(8 * T, 2 * T, 'crown'); }
      if (k > 0.65) { ch(at(k, [[0.65, 10.5, 5], [0.85, 8.8, 5, 'left']]), VILL[2]); if (k > 0.85) emo(8.8 * T, 5 * T, 'crown'); }
    } },
    'h6-watch': { dur: 3200, hide: ['me'], me: [[0, 5, 5, 'down']], draw(k, M) {
      ch(M, ME, { spear: k > 0.2 });
      if (k > 0.25) crowdEmo(i => (tick(250) + i) % 3 === 0 ? (i % 2 ? '!' : 'x') : null);
    } },
    'h6-lay': { dur: 3600, hide: ['me'], me: [[0, 5, 5, 'down'], [0.28, 2.8, 5, 'left'], [0.5, 2.8, 5, 'left'], [0.78, 5, 5, 'down']], draw(k, M) {
      ch(M, ME, { spear: k < 0.38 });
      CROWD.forEach(([x, y], i) => fly(seg(k, 0.38 + i * 0.05, 0.5 + i * 0.05), [x * T + 6, y * T + 4], [2 * T + 4, 5 * T + 8], 'stone'));
      if (k > 0.85) crowdEmo(i => i % 3 === 0 ? 'z' : null);
    } },
    'h7-part': { dur: 3400, hide: ['me'], me: [[0, 5, 4, 'down'], [0.3, 5, 4.3, 'down'], [0.55, 5, 4.3, 'down'], [0.85, 5, 4, 'down']], draw(k, M) {
      ch(M, ME, { paper: k > 0.4 && k < 0.85 });
      if (k > 0.4) add(5 * T + 15, () => R(5 * T + 9, 5 * T + 3, 3, 3, '#7a5030'));
      if (k > 0.6) crowdEmo(i => i % 2 ? '!' : 'x');
    } },
    'h7-all': { dur: 3800, hide: ['me'], me: [[0, 5, 4, 'down'], [0.28, 5, 4.3, 'down'], [0.6, 5, 4.3, 'down'], [0.85, 5, 4, 'down']], draw(k, M) {
      ch(M, ME);
      const w = Math.floor(seg(k, 0.3, 0.6) * 6);
      if (w) add(5 * T + 15, () => { R(5 * T + 5, 5 * T + 4, w, 1, '#3a2a1a'); R(5 * T + 5, 5 * T + 6, Math.max(0, w - 2), 1, '#3a2a1a'); });
      crowdEmo(i => k > 0.55 + i * 0.04 ? 'ok' : null);
      if (k > 0.9) add(5 * T + 15, () => R(5 * T + 9, 5 * T + 6, 2, 2, '#c1121f'));
    } },
    'h8-all': { dur: 3400, hide: ['me'], me: [[0, 5, 5, 'down']], draw(k, M) {
      ch(M, ME);
      if (k > 0.5) emo(M.x, M.y, '?');
      if (k > 0.1) crowdEmo(i => (tick(200) + i) % 2 ? ['!', '?', 'x'][i % 3] : null);
      if (k > 0.6) bigFire(1, 5);
    } },
    'h8-one': { dur: 5000, hide: ['me'], me: [[0, 5, 5, 'up']], early: { at: 0.4, flags: ['leviathan'] }, draw(k, M) {
      ch(M, ME);
      CROWD.concat([[5, 5]]).forEach(([x, y], i) => {
        const q = seg(k, 0.05 + i * 0.03, 0.45 + i * 0.03);
        if (q > 0 && q < 1) light(() => { R(L(x * T + 7, 80, q), L(y * T + 4, -12, q), 2, 2, '#e8eeff'); });
      });
      if (k > 0.6) emo(M.x, M.y, '!');
    } },
    'h9-refuse': { dur: 3200, hide: ['me', 'taxman'], me: [[0, 7, 3, 'right']], draw(k, M) {
      ch(M, ME);
      if (k < 0.5) emo(M.x, M.y, 'x');
      const X = at(k, [[0, 8, 3, 'left'], [0.5, 8, 3, 'left'], [1, 10.5, 3]]);
      ch(X, TAX, { bag: 1 });
      if (k > 0.25 && k < 0.5) emo(X.x, X.y, '!');
      if (k > 0.55) { item(4.4 * T, 1.6 * T, 'stone'); item(5 * T, 1.6 * T, 'stone'); item(4.7 * T, 1.3 * T, 'stone'); emo(4.6 * T, 1.4 * T, 'x'); }
    } },
    'h9-pay': { dur: 3600, hide: ['me', 'taxman'], me: [[0, 7, 3, 'right']], early: { at: 0.55, flags: ['wall1'] }, draw(k, M) {
      ch(M, ME);
      const X = at(k, [[0, 8, 3, 'left'], [0.5, 8, 3, 'left'], [0.9, 10.5, 3]]);
      ch(X, TAX, { bag: 1 });
      fly(seg(k, 0.27, 0.42), [M.x + 10, M.y + 8], [8 * T + 2, 3 * T + 9], 'coin');
      if (k > 0.42 && k < 0.6) emo(X.x, X.y, 'ok');
      if (k > 0.6) emo(M.x, M.y, 'ok');
    } },
    'h10-join': { dur: 3400, hide: ['me'], me: [[0, 3.8, 4.6, 'right'], [0.35, 4, 5.3, 'right']], draw(k, M) {
      ch(M, ME, { raise: k > 0.35 && tick(200) % 2 });
      if (k > 0.35) emo(M.x, M.y, '!');
      if (k > 0.5) bigFire(7, 5);
      if (k > 0.65) { bigFire(2, 6); bigFire(8.6, 3); }
    } },
    'h10-refuse': { dur: 3400, hide: ['me', 'agitator'], me: [[0, 3.8, 4.6, 'right'], [0.3, 3.8, 4.6, 'left'], [0.6, 2.8, 4.3, 'left']], draw(k, M) {
      ch(M, ME);
      if (k < 0.5) emo(M.x, M.y, 'x');
      if (k > 0.6) emo(M.x, M.y, 'ok');
      if (k < 0.5) crate(5, 5);
      const A = at(k, [[0, 5, 4.6, 'down'], [0.4, 5, 4.6, 'down'], [0.5, 5.6, 5.4], [0.95, 10.5, 5.6]]);
      ch(A, AGI, { raise: k < 0.4 && tick(200) % 2 });
      FOLLOW.forEach(([x, y], i) => ch(at(k, [[0, x, y, 'up'], [0.45 + i * 0.05, x, y, 'up'], [1, x + 7, y]]), VILL[i]));
    } },
    'h11-refuse': { dur: 3400, hide: ['me', 'workers'], me: [[0, 5.2, 3.6, 'right']], draw(k, M) {
      ch(M, ME);
      if (k < 0.6) emo(M.x, M.y, 'x');
      WORKERS.forEach(([x, y], i) => {
        ch(at(k, [[0, x, y, 'up'], [0.3, x, y, 'down'], [0.85, -1 - i, y + 1]]), VILL[6 + i], { stone: k < 0.3 });
        if (k > 0.3) item(x * T + 4, y * T + 10, 'stone');
      });
      ch(still(6, 3, 'left'), TAX, { raise: k > 0.4 && tick(200) % 2 });
      if (k > 0.4) emo(6 * T, 3 * T, '!');
      if (k > 0.55) add(T + 16, () => { R(5 * T + 2, T + 4, 12, 11, '#2a2f3a'); R(5 * T + 4, T + 2, 8, 2, '#2a2f3a'); });
    } },
    'h11-obey': { dur: 3800, hide: ['me', 'workers'], me: [[0, 5.2, 3.6, 'right'], [0.35, 7.2, 2.3, 'up'], [0.5, 7.2, 2.3, 'up'], [0.8, 5.2, 3.6, 'right']], early: { at: 0.5, flags: ['wall2'] }, draw(k, M) {
      ch(M, ME, { stone: k < 0.45 });
      WORKERS.forEach(([x, y], i) => ch(at(k, [[0, x, y, 'up'], [0.35, 7.8 + i * 0.8, 2.3, 'up'], [0.5, 7.8 + i * 0.8, 2.3, 'up'], [0.8, x, y, 'up']]), VILL[6 + i], { stone: k < 0.45 }));
      ch(still(6, 3, 'left'), TAX);
      if (k > 0.5) emo(6 * T, 3 * T, 'ok');
    } },
    'h12-obey': { dur: 3400, hide: ['me', 'soldiers'], me: [[0, 3, 4.2, 'down']], draw(k, M) {
      const sit = k > 0.55;
      ch(M, ME, { sit, rope: sit });
      ch(at(k, [[0, 2.5, 5.2, 'up'], [0.45, 2, 4.2, 'right']]), SOL, { spear: 1 });
      ch(at(k, [[0, 3.5, 5.2, 'up'], [0.45, 4, 4.2, 'left']]), SOL, { spear: 1 });
      if (k > 0.6) emo(M.x, M.y + 3, k > 0.85 ? '?' : '...');
    } },
    'h12-flee': { dur: 3200, hide: ['me', 'soldiers'], me: [[0, 3, 4.2, 'down'], [0.15, 3, 4.2, 'down'], [0.8, 10.5, 3.6]], draw(k, M) {
      ch(M, ME);
      if (k < 0.15) emo(M.x, M.y, '!');
      const S1 = at(k, [[0, 2.5, 5.2, 'up'], [0.2, 2.5, 5.2, 'up'], [0.7, 7, 4.4, 'right']]);
      const S2 = at(k, [[0, 3.5, 5.2, 'up'], [0.24, 3.5, 5.2, 'up'], [0.7, 7.6, 5.2, 'right']]);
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

  // ---------- 홉스 섬 장면 ----------
  function buildHobbes() {
    hut();
    field();
    when('wall1', () => wallTiles(4, 6));
    when('wall2', () => wallTiles(7, 8));
    when('raiders', () => { [[6, 1], [7, 1.2], [8, 1]].forEach(([x, y]) => chara(x * T, y * T, { look: THIEF, dir: 'down', spear: 1 })); });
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
    when('taxman', () => chara(8 * T, 3 * T, { look: TAX, dir: 'left', bag: 1 }));
    when('agitator', () => {
      crate(5, 5); chara(5 * T, 4.6 * T, { look: AGI, dir: 'down', raise: tick(300) % 2 });
      FOLLOW.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[i], dir: 'up', raise: i % 2 === 0 && tick(300) % 2 }));
    });
    when('workers', () => {
      WORKERS.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[6 + i], dir: 'up', stone: 1 }));
      chara(6 * T, 3 * T, { look: TAX, dir: 'left' });
    });
    when('soldiers', () => SOLDIERS.forEach(([x, y]) => chara(x * T, y * T, { look: SOL, dir: 'up', spear: 1 })));
  }

  // ---------- 걸어 다니기 ----------
  // 플레이어 위치(점 단위, 16×16 인물의 왼쪽 위), 가는 길, 누르고 있는 방향
  const me = { x: 7 * T, y: 6 * T, dir: 'up', walk: false, path: [], hold: null };
  let mode = 'idle';      // idle: 멈춤, explore: 찾아가는 중, approach: 대화 자리로 가는 중, talk: 대화 중
  let target = null;      // { npc, stand, face, cb }
  let lastT = 0;
  const SPEED = 64;       // 1초에 4칸
  function blocked(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    const ch = (MAPS[scene.island] || MAPS.hobbes)[ty][tx];
    if (ch === 'T' || ch === 'w' || ch === 'r') return true;
    if (scene.island === 'hobbes') {
      if (tx >= 1 && tx <= 3 && ty >= 1 && ty <= 3) return true;       // 오두막
      if (ty === 1 && tx >= 4 && tx <= 6 && has('wall1')) return true;
      if (ty === 1 && tx >= 7 && tx <= 8 && has('wall2')) return true;
    }
    return false;
  }
  const tileOf = (x, y) => [Math.round(x / T), Math.round(y / T)];
  function findPath(tx, ty) {           // 칸 단위 너비 우선 탐색
    const [sx, sy] = tileOf(me.x, me.y);
    if (blocked(tx, ty)) {             // 못 가는 칸을 누르면 가장 가까운 갈 수 있는 칸으로
      let best = null, bd = 1e9;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (blocked(x, y)) continue;
        const d = (x - tx) ** 2 + (y - ty) ** 2;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (!best) return [];
      [tx, ty] = best;
    }
    const prev = {}, key = (x, y) => x + ',' + y, q = [[sx, sy]];
    prev[key(sx, sy)] = null;
    while (q.length) {
      const [x, y] = q.shift();
      if (x === tx && y === ty) break;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (k in prev || blocked(nx, ny)) return;
        prev[k] = [x, y]; q.push([nx, ny]);
      });
    }
    if (!(key(tx, ty) in prev)) return [];
    const path = [];
    for (let c = [tx, ty]; c; c = prev[key(c[0], c[1])]) path.unshift([c[0] * T, c[1] * T]);
    path.shift();
    return path;
  }
  function stepTo(px, py, dist) {
    const dx = px - me.x, dy = py - me.y, d = Math.hypot(dx, dy);
    if (d <= dist) { me.x = px; me.y = py; return true; }
    me.x += dx / d * dist; me.y += dy / d * dist;
    me.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    return false;
  }
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function update(dt) {
    me.walk = false;
    if (mode !== 'explore' && mode !== 'approach') return;
    const dist = SPEED * dt;
    if (mode === 'explore' && me.hold) {
      me.path = [];
      const [dx, dy] = DIRS[me.hold];
      me.dir = me.hold;
      const nx = me.x + dx * dist, ny = me.y + dy * dist;
      // 발밑 기준으로 막힌 칸인지 확인
      const fx = Math.floor((nx + 8 + dx * 5) / T), fy = Math.floor((ny + 12 + dy * 3) / T);
      if (!blocked(fx, fy)) { me.x = nx; me.y = ny; me.walk = true; }
    } else if (me.path.length) {
      if (stepTo(me.path[0][0], me.path[0][1], dist)) me.path.shift();
      me.walk = true;
    }
    if (!target) return;
    if (mode === 'explore') {
      const [nx, ny] = target.npc, [sx, sy] = target.stand;
      const dN = Math.hypot(me.x - nx * T, me.y - ny * T), dS = Math.hypot(me.x - sx * T, me.y - sy * T);
      if (dN < 1.7 * T || dS < 0.7 * T) { mode = 'approach'; me.hold = null; me.path = [[sx * T, sy * T]]; }
    } else if (mode === 'approach' && !me.path.length) {
      me.dir = target.face; mode = 'talk';
      const cb = target.cb; setTimeout(cb, 200);
    }
  }
  function drawMe() {
    if (hidden('me') || has('fled')) return;
    const sit = has('captured');
    chara(me.x, me.y, { look: ME, dir: sit ? 'down' : me.dir, walk: me.walk, sit, rope: sit,
      spear: has('lookout') || has('watch'), torch: has('lookout') && !has('leviathan'), hurt: (scene.gauge || 0) >= 70 });
  }
  // 하트가 줄거나 늘 때 캐릭터 머리 위로 하트가 떠오른다 (하트 1칸 = 게이지 10)
  let pop = null;
  function drawPop() {
    if (!pop) return;
    const t = (performance.now() - pop.t) / 1600;
    if (t >= 1) { pop = null; return; }
    const n = Math.min(3, Math.ceil(Math.abs(pop.d) / 10)), gain = pop.d < 0;
    const x0 = Math.round(me.x + 8 - n * 3.5), y0 = Math.round(me.y - 10 - t * 12);
    ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
    for (let i = 0; i < n; i++) GLYPH.heart.forEach((row, j) => [...row].forEach((c, k) => {
      if (c !== '#') return;
      const crack = !gain && (k === 2 && j % 2 === 0 || k === 3 && j % 2 === 1);
      P(x0 + i * 7 + k, y0 + j, crack ? 'rgba(0,0,0,0)' : gain ? '#e03131' : '#5c5f66');
    }));
    ctx.globalAlpha = 1;
  }

  // ---------- 하늘과 리바이어던 ----------
  const SKY = 32;   // 지도 위 하늘 띠 높이(점)
  function drawSky() {
    const dawn = has('leviathan');
    const top = dawn ? [44, 62, 112] : [14, 18, 44], bot = dawn ? [240, 160, 122] : [52, 46, 92];
    for (let y = 0; y < SKY + 8; y++) {
      const k = y / (SKY + 8);
      ctx.fillStyle = 'rgb(' + top.map((v, i) => Math.round(v + (bot[i] - v) * k)).join(',') + ')';
      ctx.fillRect(0, y, W, 1);
    }
    if (!dawn) {
      [[8, 5], [22, 12], [40, 3], [58, 9], [96, 7], [112, 15], [146, 4], [152, 18], [30, 20], [86, 18], [120, 4]].forEach(([x, y], i) => P(x, y, (tick(600) + i) % 4 ? '#e8ecff' : '#6670a0'));
      for (let dy = -5; dy <= 5; dy++) { const w = Math.round(Math.sqrt(25 - dy * dy)) * 2 + 1; R(134 - (w >> 1), 10 + dy, w, 1, '#f3efd2'); }
    } else {
      for (let dy = -5; dy <= 5; dy++) { const w = Math.round(Math.sqrt(25 - dy * dy)) * 2 + 1; R(136 - (w >> 1), 24 + dy, w, 1, '#ffd166'); }
    }
    // 먼 산
    ctx.fillStyle = dawn ? '#5b5f86' : '#1f2747';
    for (let x = 0; x < W; x++) { const h = Math.round(Math.sin(x / 15) * 3 + Math.sin(x / 6) * 1.5); ctx.fillRect(x, SKY - 4 - h, 1, 12); }
  }
  let giantImg = null;
  function giant() {          // 원전 표지처럼: 작은 사람들로 이루어진 몸, 칼과 지팡이를 든 거대한 왕 (96×50)
    if (giantImg) return giantImg;
    const w = 96, h = 50, c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
    const g = c.getContext('2d');
    const r = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x + 1, y + 1, ww, hh); };
    const cx = 48;
    // 몸통과 팔 (사람 무늬)
    const body = [];
    for (let y = 22; y < h; y++) { const hw = 13 + Math.floor((y - 22) * 0.55); body.push([cx - hw, y, hw * 2 + 1]); }
    for (let i = 0; i < 16; i++) { body.push([cx + 10 + i, 28 - i, 6]); body.push([cx - 16 - i, 28 - Math.floor(i * 0.8), 6]); }
    body.forEach(([x, y, ww]) => r(x, y, ww, 1, '#2e3a58'));
    for (let y = 8; y < h; y += 4) for (let x = 0; x < w; x += 3) {
      const ox = x + ((y / 4) % 2) * 1.5;
      const inBody = body.some(([bx, by, bw]) => by === y && ox >= bx && ox < bx + bw - 1);
      if (!inBody) continue;
      r(ox, y, 1, 1, '#e8c39e');
      r(ox, y + 1, 1, 2, ['#7f93c0', '#a3b3d6', '#6377a3'][(x + y) % 3]);
    }
    // 칼 (오른손)
    r(cx + 27, 0, 3, 13, '#dfe6ee'); r(cx + 28, 0, 1, 13, '#ffffff'); r(cx + 24, 13, 9, 2, '#c9a227'); r(cx + 27, 15, 3, 3, '#8b5a2b');
    // 지팡이 (왼손)
    r(cx - 33, 2, 2, 30, '#a0703c'); r(cx - 36, 0, 5, 2, '#c9a227'); r(cx - 37, 2, 2, 3, '#c9a227'); r(cx - 35, 4, 2, 1, '#c9a227');
    // 손
    r(cx + 25, 12, 4, 4, '#f2c79b'); r(cx - 34, 12, 4, 4, '#f2c79b');
    // 머리, 머리카락, 수염
    for (let dy = -9; dy <= 9; dy++) { const hw = Math.round(Math.sqrt(81 - dy * dy)); r(cx - hw, 14 + dy, hw * 2 + 1, 1, '#f2c79b'); }
    r(cx - 9, 8, 3, 8, '#5a3a22'); r(cx + 7, 8, 3, 8, '#5a3a22');
    r(cx - 6, 17, 13, 6, '#6b4226'); r(cx - 4, 23, 9, 3, '#6b4226'); r(cx - 2, 26, 5, 2, '#6b4226');
    r(cx - 3, 17, 7, 1, '#f2c79b');
    r(cx - 5, 11, 3, 1, '#3a2414'); r(cx + 3, 11, 3, 1, '#3a2414');
    r(cx - 4, 12, 2, 2, '#26222e'); r(cx + 3, 12, 2, 2, '#26222e');
    // 왕관
    r(cx - 9, 2, 19, 4, '#f5c518'); r(cx - 9, 5, 19, 1, '#c9a227');
    [-9, -4, 1, 6].forEach(dx => r(cx + dx, -1, 3, 3, '#f5c518'));
    r(cx - 1, 3, 3, 2, '#e03131'); r(cx - 6, 3, 2, 2, '#2f9e44'); r(cx + 5, 3, 2, 2, '#3b82f6');
    // 외곽선
    const d = g.getImageData(0, 0, w + 2, h + 2), a = (x, y) => (x < 0 || y < 0 || x >= w + 2 || y >= h + 2) ? 0 : d.data[(y * (w + 2) + x) * 4 + 3];
    g.fillStyle = OUT;
    for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) g.fillRect(x, y, 1, 1);
    return (giantImg = c);
  }
  function drawGiant() {
    const q = alpha('leviathan'), rise = Math.round((1 - q) * 40);
    ctx.globalAlpha = Math.min(1, q * 2);
    ctx.drawImage(giant(), 80 - 49, 1 + rise);
    ctx.globalAlpha = 1;
  }

  // ---------- 그리기 ----------
  function draw() {
    layer = []; lights = []; emotes = []; marks = []; curA = 1;
    const map = MAPS[scene.island] || MAPS.hobbes;
    drawSky();
    if (has('leviathan')) drawGiant();
    ctx.save(); ctx.translate(0, SKY);
    drawGround(map);
    drawTrees(map);
    buildHobbes();
    drawMe();
    let k = 0;
    if (act) { k = actK(); act.def.draw(k, at(k, act.def.me)); }
    layer.sort((a, b) => a.y - b.y).forEach(it => { ctx.globalAlpha = it.a; it.draw(); });
    ctx.globalAlpha = 1;
    // 밤·새벽 색
    ctx.fillStyle = has('leviathan') ? 'rgba(255,150,90,0.12)' : 'rgba(18,24,78,0.42)';
    ctx.fillRect(0, 0, W, H);
    lights.forEach(l => { ctx.globalAlpha = l.a; l.draw(); });
    ctx.globalAlpha = 1;
    // 찾아갈 사람 ❗, 대화 중인 사람 …
    if (target && !act) {
      const [nx, ny] = target.npc;
      if (mode === 'explore' || mode === 'approach') emo(nx * T, ny * T - (tick(250) % 2), '!');
      else if (mode === 'talk') emo(nx * T, ny * T, '...');
    }
    emotes.forEach(drawEmote);
    drawPop();
    marks.forEach(m => { if (!emotes.some(e => Math.abs(e.x - m.x) < 6 && Math.abs(e.y - m.y) < 8)) drawMark(m); });
    ctx.restore();
    if (scene.gauge >= 60) { ctx.fillStyle = `rgba(170,20,30,${Math.min(0.26, (scene.gauge - 60) / 40 * 0.26)})`; ctx.fillRect(0, 0, W, H + SKY); }
    if (act && k >= 1 && act.cb) {
      const cb = act.cb; act.cb = null;
      const e = act.def.end || act.def.me[act.def.me.length - 1].slice(1, 3);
      me.x = e[0] * T; me.y = e[1] * T; me.dir = at(1, act.def.me).dir;
      setTimeout(cb, 250);
    }
  }
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, ((now || 0) - lastT) / 1000);
    lastT = now || 0; t = now || 0;
    if (ctx) { update(dt); draw(); }
    requestAnimationFrame(loop);
  }

  return {
    // 이 방식으로 그린 섬인지
    has(island) { return !!MAPS[island]; },
    mount(canvas) {
      canvas.width = W; canvas.height = H + SKY;
      ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      // 지도를 누르면 그곳으로 걸어감
      canvas.addEventListener('pointerdown', e => {
        if (mode !== 'explore') return;
        const r = canvas.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H - SKY;
        me.hold = null;
        // ! 가 뜬 사람 근처를 누르면 그 사람 앞(대화 자리)으로 간다
        if (target && Math.hypot(px - (target.npc[0] + 0.5) * T, py - (target.npc[1] + 0.5) * T) < 1.6 * T) {
          me.path = findPath(Math.round(target.stand[0]), Math.round(target.stand[1]));
        } else me.path = findPath(Math.floor(px / T), Math.floor(py / T));
      });
      if (!running) { running = true; requestAnimationFrame(loop); }
    },
    set(next, instant) {
      const now = performance.now();
      if (act && (instant || next.island !== scene.island || (next.show || []).join() !== scene.show.join())) act = null;
      const keys = [...(next.flags || []), ...(next.show || [])];
      if (instant || next.island !== scene.island) {
        born = {};
        const s = SPAWN[next.island] || [5, 5];
        me.x = s[0] * T; me.y = s[1] * T; me.dir = 'up'; me.path = [];
      } else {
        keys.forEach(k => { if (!scene.flags.includes(k) && !scene.show.includes(k) && !born[k]) born[k] = now; });
        if (next.gauge !== undefined && scene.gauge !== undefined && next.gauge !== scene.gauge) pop = { t: now, d: next.gauge - scene.gauge };
      }
      Object.keys(born).forEach(k => { if (!keys.includes(k)) delete born[k]; });
      scene = Object.assign({}, scene, next);
    },
    // 카드의 인물을 찾아가게 한다. 도착하면 cb
    explore(cardId, cb) {
      const s = SPOTS[cardId];
      if (!s) { mode = 'talk'; target = null; cb(); return; }
      target = Object.assign({ cb }, s);
      me.path = []; me.hold = null;
      mode = 'explore';
    },
    exploring() { return mode === 'explore' || mode === 'approach'; },
    // 방향키 (누르고 있는 동안 이동)
    press(d) { if (mode === 'explore') { me.hold = d; me.path = []; } },
    release(d) { if (me.hold === d) me.hold = null; },
    play(name, cb) {
      const def = ACTS[name];
      mode = 'act';
      if (!def || !ctx) { act = null; cb(); return; }
      act = { def, start: performance.now(), cb };
    },
    debug() { return { x: me.x / T, y: me.y / T, mode, path: me.path.length }; },
    stop() { mode = 'idle'; target = null; me.hold = null; me.path = []; }
  };
})();
