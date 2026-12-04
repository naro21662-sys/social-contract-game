// 도트 그림 섬 장면
// 가로 160 × 세로 90 점짜리 그림판에 그리고, 화면에서는 크게 확대해서 보여 준다.
// 카드의 show(이 카드에 나오는 인물·물건)와 set(선택 후 섬에 남는 변화)에 따라 장면이 바뀐다.
window.Pixel = (function () {
  const W = 160, H = 90;
  let ctx = null;
  let scene = { island: 'hobbes', flags: [], show: [], gauge: 0 };
  let born = {};        // 새로 나타난 것의 등장 시각 (서서히 나타나게)
  let t = 0;            // 시간 (움직임용)
  let running = false;

  // ---------- 기본 도구 ----------
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(x, y, c) { R(x, y, 1, 1, c); }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) {
    const A = hex(a), B = hex(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')';
  }
  function has(k) { return scene.flags.includes(k) || scene.show.includes(k) || early(k); }
  const slow = { leviathan: 1800, wall1: 1200, wall2: 1200 };   // 천천히 나타나는 것 (ms)
  function alpha(k) { return born[k] ? Math.min(1, (performance.now() - born[k]) / (slow[k] || 600)) : 1; }
  // k가 있으면 서서히 나타나게 그린다
  function when(k, fn) {
    if (!has(k) || hidden(k)) return;
    ctx.globalAlpha = alpha(k);
    fn();
    ctx.globalAlpha = 1;
  }
  const frame = () => Math.floor(t / 380) % 2;     // 걷기·숨쉬기
  const flick = () => Math.floor(t / 110) % 3;     // 불꽃

  // ---------- 사람 ----------
  // x: 왼쪽, fy: 발 위치. o: 색과 소품
  function person(x, fy, o = {}) {
    const skin = o.skin || '#f2c79b', shirt = o.shirt || '#4a6fa5', pants = o.pants || '#33344a', hair = o.hair || '#3a2a1a';
    const b = o.still ? 0 : ((frame() + (x & 1)) % 2);   // 살짝 들썩임
    if (o.sit) {
      R(x + 1, fy - 5, 5, 4, shirt); R(x + 1, fy - 1, 6, 1, pants);
      R(x + 2, fy - 8, 3, 3, skin); R(x + 2, fy - 8, 3, 1, hair);
      return;
    }
    if (o.lie) {
      R(x, fy - 3, 3, 3, skin); R(x, fy - 3, 1, 3, hair); R(x + 3, fy - 3, 5, 3, shirt); R(x + 8, fy - 2, 3, 2, pants);
      P(x + 6, fy - 4, '#e63946');
      return;
    }
    // 다리
    if (b) { R(x + 1, fy - 3, 1, 3, pants); R(x + 5, fy - 3, 1, 3, pants); }
    else { R(x + 2, fy - 3, 1, 3, pants); R(x + 4, fy - 3, 1, 3, pants); }
    // 몸
    R(x + 1, fy - 8, 5, 5, shirt);
    if (o.robe) R(x + 1, fy - 4, 5, 3, shirt);
    // 팔
    R(x, fy - 7, 1, 3, skin);
    if (o.raise) R(x + 6, fy - 12 + b, 1, 5, skin); else R(x + 6, fy - 7, 1, 3, skin);
    // 머리
    R(x + 2, fy - 11, 3, 3, skin);
    R(x + 2, fy - 11, 3, 1, hair);
    P(o.left ? x + 2 : x + 4, fy - 10, '#222');
    if (o.hood) { R(x + 1, fy - 12, 5, 2, o.hood); R(x + 1, fy - 10, 1, 3, o.hood); R(x + 5, fy - 10, 1, 3, o.hood); }
    if (o.helmet) { R(x + 1, fy - 12, 5, 2, '#9aa5b1'); P(x + 3, fy - 13, '#9aa5b1'); }
    if (o.hat) { R(x + 1, fy - 12, 5, 1, o.hat); R(x + 2, fy - 14, 3, 2, o.hat); }
    if (o.crown) { R(x + 2, fy - 12, 3, 1, '#f5c518'); P(x + 2, fy - 13, '#f5c518'); P(x + 4, fy - 13, '#f5c518'); P(x + 3, fy - 14, '#f5c518'); }
    if (o.collar) R(x + 2, fy - 8, 3, 1, '#ffffff');
    // 소품
    if (o.spear) { R(x + 7, fy - 15, 1, 15, '#8b5a2b'); R(x + 7, fy - 17, 1, 2, '#d7dee6'); }
    if (o.bow) { P(x + 7, fy - 10, '#8b5a2b'); R(x + 8, fy - 9, 1, 4, '#8b5a2b'); P(x + 7, fy - 5, '#8b5a2b'); R(x + 7, fy - 9, 1, 4, '#e5e5e5'); }
    if (o.torch) { R(x + 7, fy - 12, 1, 6, '#6b4226'); fire(x + 6, fy - 13, 1); }
    if (o.bag) { R(x + 6, fy - 6, 3, 3, '#c9a227'); P(x + 7, fy - 7, '#8b6d1e'); }
    if (o.meat) { R(x + 6, fy - 7, 3, 2, '#a0522d'); P(x + 9, fy - 7, '#f5f5f5'); }
    if (o.stone) R(x + 1, fy - 11, 5, 2, '#9aa5b1');
    if (o.scroll) { R(x + 6, fy - 8, 4, 3, '#f3e5c0'); P(x + 6, fy - 8, '#c9a227'); }
    if (o.hammer) { R(x + 7, fy - 10, 1, 5, '#6b4226'); R(x + 6, fy - 11, 3, 2, '#7d8792'); }
    if (o.club) { R(x + 7, fy - 12, 2, 9, '#6b4226'); }
  }
  function tiny(x, fy, c, o = {}) {   // 멀리 있는 사람
    R(x, fy - 2, 1, 2, '#2a2a35'); R(x + 2, fy - 2, 1, 2, '#2a2a35');
    R(x, fy - 5, 3, 3, c); R(x + 1, fy - 7, 1, 2, '#e8c39e');
    if (o.spear) R(x + 3, fy - 8, 1, 8, '#7a6a5a');
    if (o.raise) R(x + 3, fy - 8, 1, 3, '#e8c39e');
  }
  function crowd(x, fy, n, o = {}) {
    const shirts = ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2', '#f79646', '#4bacc6', '#7f6a5a', '#d4a017'];
    for (let i = 0; i < n; i++) {
      const px = x + i * 9 + (i % 2) * 2, py = fy + (i % 3) * 2;
      person(px, py, { shirt: shirts[i % shirts.length], hair: i % 2 ? '#2b1d12' : '#6b4f2a', raise: o.raise && i % 2 === 0, spear: o.spear && i % 2 === 1, left: i > n / 2 });
    }
  }

  // 지금 카드에서 말하는 인물 위 말풍선 (show 목록의 첫 번째)
  function talk(k, x, y) {
    if (scene.show[0] !== k) return;
    const bob = frame();
    R(x, y - 7 - bob, 9, 5, '#ffffff'); R(x + 1, y - 8 - bob, 7, 1, '#ffffff'); R(x + 1, y - 2 - bob, 7, 1, '#ffffff');
    P(x + 2, y - 1 - bob, '#ffffff');
    [2, 4, 6].forEach(dx => P(x + dx, y - 5 - bob, '#191f28'));
  }
  // 내 캐릭터 위 작은 화살표
  function me(x, y) {
    const bob = frame();
    R(x + 1, y - 4 - bob, 5, 1, '#ffd166'); R(x + 2, y - 3 - bob, 3, 1, '#ffd166'); P(x + 3, y - 2 - bob, '#ffd166');
  }

  // ---------- 자연·건물 ----------
  function sky(top, bottom, horizon = 62) {
    const danger = Math.max(0, (scene.gauge - 20) / 80) * 0.6;   // 문제가 커질수록 붉게
    for (let y = 0; y < horizon; y++) {
      const c = mix(top, bottom, y / horizon);
      ctx.fillStyle = danger ? mixRGB(c, '#6b1424', danger * (0.4 + 0.6 * y / horizon)) : c;
      ctx.fillRect(0, y, W, 1);
    }
  }
  function mixRGB(rgb, b, k) {
    const A = rgb.match(/\d+/g).map(Number), B = hex(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')';
  }
  function hills(y, c, amp, seed) {
    ctx.fillStyle = c;
    for (let x = 0; x < W; x++) {
      const h = Math.round(Math.sin((x + seed) / 17) * amp + Math.sin((x + seed * 3) / 7) * amp * 0.35);
      ctx.fillRect(x, y - h, 1, H);
    }
  }
  function pine(x, base, h, c) {
    for (let i = 0; i < h; i++) { const w = 1 + Math.floor(i * 0.55) * 2; R(x - (w >> 1), base - h + i, w, 1, c); }
    R(x, base, 1, 2, '#2b1d12');
  }
  function bush(x, base, r, c, dots) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy)) * 2 + 1;
      R(x - (w >> 1), base - r + dy, w, 1, c);
    }
    if (dots) dots.forEach(([dx, dy]) => P(x + dx, base - r + dy, dots.color || '#d62828'));
  }
  function roundTree(x, base, c, fruit) {
    R(x, base - 6, 2, 7, '#6b4226');
    bush(x + 1, base - 6, 6, c);
    if (fruit) [[-3, -2], [2, -4], [4, 1], [-1, 2], [1, -1], [-4, 1]].forEach(([dx, dy]) => P(x + 1 + dx, base - 12 + dy + 6, fruit));
  }
  function fire(x, y, small) {
    const f = flick();
    const cols = ['#ffd166', '#f77f00', '#d62828'];
    if (small) { P(x + 1, y, cols[f]); P(x + 1, y - 1, cols[(f + 1) % 3]); return; }
    R(x + 1, y - 2, 4, 3, cols[f]); R(x + 2, y - 4 - f % 2, 2, 2, cols[(f + 1) % 3]); P(x + 3, y - 6 + f, cols[(f + 2) % 3]);
    R(x, y + 1, 6, 1, '#4a3020');
  }
  function smoke(x, y) {
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 5; i++) { const yy = y - i * 3 - (t / 90 % 3); R(x + Math.sin((t / 500) + i) * 2, yy, 3, 2, '#555'); }
    ctx.globalAlpha = 1;
  }
  function stars() {
    [[8, 6], [22, 14], [40, 4], [58, 11], [75, 3], [96, 9], [110, 18], [146, 5], [152, 22], [30, 24], [86, 20], [120, 6]].forEach(([x, y], i) => {
      P(x, y, (Math.floor(t / 600) + i) % 4 ? '#e8ecff' : '#6670a0');
    });
  }
  function moon(x, y) { bush(x, y + 5, 5, '#f3efd2'); P(x - 2, y + 4, '#d9d3b0'); P(x + 1, y + 6, '#d9d3b0'); }
  function sun(x, y) { bush(x, y + 5, 5, '#ffd166'); }
  function cloud(x, y) { R(x, y, 14, 3, '#ffffff'); R(x + 3, y - 2, 7, 2, '#ffffff'); }
  function hut(x, y, o = {}) {      // y: 바닥
    R(x, y - 14, 26, 14, '#6b4226');
    for (let i = 0; i < 3; i++) R(x, y - 12 + i * 4, 26, 1, '#5a361f');
    for (let i = 0; i < 9; i++) R(x - 2 + i * 0.5, y - 14 - i, 30 - i, 1, '#3e2a1e');   // 지붕
    R(x + 4, y - 10, 6, 10, o.open ? '#120c08' : '#8b5a2b');                             // 문
    if (o.locked) R(x + 3, y - 6, 8, 1, '#3a2414');
    if (o.open) R(x + 5, y - 9, 4, 9, '#2a1a10');
    R(x + 16, y - 10, 6, 4, o.dark ? '#1c1c24' : '#ffd166');                              // 창
    R(x + 18, y - 10, 1, 4, '#5a361f');
  }
  function house(x, y, wall = '#f1e3c6', roof = '#b5543c', o = {}) {
    R(x, y - 12, 20, 12, wall);
    for (let i = 0; i < 7; i++) R(x - 2 + i, y - 12 - i, 24 - i * 2, 1, roof);
    R(x + 3, y - 7, 4, 7, '#7a4b2a');
    R(x + 12, y - 9, 5, 4, o.dark ? '#3a3a46' : '#a8d8ff');
  }
  function hall(x, y, o = {}) {        // 정부 건물 (기둥)
    const w = o.big ? 40 : 28, c = o.big ? '#5c6470' : '#e3e6ea';
    R(x, y - 3, w, 3, '#b8bec6');
    for (let i = 0; i < w; i += 6) R(x + 2 + i, y - 15, 3, 12, c);
    R(x - 1, y - 18, w + 2, 3, c);
    for (let i = 0; i < 6; i++) R(x + 2 + i * 2, y - 19 - i, w - 4 - i * 4, 1, c);
    if (o.flag) { R(x + w / 2, y - 32, 1, 8, '#555'); R(x + w / 2 + 1, y - 32, 6, 4, o.flag); }
    if (o.scales) { R(x + w / 2 - 3, y - 23, 7, 1, '#f5c518'); R(x + w / 2, y - 26, 1, 4, '#f5c518'); P(x + w / 2 - 3, y - 22, '#f5c518'); P(x + w / 2 + 3, y - 22, '#f5c518'); }
    if (o.dome) { bush(x + w / 2, y - 18, 6, c); }
  }
  function field(x, y, w, o = {}) {
    R(x, y, w, 10, '#5a4a2a');
    for (let i = 1; i < w; i += 3) {
      const h = o.trampled && i % 2 ? 2 : 5;
      R(x + i, y + 6 - h, 1, h, '#c9a227'); P(x + i, y + 5 - h, '#e9c46a');
    }
  }
  function wall(x, y, w) {
    R(x, y - 8, w, 8, '#7d8792');
    for (let i = 0; i < w; i += 5) { R(x + i, y - 4, 1, 4, '#5f6872'); R(x + i + 2, y - 8, 1, 4, '#5f6872'); }
    R(x, y - 4, w, 1, '#5f6872');
    for (let i = 0; i < w; i += 6) R(x + i, y - 10, 3, 2, '#7d8792');
  }
  function fence(x1, x2, y) {
    for (let x = x1; x <= x2; x += 6) R(x, y - 7, 1, 8, '#8b5a2b');
    R(x1, y - 6, x2 - x1 + 1, 1, '#a0703c'); R(x1, y - 3, x2 - x1 + 1, 1, '#a0703c');
  }
  function scroll(x, y, seal) {
    R(x, y, 12, 9, '#f3e5c0'); R(x - 1, y, 1, 9, '#d8c59a'); R(x + 12, y, 1, 9, '#d8c59a');
    for (let i = 0; i < 3; i++) R(x + 2, y + 2 + i * 2, 8, 1, '#b39b6a');
    if (seal) R(x + 8, y + 6, 3, 2, '#c1121f');
  }
  function coins(x, y) { [[0, 0], [3, 0], [1, -2], [6, 0]].forEach(([dx, dy]) => { R(x + dx, y + dy, 2, 2, '#f5c518'); }); }
  function deer(x, fy) {
    R(x + 1, fy - 6, 7, 3, '#8b5a2b'); R(x + 1, fy - 3, 1, 3, '#6b4226'); R(x + 6, fy - 3, 1, 3, '#6b4226');
    R(x + 7, fy - 9, 2, 3, '#8b5a2b'); P(x + 7, fy - 11, '#d7c4a3'); P(x + 9, fy - 11, '#d7c4a3'); P(x + 8, fy - 10, '#d7c4a3');
  }
  function cow(x, fy) {
    R(x, fy - 7, 11, 5, '#f5f5f5'); R(x + 2, fy - 6, 3, 2, '#222'); R(x + 7, fy - 5, 2, 2, '#222');
    R(x + 10, fy - 8, 3, 3, '#f5f5f5'); P(x + 12, fy - 7, '#222');
    [0, 3, 7, 9].forEach(dx => R(x + dx, fy - 2, 1, 2, '#555'));
  }
  function rabbit(x, fy) { R(x, fy - 3, 4, 3, '#c9c9c9'); R(x + 3, fy - 5, 1, 2, '#c9c9c9'); }
  function spears(x, fy) { for (let i = 0; i < 5; i++) { R(x + i * 3, fy - 1 - (i % 2), 12, 1, '#8b5a2b'); P(x + i * 3 + 12, fy - 1 - (i % 2), '#d7dee6'); } }
  function tent(x, y, c) { for (let i = 0; i < 7; i++) R(x + 6 - i, y - 7 + i, i * 2 + 1, 1, c); R(x + 5, y - 3, 3, 3, '#3a2a1a'); }
  function well(x, y) { R(x, y - 5, 12, 5, '#8d99a6'); R(x + 1, y - 4, 10, 1, '#6c7a89'); R(x, y - 15, 1, 10, '#6b4226'); R(x + 11, y - 15, 1, 10, '#6b4226'); R(x - 2, y - 17, 16, 2, '#9c4a2f'); }
  function water(x1, y1, x2, y2) {
    const n = 12;
    for (let i = 0; i <= n; i++) { const k = (i / n + (t / 1500)) % 1; P(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, '#4fa3e0'); }
  }

  // 리바이어던: 작은 사람들로 이루어진 거대한 왕관 쓴 인물
  function leviathan(cx, top) {
    const sh = Math.floor(t / 400) % 2;
    // 몸 (사람들의 무리)
    for (let y = 0; y < 44; y++) {
      const w = 18 + Math.floor(y * 0.55);
      for (let x = -w; x <= w; x++) {
        const dot = ((x + y + sh) % 3 === 0) && y % 2 === 0;
        P(cx + x, top + 18 + y, dot ? '#c8d3e6' : '#3d4a66');
      }
    }
    // 팔과 칼, 지팡이
    for (let i = 0; i < 14; i++) { R(cx + 18 + i, top + 22 - Math.floor(i / 2), 3, 3, '#3d4a66'); R(cx - 20 - i, top + 22 - Math.floor(i / 2), 3, 3, '#3d4a66'); }
    R(cx + 31, top - 6, 2, 24, '#d7dee6'); R(cx + 28, top + 12, 8, 2, '#8b6d1e');
    R(cx - 33, top - 4, 2, 24, '#8b6d1e'); R(cx - 36, top - 6, 4, 2, '#8b6d1e'); P(cx - 36, top - 4, '#8b6d1e');
    // 머리, 수염
    bush(cx, top + 18, 7, '#f2c79b');
    R(cx - 5, top + 13, 11, 5, '#5a3a22');
    P(cx - 3, top + 9, '#222'); P(cx + 3, top + 9, '#222');
    // 왕관
    R(cx - 8, top + 1, 17, 3, '#f5c518');
    [-8, -4, 0, 4, 8].forEach(dx => R(cx + dx, top - 2, 1, 3, '#f5c518'));
  }

  // ---------- 선택 동작 (선택지를 누르면 섬 그림에서 짧게 재생) ----------
  // 동작마다 dur(길이, ms), hide(동작 중 직접 움직이느라 기본 장면에서 감출 인물),
  // early(동작 도중 at 시점부터 미리 나타나는 섬 변화), draw(k: 0→1 진행도)
  const ME_C = '#3f7cac';
  const L = (a, b, k) => a + (b - a) * k;
  const seg = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
  // 시간표 pts: [[k, x, y], ...] → 지금 위치 [x, y, 움직이는중, 방향]
  function pos(k, pts) {
    if (k <= pts[0][0]) return [pts[0][1], pts[0][2], 0, 0];
    for (let i = 0; i < pts.length - 1; i++) {
      const [k0, x0, y0] = pts[i], [k1, x1, y1] = pts[i + 1];
      if (k <= k1) { const q = seg(k, k0, k1); return [L(x0, x1, q), L(y0, y1, q), x0 !== x1 || y0 !== y1, x1 - x0]; }
    }
    const e = pts[pts.length - 1]; return [e[1], e[2], 0, 0];
  }
  function fig(p, o = {}) { person(p[0], p[1], Object.assign({ still: !p[2], left: p[3] < 0 || (!p[3] && o.left) }, o)); }
  function mine(p, o = {}) { fig(p, Object.assign({ shirt: ME_C }, o)); me(p[0], p[1] - (o.sit ? 10 : 13)); }
  // 작은 말풍선 기호
  const GLYPH = {
    '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '...#.', '..#..', '.....', '..#..'],
    'x': ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    'heart': ['.#.#.', '#####', '#####', '.###.', '..#..'],
    'z': ['####.', '..#..', '.#...', '####.', '.....'],
    'crown': ['.....', '#.#.#', '#####', '#####', '.....'],
    '...': ['.....', '.....', '#.#.#', '.....', '.....'],
    'ok': ['.....', '....#', '...#.', '#.#..', '.#...']
  };
  const GCOL = { '!': '#e03131', 'x': '#e03131', 'heart': '#e03131', 'crown': '#e0a800', 'ok': '#2f9e44' };
  function icon(cx, top, g) {
    const x = Math.round(cx) - 3, y = Math.round(top) - frame();
    R(x, y, 7, 7, '#ffffff'); P(x + 2, y + 7, '#ffffff');
    GLYPH[g].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') P(x + 1 + i, y + 1 + j, GCOL[g] || '#191f28'); }));
  }
  const over = (p, g) => icon(p[0] + 3, p[1] - 22, g);           // 서 있는 사람 머리 위
  function meatAt(x, y) { R(x, y, 3, 2, '#a0522d'); P(x + 3, y, '#f5f5f5'); }
  function coinAt(x, y) { R(x, y, 2, 2, '#f5c518'); }
  function stoneAt(x, y) { R(x, y, 4, 2, '#9aa5b1'); }
  function fly(k, a, b, draw, arc = 6) { const x = L(a[0], b[0], k), y = L(a[1], b[1], k) - Math.sin(k * Math.PI) * arc; draw(x, y); }
  function sparks(x, y) { const f = flick(); [[0, 0], [3, -2], [-2, -3], [2, 2]].forEach(([dx, dy], i) => { if ((i + f) % 2) P(x + dx, y + dy, '#ffd166'); }); }
  const STR = { shirt: '#4b3f5c', hood: '#3a3048' };
  const NB = { shirt: '#8a6d3b', bow: 1 };
  const THIEF = { shirt: '#7a2e2e', hair: '#111' };
  const TAX = { shirt: '#2f3e46', hat: '#1d262c' };
  const SOL = { helmet: 1, shirt: '#596273', spear: 1 };
  function deerLie(x, fy) { R(x, fy - 3, 9, 3, '#8b5a2b'); P(x + 8, fy - 4, '#d7c4a3'); }
  function hunt(k) {   // h2 공통: 같이 사슴을 쫓아 활을 쏜다
    const arrowK = seg(k, 0.3, 0.42);
    if (arrowK > 0 && arrowK < 1) R(L(78, 86, arrowK), 70, 4, 1, '#e5e5e5');
    if (k < 0.42) deer(84, 74); else if (k < 0.55) deerLie(84, 75);
  }

  const ACTS = {
    // 1. 낯선 사람
    'h1-give': { dur: 3400, hide: ['me', 'stranger'], draw(k) {
      const S = pos(k, [[0, 18, 74], [0.42, 18, 74], [0.47, 15, 71], [0.62, 15, 71], [0.68, 18, 74], [1, -12, 74]]);
      const M = pos(k, [[0, 42, 84], [0.22, 26, 77], [0.7, 26, 77], [0.95, 42, 84]]);
      if (k > 0.44 && k < 0.66) R(14, 60, 6, 10, '#120c08');            // 문이 열려 안을 들여다봄
      fig(S, Object.assign({ meat: k > 0.36 }, STR));
      mine(M);
      if (k < 0.28) meatAt(M[0] + 6, M[1] - 7);
      else if (k < 0.36) fly(seg(k, 0.28, 0.36), [M[0] + 6, M[1] - 7], [S[0] + 6, S[1] - 7], meatAt, 4);
      if (k > 0.47 && k < 0.66) over(S, '?');
      if (k > 0.66) over(M, '...');
    } },
    'h1-lock': { dur: 3000, hide: ['me', 'stranger'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.28, 16, 71]]);
      if (k < 0.3) mine(M);
      if (k > 0.3) { R(13, 64, 8, 1, '#3a2414'); R(26, 60, 6, 4, '#1c1c24'); }   // 빗장, 불 끔
      const knock = k > 0.35 && k < 0.75;
      const S = pos(k, [[0, 18, 74], [0.78, 18, 74], [1, -12, 74]]);
      fig([S[0] + (knock && flick() === 0 ? -1 : 0), S[1], S[2], S[3]], STR);
      if (knock) { over(S, '!'); if (flick() === 0) { P(13, 63, '#fff'); P(12, 65, '#fff'); } }
    } },
    // 2. 사슴 사냥
    'h2-betray': { dur: 4000, hide: ['me', 'neighbor', 'deer'], draw(k) {
      hunt(k);
      const N = pos(k, [[0, 62, 82], [0.25, 76, 78], [0.5, 76, 78], [0.56, 84, 76], [0.9, 146, 84]]);
      const M = pos(k, [[0, 42, 84], [0.28, 68, 80]]);
      fig(N, Object.assign({ meat: k > 0.55, left: k < 0.5 }, NB));
      mine(M);
      if (k > 0.6) over(M, '!');
    } },
    'h2-share': { dur: 4200, hide: ['me', 'neighbor', 'deer'], draw(k) {
      hunt(k);
      const N = pos(k, [[0, 62, 82], [0.25, 76, 78], [0.5, 76, 78], [0.56, 84, 76], [0.85, 58, 86]]);
      const M = pos(k, [[0, 42, 84], [0.28, 68, 80], [0.56, 68, 80], [0.85, 44, 86]]);
      const sit = k > 0.86;
      if (k > 0.7) { fire(51, 86); }
      fig(N, Object.assign({ meat: k > 0.55 && !sit, sit, left: 1 }, NB));
      mine(M, { sit });
      if (sit) { meatAt(54, 81); icon(53, 64, 'heart'); }
    } },
    'h2-alone': { dur: 3200, hide: ['me', 'neighbor', 'deer'], draw(k) {
      const N = pos(k, [[0, 62, 82], [0.25, 62, 82], [0.75, 170, 82]]);
      fig(N, Object.assign({ left: 1 }, NB));
      if (k < 0.25) over(N, '?');
      const D = pos(k, [[0, 84, 74], [0.3, 84, 74], [0.55, 175, 70]]);
      deer(D[0], D[1]);
      const M = pos(k, [[0, 42, 84], [0.25, 42, 84], [0.5, 46, 86]]);
      mine(M);
      const B = pos(k, [[0, 80, 87], [0.5, 80, 87], [0.75, 54, 86]]);
      if (k < 0.78) rabbit(B[0], B[1]);
      if (k > 0.8) over(M, 'ok');
    } },
    // 3. 무기를 든 무리
    'h3-relax': { dur: 3800, hide: ['me'], draw(k) {
      const awake = k > 0.68;
      mine([42, 84], { sit: !awake });
      if (!awake && k > 0.05) icon(46, 66, 'z');
      const T = pos(k, [[0, 168, 80], [0.15, 168, 80], [0.42, 140, 76], [0.52, 140, 76], [0.8, 172, 80]]);
      fig(T, Object.assign({ torch: k < 0.5, left: k < 0.5 }, THIEF));
      if (k > 0.48) { fire(138, 69); smoke(139, 62); }
      if (awake) over([42, 84], '!');
    } },
    'h3-watch': { dur: 3200, hide: ['me'], draw(k) {
      const armed = k > 0.18;
      const M = pos(k, [[0, 42, 84], [0.16, 30, 80], [0.2, 30, 80], [0.45, 76, 82], [0.7, 30, 80], [0.95, 42, 84]]);
      mine(M, { spear: armed, torch: armed });
      if (k > 0.3 && k < 0.85) icon(104, 42, '!');
    } },
    // 4. 빼앗긴 밭
    'h4-fight': { dur: 3600, hide: ['me', 'thief'], draw(k) {
      const fight = k > 0.35 && k < 0.65, sh = fight && flick() === 0 ? 1 : 0;
      const M = pos(k, [[0, 42, 84], [0.35, 106, 80], [0.65, 106, 80], [1, 60, 84]]);
      const T = pos(k, [[0, 116, 79], [0.65, 116, 79], [0.85, 175, 79]]);
      fig([T[0] - sh, T[1], T[2], T[3]], Object.assign({ bag: k < 0.65, raise: k > 0.7 }, THIEF));
      mine([M[0] + sh, M[1], M[2], M[3]], { club: k < 0.7 });
      if (fight) sparks(113, 72);
      if (k > 0.68) over(T, '!');
      if (k > 0.66) R(110, 82, 3, 3, '#c9a227');
    } },
    'h4-retreat': { dur: 3000, hide: ['me', 'thief'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.35, 30, 82]]);
      mine(M, { left: 1 });
      if (k > 0.4) over(M, '...');
      const T = pos(k, [[0, 116, 79], [0.35, 116, 79], [0.7, 128, 78]]);
      fig(T, Object.assign({ spear: k > 0.7, bag: k <= 0.7, left: 1 }, THIEF));
    } },
    // 5. 지친 나날
    'h5-alone': { dur: 2800, hide: ['me'], draw(k) {
      mine([42, 84], { sit: 1 });
      icon(46, 66, '...');
      if (k > 0.3) { fire(148, 58, 1); fire(152, 59, 1); tiny(140 + (k * 30) % 12, 61, '#7a1f1f'); icon(148, 42, '!'); }
    } },
    'h5-power': { dur: 3200, hide: ['me'], draw(k) {
      const up = k > 0.2;
      mine([42, 84], { sit: !up });
      if (k > 0.3) icon(45, 62, 'crown');
      if (k > 0.55) { tiny(96, 61, '#8a6d3b'); icon(97, 46, 'crown'); }
      if (k > 0.7) { tiny(124, 61, '#4f81bd'); icon(125, 46, 'crown'); }
    } },
    // 6. 마을 사람들이 모임
    'h6-watch': { dur: 3000, hide: ['me'], draw(k) {
      mine([42, 84], { spear: k > 0.2 });
      for (let i = 0; i < 9; i++) {
        const on = Math.floor(k * 10 + i * 1.7) % 3 === 0 && k > 0.25;
        if (on) icon(60 + i * 9 + (i % 2) * 2 + 3, 84 + (i % 3) * 2 - 22, i % 2 ? '!' : 'x');
      }
    } },
    'h6-lay': { dur: 3400, hide: ['me'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.28, 62, 88], [0.5, 62, 88], [0.78, 42, 84]]);
      mine(M, { spear: k < 0.38 });
      for (let i = 0; i < 5; i++) {
        const q = seg(k, 0.38 + i * 0.07, 0.48 + i * 0.07);
        if (q <= 0) continue;
        const sx = 64 + i * 18, y = L(72, 88 - (i % 2), q);
        if (q < 1) R(L(sx, 70 + i * 3, q), y, 1, 6, '#8b5a2b'); else { R(70 + i * 3, 88 - (i % 2), 12, 1, '#8b5a2b'); P(82 + i * 3, 88 - (i % 2), '#d7dee6'); }
      }
      if (k > 0.85) { icon(66, 60, 'z'); icon(102, 60, 'z'); icon(130, 62, 'z'); }
    } },
    // 7. 계약서
    'h7-part': { dur: 3200, hide: ['me'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.3, 92, 82], [0.55, 92, 82], [0.85, 42, 84]]);
      mine(M);
      if (k > 0.4) { R(98, 70, 4, 3, '#8b6d3b'); }                        // 계약서 귀퉁이를 찢음
      if (k > 0.4 && k < 0.85) R(M[0] + 6, M[1] - 8, 3, 2, '#f3e5c0');
      if (k > 0.6) for (let i = 0; i < 9; i += 2) icon(60 + i * 9 + 3, 84 - 22 + (i % 3) * 2, i % 4 ? '!' : 'x');
    } },
    'h7-all': { dur: 3600, hide: ['me'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.28, 92, 82], [0.6, 92, 82], [0.85, 42, 84]]);
      mine(M);
      const w = Math.floor(seg(k, 0.3, 0.6) * 8);
      for (let i = 0; i < 3; i++) R(100, 72 + i * 2, w, 1, '#3a2a1a');
      for (let i = 0; i < 9; i++) if (k > 0.55 + i * 0.04) icon(60 + i * 9 + (i % 2) * 2 + 3, 84 + (i % 3) * 2 - 22, 'ok');
      if (k > 0.9) R(106, 76, 3, 2, '#c1121f');
    } },
    // 8. 누구에게 맡길까
    'h8-all': { dur: 3200, hide: ['me'], draw(k) {
      mine([42, 84]);
      if (k > 0.5) over([42, 84], '?');
      for (let i = 0; i < 9; i++) {
        const on = (Math.floor(k * 12) + i) % 2 === 0 && k > 0.1;
        if (on) icon(60 + i * 9 + (i % 2) * 2 + 3, 84 + (i % 3) * 2 - 22 - (i % 2) * 3, ['!', '?', 'x'][i % 3]);
      }
      if (k > 0.6) { fire(140, 82); smoke(142, 74); }
    } },
    'h8-one': { dur: 4400, hide: ['me'], early: { at: 0.45, flags: ['leviathan'] }, draw(k) {
      mine([42, 84]);
      for (let i = 0; i < 10; i++) {
        const q = seg(k, 0.05 + i * 0.03, 0.5 + i * 0.03);
        if (q <= 0 || q >= 1) continue;
        const sx = i === 9 ? 45 : 63 + i * 9;
        P(L(sx, 80 + (i % 3) * 6, q), L(72, 30, q), '#c8d3e6');
      }
      if (k > 0.6) over([42, 84], '!');
    } },
    // 9. 세금
    'h9-refuse': { dur: 3000, hide: ['me', 'taxman'], draw(k) {
      mine([42, 84]);
      if (k < 0.5) over([42, 84], 'x');
      const T = pos(k, [[0, 70, 84], [0.5, 70, 84], [1, 172, 84]]);
      fig(T, Object.assign({ bag: 1, left: k < 0.5 }, TAX));
      if (k > 0.25 && k < 0.5) over(T, '!');
      if (k > 0.55) { stoneAt(30, 60); stoneAt(36, 60); stoneAt(33, 58); icon(35, 44, 'x'); }
    } },
    'h9-pay': { dur: 3400, hide: ['me', 'taxman'], early: { at: 0.55, flags: ['wall1'] }, draw(k) {
      const M = pos(k, [[0, 42, 84], [0.25, 60, 84], [0.5, 60, 84], [0.75, 42, 84]]);
      mine(M);
      const T = pos(k, [[0, 70, 84], [0.5, 70, 84], [0.9, 172, 84]]);
      fig(T, Object.assign({ bag: 1, left: k < 0.5 }, TAX));
      const c = seg(k, 0.27, 0.42);
      if (c > 0 && c < 1) fly(c, [M[0] + 6, M[1] - 7], [T[0] + 6, T[1] - 7], coinAt, 5);
      if (k > 0.42 && k < 0.6) over(T, 'ok');
    } },
    // 10. 선동가
    'h10-join': { dur: 3200, hide: ['me'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.35, 80, 86]]);
      mine(M, { raise: k > 0.35 });
      if (k > 0.35) over(M, '!');
      if (k > 0.5) { fire(110, 80); smoke(112, 72); }
      if (k > 0.65) { fire(130, 84); fire(62, 86); smoke(64, 78); }
    } },
    'h10-refuse': { dur: 3200, hide: ['me', 'agitator'], draw(k) {
      mine([42, 84], { left: 1 });
      if (k < 0.5) over([42, 84], 'x');
      if (k < 0.5) R(84, 80, 10, 4, '#6b4226');
      const A = pos(k, [[0, 85, 80], [0.4, 85, 80], [0.5, 88, 84], [0.95, 175, 84]]);
      fig(A, { shirt: '#9c2f2f', raise: k < 0.4 });
      for (let i = 0; i < 4; i++) {
        const C = pos(k, [[0, 100 + i * 9 + (i % 2) * 2, 86 + (i % 3) * 2], [0.45 + i * 0.05, 100 + i * 9, 86], [1, 190 + i * 9, 86]]);
        fig(C, { shirt: ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2'][i], raise: k < 0.4 && i % 2 === 0 });
      }
      if (k > 0.6) over([42, 84], 'ok');
    } },
    // 11. 성벽 공사
    'h11-refuse': { dur: 3200, hide: ['me', 'workers'], draw(k) {
      mine([42, 84]);
      if (k < 0.6) over([42, 84], 'x');
      [[60, 84, '#8d6e63'], [74, 85, '#6d8b74']].forEach(([x, y, c], i) => {
        const W = pos(k, [[0, x, y], [0.3, x, y], [0.8, x - 70 - i * 10, y]]);
        fig(W, { shirt: c, stone: k < 0.3 });
        if (k > 0.3) stoneAt(x + 1, y - 2);
      });
      person(98, 84, Object.assign({ left: 1, raise: k > 0.4 }, TAX));
      if (k > 0.4) icon(101, 62, '!');
      if (k > 0.55) { R(34, 54, 9, 8, '#1d2530'); R(36, 53, 5, 1, '#1d2530'); }   // 성벽에 구멍
    } },
    'h11-obey': { dur: 3600, hide: ['me', 'workers'], early: { at: 0.5, flags: ['wall2'] }, draw(k) {
      const M = pos(k, [[0, 42, 84], [0.35, 96, 68], [0.5, 96, 68], [0.8, 42, 84]]);
      mine(M, { stone: k < 0.45 });
      [[60, 84, '#8d6e63'], [74, 85, '#6d8b74']].forEach(([x, y, c], i) => {
        const W = pos(k, [[0, x, y], [0.35, 110 + i * 14, 68], [0.5, 110 + i * 14, 68], [0.8, x, y]]);
        fig(W, { shirt: c, stone: k < 0.45 });
      });
      person(98, 84, Object.assign({ left: 1 }, TAX));
      if (k > 0.5 && k < 1) icon(101, 62, 'ok');
    } },
    // 12. 처형 명령
    'h12-obey': { dur: 3200, hide: ['me', 'soldiers'], draw(k) {
      const sit = k > 0.55;
      if (sit) mine([44, 85], { sit: 1 }); else mine([42, 84]);
      fig(pos(k, [[0, 60, 85], [0.45, 52, 85]]), Object.assign({ left: 1 }, SOL));
      fig(pos(k, [[0, 72, 84], [0.45, 32, 84]]), SOL);
      if (k > 0.6) icon(47, 66, k > 0.85 ? '?' : '...');
    } },
    'h12-flee': { dur: 3000, hide: ['me', 'soldiers'], draw(k) {
      const M = pos(k, [[0, 42, 84], [0.15, 42, 84], [0.8, 150, 66]]);
      mine(M);
      if (k < 0.15) over(M, '!');
      fig(pos(k, [[0, 60, 85], [0.18, 60, 85], [0.7, 112, 80]]), SOL);
      fig(pos(k, [[0, 72, 84], [0.22, 72, 84], [0.7, 124, 84]]), SOL);
      if (k > 0.72) { icon(116, 58, '?'); icon(128, 62, '?'); }
    } }
  };
  let act = null;     // 지금 재생 중이거나 끝난 채 멈춰 있는 동작 { def, start, cb }
  const hidden = k => !!(act && act.def.hide.includes(k));
  const actK = () => act ? Math.min(1, (performance.now() - act.start) / act.def.dur) : 0;
  function early(k) {
    if (!act || !act.def.early || !act.def.early.flags.includes(k) || actK() < act.def.early.at) return false;
    if (!born[k]) born[k] = performance.now();
    return true;
  }
  function drawAct() {
    if (!act) return;
    const k = actK();
    act.def.draw(k);
    if (k >= 1 && act.cb) { const cb = act.cb; act.cb = null; setTimeout(cb, 250); }
  }

  // ---------- 섬별 장면 ----------
  function drawHobbes() {
    const dawn = has('leviathan');
    sky(dawn ? '#2c3e70' : '#121733', dawn ? '#f0a07a' : '#39345e');
    if (!dawn) { stars(); moon(132, 6); } else sun(132, 40);
    hills(54, '#23304a', 4, 3);
    when('leviathan', () => leviathan(80, 6));
    when('wall2', () => wall(0, 62, W));
    if (!has('wall2')) when('wall1', () => wall(0, 62, 80));
    for (let i = 0; i < 11; i++) pine(6 + i * 15 + (i % 2) * 4, 61, 12 + (i * 7) % 8, '#142a26');
    R(0, 62, W, 28, '#213b2d');
    for (let i = 0; i < 40; i++) P((i * 37) % W, 64 + (i * 13) % 26, '#2b4d3a');
    when('raiders', () => { tiny(98, 59, '#7a1f1f', { spear: 1 }); tiny(104, 60, '#7a1f1f', { spear: 1 }); tiny(110, 59, '#5a1a1a', { spear: 1 }); });
    hut(10, 70, { locked: has('locked'), dark: has('locked') || has('fled'), open: has('robbed') });
    field(104, 70, 48, { trampled: has('field-lost') || has('raided') });
    when('fire', () => { fire(118, 69); smoke(120, 62); });
    when('raided', () => { fire(140, 69); smoke(141, 62); });
    when('field-lost', () => person(128, 78, { shirt: '#7a2e2e', hair: '#111', spear: 1, left: 1 }));
    when('thief', () => person(116, 79, { shirt: '#7a2e2e', hair: '#111', bag: 1 }));
    when('stranger', () => { person(18, 74, { shirt: '#4b3f5c', hood: '#3a3048', still: 1 }); talk('stranger', 16, 60); });
    when('neighbor', () => { person(62, 82, { shirt: '#8a6d3b', bow: 1, left: 1 }); talk('neighbor', 60, 68); });
    when('deer', () => deer(84, 74));
    when('betrayed', () => person(146, 84, { shirt: '#8a6d3b', meat: 1 }));
    when('shared-meat', () => { fire(54, 86); R(52, 82, 10, 1, '#6b4226'); R(55, 81, 4, 2, '#a0522d'); });
    when('rabbit', () => rabbit(52, 86));
    when('crowd', () => { crowd(60, 84, 9, { spear: has('watch'), raise: has('chaos') }); talk('crowd', 96, 68); });
    when('weapons-down', () => spears(70, 89));
    when('scroll', () => scroll(98, 70, has('signed')));
    when('chaos', () => { fire(140, 82); smoke(142, 74); });
    when('taxman', () => { person(70, 84, { shirt: '#2f3e46', hat: '#1d262c', bag: 1, left: 1 }); coins(80, 86); talk('taxman', 68, 68); });
    when('agitator', () => { R(84, 80, 10, 4, '#6b4226'); person(85, 80, { shirt: '#9c2f2f', raise: 1 }); crowd(100, 86, 4, { raise: 1 }); talk('agitator', 82, 64); });
    when('workers', () => { person(60, 84, { shirt: '#8d6e63', stone: 1 }); person(74, 85, { shirt: '#6d8b74', stone: 1 }); person(98, 84, { shirt: '#2f3e46', hat: '#1d262c', left: 1 }); talk('workers', 96, 68); });
    when('soldiers', () => { person(60, 85, { helmet: 1, shirt: '#596273', spear: 1, left: 1 }); person(72, 84, { helmet: 1, shirt: '#596273', spear: 1, left: 1 }); talk('soldiers', 70, 68); });
    // 나 (파란 옷) — 선택 동작 중에는 동작 쪽에서 그림
    if (hidden('me')) { /* 동작이 그림 */ }
    else if (has('fled')) person(150, 66, { shirt: '#3f7cac' });
    else if (has('captured')) person(44, 85, { shirt: '#3f7cac', sit: 1 });
    else if (has('tired')) person(42, 84, { shirt: '#3f7cac', sit: 1 });
    else person(42, 84, { shirt: '#3f7cac', spear: has('lookout'), torch: has('lookout') && !has('leviathan') });
    if (hidden('me')) { /* 동작이 그림 */ } else if (!has('fled')) me(42, has('captured') || has('tired') ? 74 : 71); else me(150, 53);
    if (scene.gauge >= 70) { fire(150, 60); smoke(152, 52); fire(4, 60); smoke(6, 52); }
  }

  function drawLocke() {
    const night = has('night');
    sky(night ? '#141a3a' : '#79c2ee', night ? '#3b4a7a' : '#d9f2ff');
    if (night) { stars(); moon(130, 6); } else { sun(24, 6); cloud((t / 120) % 190 - 30, 14); cloud((t / 160 + 90) % 190 - 30, 24); }
    hills(56, night ? '#2b4a3a' : '#88c07a', 4, 11);
    when('gov', () => hall(66, 60, { flag: has('trust') ? '#3182f6' : '#c0504d' }));
    when('big-gov', () => hall(60, 60, { big: 1, flag: '#555' }));
    when('parliament', () => hall(30, 60, { dome: 1 }));
    when('court', () => hall(110, 60, { scales: 1 }));
    R(0, 60, W, 30, night ? '#2f5a3a' : '#9ccc65');
    for (let i = 0; i < 40; i++) P((i * 41) % W, 62 + (i * 11) % 28, night ? '#284d32' : '#8bc34a');
    house(4, 72, '#f1e3c6', '#b5543c', { dark: night || has('seized') });
    house(136, 72, '#f1e3c6', '#8f6f3a', { dark: night || has('seized') });
    roundTree(48, 74, '#4f8f3a', has('apples') || has('basket') ? '#e63946' : null);
    field(96, 74, 34);
    when('basket', () => { R(60, 84, 7, 4, '#8b5a2b'); P(61, 83, '#e63946'); P(63, 83, '#e63946'); P(65, 83, '#e63946'); });
    when('stolen', () => R(36, 84, 6, 5, '#c9a227'));
    when('cow', () => cow(104, 82));
    when('neighbor', () => { person(80, 86, { shirt: '#c07a3c', left: 1, raise: has('grudge') }); talk('neighbor', 78, 72); });
    when('grudge', () => person(80, 86, { shirt: '#c07a3c', left: 1, raise: 1 }));
    when('quarrel', () => { person(70, 86, { shirt: '#c0504d', raise: 1 }); person(78, 86, { shirt: '#9bbb59', raise: 1, left: 1 }); person(110, 85, { shirt: '#8064a2', raise: 1 }); person(118, 85, { shirt: '#f79646', raise: 1, left: 1 }); });
    when('fire', () => { fire(126, 78); smoke(128, 70); });
    when('crowd', () => { crowd(56, 86, 8, { raise: has('resist') }); talk('crowd', 84, 70); });
    when('scroll', () => scroll(124, 76, has('trust')));
    when('taxman', () => { person(70, 86, { shirt: '#2f5f8a', hat: '#1d3b57', bag: 1, left: 1 }); coins(80, 88); talk('taxman', 68, 70); });
    when('judge', () => { person(112, 82, { shirt: '#1d1d1d', collar: 1, left: 1 }); talk('judge', 110, 66); });
    when('seized', () => { R(98, 80, 6, 5, '#8b5a2b'); R(105, 81, 6, 4, '#a0703c'); coins(98, 78); });
    if (has('king') && !has('resist')) person(92, 82, { shirt: '#9c1c2c', crown: 1, robe: 1, left: 1, bag: has('seized') });
    when('tyrant', () => { if (!has('resist')) person(92, 82, { shirt: '#9c1c2c', crown: 1, robe: 1, left: 1, bag: 1 }); });
    when('ballot', () => { R(100, 80, 8, 6, '#ffffff'); R(102, 80, 4, 1, '#333'); R(99, 86, 10, 1, '#999'); });
    person(40, 86, { shirt: '#3f7cac' }); me(40, 73);
  }

  function drawRousseau() {
    sky('#f4b860', '#fde9c9');
    sun(130, 10);
    cloud((t / 140) % 190 - 30, 18);
    for (let i = 0; i < 9; i++) roundTree(4 + i * 18, 60, i % 2 ? '#5f8f3e' : '#6a994e');
    when('mansion', () => { house(112, 62, '#efe2c8', '#7b2d26'); house(126, 62, '#efe2c8', '#7b2d26'); R(110, 50, 4, 8, '#7b2d26'); });
    R(0, 60, W, 30, '#a7c957');
    for (let i = 0; i < 50; i++) P((i * 29) % W, 62 + (i * 17) % 28, ['#f4f1de', '#e07a5f', '#ffd166'][i % 3]);
    when('mansion', () => { tent(14, 72, '#b08968'); tent(30, 74, '#9c8466'); tent(46, 72, '#b08968'); });
    bush(128, 80, 5, '#386641', [[-2, 2], [1, 4], [3, 1], [-3, 5]]);
    bush(144, 82, 5, '#386641', [[-1, 3], [2, 5], [3, 2]]);
    when('hoard', () => { R(60, 82, 10, 6, '#8b5a2b'); for (let i = 0; i < 8; i++) P(61 + i, 81, i % 2 ? '#d62828' : '#7b2cbf'); });
    when('fence', () => { fence(90, 158, 76); fence(90, 158, 88); for (let y = 70; y <= 88; y += 6) R(90, y, 1, 6, '#8b5a2b'); });
    when('fences', () => { fence(2, 50, 88); R(2, 76, 1, 12, '#8b5a2b'); });
    when('fencer', () => { person(96, 76, { shirt: '#7b2d26', hat: '#3a1f14', hammer: 1 }); talk('fencer', 94, 58); });
    when('workers', () => { person(120, 84, { shirt: '#9c8466', sit: 1 }); person(136, 85, { shirt: '#8a7a5a', sit: 1 }); person(104, 84, { shirt: '#7b2d26', hat: '#3a1f14', left: 1 }); });
    when('injured', () => person(70, 86, { shirt: '#8064a2', lie: 1 }));
    when('helped', () => R(66, 84, 3, 2, '#d62828'));
    when('berries', () => { bush(110, 82, 4, '#386641', [[-1, 2], [1, 3], [2, 1]]); });
    when('friend', () => { person(54, 86, { shirt: '#2a9d8f', left: 1 }); talk('friend', 52, 72); });
    when('fire', () => { fire(120, 80); smoke(122, 72); });
    when('strongman', () => person(76, 80, { shirt: '#3a3a3a', crown: 1, club: 1 }));
    when('crowd', () => { crowd(40, 86, 8, { raise: has('vote') || has('assembly') || has('newgov') }); talk('crowd', 68, 70); });
    when('circle', () => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; person(72 + Math.cos(a) * 16, 82 + Math.sin(a) * 4, { shirt: ['#c0504d', '#4f81bd', '#9bbb59', '#8064a2'][i % 4], still: 1 }); } });
    when('assembly', () => { R(70, 84, 14, 2, '#d9c7a0'); });
    when('reps', () => { R(100, 74, 26, 4, '#8b5a2b'); person(102, 74, { shirt: '#2f3e46', hat: '#1d262c' }); person(110, 74, { shirt: '#2f3e46', hat: '#1d262c' }); person(118, 74, { shirt: '#2f3e46', hat: '#1d262c' }); });
    when('well', () => well(74, 76));
    when('well-rich', () => { water(80, 74, 120, 70); person(112, 76, { shirt: '#7b2d26', hat: '#3a1f14', left: 1 }); });
    when('well-fair', () => { water(80, 74, 120, 70); water(78, 74, 30, 70); water(80, 74, 80, 88); });
    when('law', () => { R(78, 68, 2, 12, '#6b4226'); scroll(73, 60, 1); });
    when('officials', () => { if (!has('newgov')) { R(100, 74, 26, 4, '#8b5a2b'); person(104, 74, { shirt: '#7b2d26', hat: '#3a1f14', bag: 1 }); person(114, 74, { shirt: '#7b2d26', hat: '#3a1f14', bag: 1 }); } });
    when('newgov', () => { R(100, 50, 1, 12, '#555'); R(101, 50, 8, 5, '#3182f6'); });
    person(28, 86, { shirt: '#3f7cac', left: 0 }); me(28, 73);
    if (scene.gauge >= 70) { smoke(20, 58); smoke(140, 58); }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (scene.island === 'locke') drawLocke();
    else if (scene.island === 'rousseau') drawRousseau();
    else drawHobbes();
    drawAct();
  }

  function loop(now) {
    if (!running) return;
    t = now || 0;
    draw();
    requestAnimationFrame(loop);
  }

  return {
    mount(canvas) {
      canvas.width = W; canvas.height = H;
      ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      if (!running) { running = true; requestAnimationFrame(loop); }
    },
    // next: { island, flags, show, gauge }, instant: 서서히 나타나기 없이 바로
    set(next, instant) {
      const now = performance.now();
      // 새 카드(인물 바뀜)나 다른 섬이면 멈춰 있던 동작을 치운다
      if (act && (instant || next.island !== scene.island || (next.show || []).join() !== scene.show.join())) act = null;
      const keys = [...(next.flags || []), ...(next.show || [])];
      if (instant || next.island !== scene.island) born = {};
      else keys.forEach(k => { if (!scene.flags.includes(k) && !scene.show.includes(k) && !born[k]) born[k] = now; });
      Object.keys(born).forEach(k => { if (!keys.includes(k)) delete born[k]; });
      scene = Object.assign({}, scene, next);
    },
    // 선택 동작 재생. 끝나면 cb 호출 (동작이 없으면 바로 호출)
    play(name, cb) {
      const def = ACTS[name];
      if (!def || !ctx) { act = null; cb(); return; }
      act = { def, start: performance.now(), cb };
    }
  };
})();
