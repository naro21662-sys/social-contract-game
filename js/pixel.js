// 도트 그림 섬 장면 (로크·루소 섬용. 홉스 섬은 걸어 다니는 지도 js/rpg.js가 그린다)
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
  function has(k) { return scene.flags.includes(k) || scene.show.includes(k); }
  function alpha(k) { return born[k] ? Math.min(1, (performance.now() - born[k]) / 600) : 1; }
  // k가 있으면 서서히 나타나게 그린다
  function when(k, fn) {
    if (!has(k)) return;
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
  function cow(x, fy) {
    R(x, fy - 7, 11, 5, '#f5f5f5'); R(x + 2, fy - 6, 3, 2, '#222'); R(x + 7, fy - 5, 2, 2, '#222');
    R(x + 10, fy - 8, 3, 3, '#f5f5f5'); P(x + 12, fy - 7, '#222');
    [0, 3, 7, 9].forEach(dx => R(x + dx, fy - 2, 1, 2, '#555'));
  }
  function tent(x, y, c) { for (let i = 0; i < 7; i++) R(x + 6 - i, y - 7 + i, i * 2 + 1, 1, c); R(x + 5, y - 3, 3, 3, '#3a2a1a'); }
  function well(x, y) { R(x, y - 5, 12, 5, '#8d99a6'); R(x + 1, y - 4, 10, 1, '#6c7a89'); R(x, y - 15, 1, 10, '#6b4226'); R(x + 11, y - 15, 1, 10, '#6b4226'); R(x - 2, y - 17, 16, 2, '#9c4a2f'); }
  function water(x1, y1, x2, y2) {
    const n = 12;
    for (let i = 0; i <= n; i++) { const k = (i / n + (t / 1500)) % 1; P(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, '#4fa3e0'); }
  }


  // ---------- 섬별 장면 ----------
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
      const keys = [...(next.flags || []), ...(next.show || [])];
      if (instant || next.island !== scene.island) born = {};
      else keys.forEach(k => { if (!scene.flags.includes(k) && !scene.show.includes(k) && !born[k]) born[k] = now; });
      Object.keys(born).forEach(k => { if (!keys.includes(k)) delete born[k]; });
      scene = Object.assign({}, scene, next);
    },
    // 로크·루소 섬에는 아직 선택 동작이 없어서 바로 결과로 넘어간다
    play(name, cb) { cb(); }
  };
})();
