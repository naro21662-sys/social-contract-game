// 위에서 내려다보는 RPG 지도 장면 (지금은 홉스 섬)
// 화면 전체가 섬 지도(한 칸 16점)이고, 화면 높이는 약 10칸이다.
// 학생은 지도를 누르거나 조이스틱·방향키로 섬을 자유롭게 걸어 다니며, ❗ 표시가 뜬 사람에게 다가가 💬(말 걸기)를 눌러 대화(카드)를 한다.
// 섬은 바다로 둘러싸인 둥근 섬(가로 34칸 × 세로 24칸)이고, 이야기 무대인 마을은 남쪽 바닷가에 있다. 화면(카메라)이 캐릭터를 따라 움직인다.
// 카드의 show(이 카드에 나오는 인물)와 set(선택 후 섬에 남는 변화)에 따라 지도가 바뀌고,
// 선택지를 누르면 ACTS 의 짧은 동작이 재생된다.
window.RPG = (function () {
  const T = 16, COLS = 10, ROWS = 8, W = T * COLS, H = T * ROWS;
  const VH = 172;   // 화면(그림판) 높이(점). 화면 전체가 섬 지도다
  const OUT = '#1d1b2c';
  let ctx = null, running = false, t = 0;
  let scene = { island: 'hobbes', flags: [], show: [], gauge: 0 };
  let born = {};
  let act = null;
  let layer = [], lights = [], emotes = [], marks = [], glows = [];
  let curA = 1;
  // 넓은 화면(가로)에서는 그림판을 옆으로 늘리고 양옆을 숲·바다 풍경으로 채운다
  let CW = 160;            // 그림판 너비(점)
  const SS = 2;            // 그림판을 2배 촘촘하게: 16점 칸 안에 32점 캐릭터를 그릴 수 있다 (게임 좌표는 그대로)
  let camX = 0, camY = 0, camSnap = true;   // 화면(카메라)의 왼쪽 위 (점). 마을 왼쪽 위가 (0, 0)

  // ---------- 기본 도구 ----------
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(x, y, c) { R(x, y, 1, 1, c); }
  const L = (a, b, k) => a + (b - a) * k;
  const seg = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
  const tick = (ms) => Math.floor(t / ms);
  function shade(c, k = 0.75) {
    const n = parseInt(c.slice(1), 16);
    return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * k))).join(',') + ')';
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
  const hidden = k => !!(act && act.def.hide.includes(k) && !(k === 'me' && act.done));
  let skipMe = false;   // 끝난 동작에서는 동작 속 '나'를 그리지 않는다 (진짜 나는 따로 걸어 다님)
  function when(k, fn) {
    if (!has(k) || hidden(k)) return;
    const prev = curA; curA = alpha(k); fn(); curA = prev;
  }
  function add(y, draw) { layer.push({ y, a: curA, draw }); }
  function light(draw) { lights.push({ a: curA, draw }); }
  function glow(x, y, r) { glows.push([x, y, r]); }   // 밤에 어둠을 밝히는 곳 (불·횃불·나)
  function emo(px, py, g) { emotes.push({ x: px, y: py, g }); }

  // ---------- 그림 팩 (Kenney Tiny Town / Tiny Dungeon, CC0 공개 자료) ----------
  // 16×16 타일이 가로 12개씩 붙어 있는 그림. 번호는 왼쪽 위부터 0, 1, 2…
  const SHEET = {};
  [['town', 'assets/kenney/tiny-town.png'], ['dun', 'assets/kenney/tiny-dungeon.png']].forEach(([k, src]) => {
    const img = new Image(); img.src = src; SHEET[k] = img;
  });
  function tile(sheet, i, x, y, flip, sh = 16) {
    const img = SHEET[sheet];
    if (!img || !img.complete || !img.naturalWidth) return;
    const sx = (i % 12) * 16, sy = Math.floor(i / 12) * 16;
    x = Math.round(x); y = Math.round(y);
    if (flip) { ctx.save(); ctx.translate(x + 16, y); ctx.scale(-1, 1); ctx.drawImage(img, sx, sy, 16, sh, 0, 0, 16, sh); ctx.restore(); }
    else ctx.drawImage(img, sx, sy, 16, sh, x, y, 16, sh);
  }

  // ---------- LPC 그림 (그래픽 향상 시험판: 주인공과 땅) ----------
  // Liberated Pixel Cup 공개 그림(CC-BY-SA·GPL·OGA-BY, 만든 사람은 assets/lpc/CREDITS.md). 한 칸 = 32점 그림 = 게임 16칸
  // 그림이 다 오기 전에는 예전 그림으로 그린다
  const LPC = {}, HERO = {};
  ['terrain', 'trees', 'plants', 'flowers', 'rocks'].forEach(k => { const im = new Image(); im.onload = () => { groundCv = null; }; im.src = 'assets/lpc/' + k + '.png'; LPC[k] = im; });
  const ready = im => im && im.complete && im.naturalWidth > 0;
  const lpcReady = () => ['terrain', 'trees', 'plants', 'flowers', 'rocks'].every(k => ready(LPC[k]));
  let onArt = null;   // 주인공 그림이 새로 오면 부를 함수 (모험가 만들기 화면 다시 그리기)
  const SHIRT_NAME = { '#3f7cac': 'blue', '#2a9d8f': 'green', '#c0504d': 'red', '#8064a2': 'purple' };
  // 그림판 이름: hero-성별(m 남, f 여)-머리-옷색.png. 성별을 고르기 전 저장 기록은 머리 모양으로 정한다
  const heroSex = lk => lk.sex || (lk.style && lk.style !== 'short' ? 'f' : 'm');
  function loadHero(key) {
    if (!HERO[key]) { const im = new Image(); im.onload = () => onArt && onArt(); im.src = 'assets/lpc/hero-' + key + '.png'; HERO[key] = im; }
    return HERO[key];
  }
  // 주민·이야기 인물 그림판 (주인공과 같은 LPC 치비, 위쪽 576×576: 걷기 0~3줄, 베기 4~7줄, 다침 8줄): assets/lpc/npc-이름.png
  const NPC = {};
  function npcImg(lk) {
    const k = lk.lpc; if (!k) return null;
    if (!NPC[k]) { const im = new Image(); im.src = 'assets/lpc/npc-' + k + '.png'; NPC[k] = im; }
    return ready(NPC[k]) ? NPC[k] : null;
  }
  // 동물 그림판 (LPC, 모두 오른쪽을 봄. 왼쪽은 뒤집어 그린다): assets/lpc/animal-이름.png
  //   deer 64×96 칸: 0줄 수사슴 걷기 4, 1줄 암사슴 걷기 4 / boar 64×64 칸: 0줄 걷기 4, 1줄 들이받기 6, 2줄 쓰러짐 4
  //   rabbit 72×72 칸: 0줄 뛰기 4, 1줄 쉬며 풀 뜯기 4
  const BEAST_ART = { deer: { w: 64, h: 96, cx: 32, foot: 89 }, boar: { w: 64, h: 64, cx: 32, foot: 52 }, rabbit: { w: 72, h: 72, cx: 36, foot: 50 } };
  const BEAST = {};
  function beastImg(kind) {
    if (!BEAST_ART[kind]) return null;
    if (!BEAST[kind]) { const im = new Image(); im.src = 'assets/lpc/animal-' + kind + '.png'; BEAST[kind] = im; }
    return ready(BEAST[kind]) ? BEAST[kind] : null;
  }
  // 동물 한 칸을 절반 크기로: (px, py) 칸의 가운데 아래에 발이 오게. 그림이 아직 없으면 false
  function beastArt(kind, px, py, row, col, left) {
    const im = beastImg(kind); if (!im) return false;
    const A = BEAST_ART[kind], w = A.w / 2, h = A.h / 2, x = px + 8 - A.cx / 2, y = py + 15 - A.foot / 2;
    const b = beastBox(kind, im, row, col);   // 이 칸에서 실제 몸이 그려진 가로 범위
    const dx = b ? (A.cx - (b[0] + b[1]) / 2) / 2 : 0;   // 칸마다 몸이 치우친 만큼 가운데로 당긴다 (뛸 때 덜컹이지 않게)
    const sw = Math.max(4, Math.round((b ? b[1] - b[0] : A.w) / 2 * (A.sh || 0.6)));   // 그림자는 몸 너비에 맞춰
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.22;
    const sx = Math.round(px + 8 - sw / 2);
    R(sx + 1, py + 14, sw - 2, 1, '#000'); R(sx, py + 15, sw, 1, '#000');   // 모서리를 깎은 납작한 그림자
    ctx.globalAlpha = ga;
    if (left) { ctx.save(); ctx.translate(px + 16, 0); ctx.scale(-1, 1); ctx.drawImage(im, col * A.w, row * A.h, A.w, A.h, x - px + dx, y, w, h); ctx.restore(); }   // px+8 을 축으로 좌우 뒤집기
    else ctx.drawImage(im, col * A.w, row * A.h, A.w, A.h, x + dx, y, w, h);
    return true;
  }
  // 칸마다 몸이 실제로 그려진 가로 범위 [왼쪽, 오른쪽] (그림을 처음 쓸 때 한 번 재 둔다)
  const BEAST_BOX = {};
  function beastBox(kind, im, row, col) {
    if (!BEAST_BOX[kind]) {
      BEAST_BOX[kind] = {};
      try {
        const A = BEAST_ART[kind], c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data;
        for (let r = 0; r < im.height / A.h; r++) for (let k = 0; k < im.width / A.w; k++) {
          let lo = A.w, hi = -1;
          for (let yy = 0; yy < A.h; yy++) for (let xx = 0; xx < A.w; xx++) if (d[((r * A.h + yy) * im.width + k * A.w + xx) * 4 + 3] > 0) { if (xx < lo) lo = xx; if (xx > hi) hi = xx; }
          if (hi >= 0) BEAST_BOX[kind][r + ',' + k] = [lo, hi + 1];
        }
      } catch (err) { /* 잴 수 없으면 칸 전체를 쓴다 */ }
    }
    return BEAST_BOX[kind][row + ',' + col];
  }
  ['deer', 'boar', 'rabbit'].forEach(beastImg);   // 미리 받아 둔다
  // 남녀마다 머리 모양이 다르다. 다른 성별의 머리를 고른 채 성별을 바꾸면 같은 순서의 머리로
  const HERO_STYLES = { m: ['short', 'messy', 'spiky', 'parted'], f: ['long', 'bob', 'tail', 'buns'] }, OLD_STYLES = ['short', 'bob', 'long', 'tail'];
  function heroStyle(sex, style) {
    const L = HERO_STYLES[sex] || HERO_STYLES.m;
    if (L.includes(style)) return style;
    const other = HERO_STYLES[sex === 'm' ? 'f' : 'm'], i = other.indexOf(style);
    return L[i >= 0 ? i : Math.max(0, OLD_STYLES.indexOf(style))];
  }
  function heroImg(lk) {
    const sx = heroSex(lk);
    const im = loadHero(sx + '-' + heroStyle(sx, lk.style) + '-' + (SHIRT_NAME[String(lk.shirt).toLowerCase()] || 'blue'));
    return ready(im) ? im : null;
  }
  // 고르기 화면에서 고를 수 있는 그림을 미리 받아 둔다 (옷 색을 바꿀 때 바로 보이게)
  function preloadHero(sex) {
    HERO_STYLES[sex].forEach(st => Object.values(SHIRT_NAME).forEach(c => loadHero(sex + '-' + st + '-' + c)));
  }
  // 주인공 그림판: 64점 칸. 걷기 0~3줄(위·왼쪽·아래·오른쪽, 9칸: 0은 서 있기), 베기 4~7줄(6칸), 다침 8줄(6칸)
  // 그 아래: 장검 베기, 128점 칸 × 4줄(칼과 칼바람이 그려져 있음). ⚔️를 연달아 누르면 큰 베기 → 빠른 베기
  // (그림판의 y 1088·1600 동작은 칼이 손에서 떨어져 허공에 그려져 있어 쓰지 않는다: 몸 그림에 그 동작의 팔이 없다)
  // fr = 쓰는 칸 차례, len = 걸리는 시간(ms), hit = 칼이 닿는 순간(ms), hold = 끝 칸에 멈춰 있는 비율
  const SWORD_Y = 576;
  const HERO_MOVES = [
    { fr: [0, 1, 2, 3, 4, 5], len: 460, hit: 210, hold: 0.15 },   // 1. 큰 베기
    { fr: [2, 3, 4, 5], len: 340, hit: 150, hold: 0.2 },          // 2. 빠른 베기
  ];
  const SWORD_UP = [3, 4, 5];   // 등을 보일 때는 칼이 몸에 가려지지 않는 칸만 (머리 위로 크게 벤다)
  const swordFrame = (m, q, dir) => { const M = HERO_MOVES[(m || 0) % HERO_MOVES.length], fr = dir === 'up' ? SWORD_UP : M.fr; return fr[Math.min(fr.length - 1, Math.floor(q / (1 - M.hold) * fr.length))]; };
  const COMBO_GAP = 700;   // 칼질이 끝나고 이 시간(ms) 안에 다시 누르면 다음 동작
  // 다른 무기(모험가 만들기에서 고름): 몸 그림 위에 무기 그림판 assets/lpc/weapon-이름.png 를 겹친다. 닿는 범위는 data/cards.js 의 WEAPONS
  // body: 몸 그림('slash' = 그림판 4~7줄, 'thrust' = y 2112부터), wy: 무기 그림판에서 이 동작 줄의 y, F: 무기 칸 크기(점)
  // fr: 차례대로 [몸 칸, 무기 칸]. 무기 그림판의 한 줄 = 뒤층 4줄(위·왼·아래·오른) + 앞층 4줄
  const seq = n => [...Array(n)].map((_, i) => [i, i]);
  const WEAPON_MOVES = {
    dagger: [{ body: 'slash', wy: 0, F: 64, fr: seq(6), len: 380, hit: 170, hold: 0.15 },                   // 빠른 베기
      { body: 'thrust', wy: 512, F: 64, fr: seq(8), len: 440, hit: 220, hold: 0.1 }],                         // 찌르기
    spear: [{ body: 'thrust', wy: 0, F: 192, fr: seq(8), len: 560, hit: 280, hold: 0.15, push: [0, 0, 0, 0, 5, 7, 4, 1] },   // 긴 창 찌르기 (push: 칸마다 창을 앞으로 더 내미는 거리)
      { body: 'thrust', wy: 0, F: 192, fr: [0, 1, 2, 3, 4, 5, 3, 4, 5, 6, 7].map(i => [i, i]), len: 720, hit: 320, hold: 0.1, twice: true, push: [0, 0, 0, 0, 5, 7, 1, 5, 7, 3, 1] }],   // 두 번 찌르기
    club: [{ body: 'slash', wy: 0, F: 192, fr: [5, 4, 3, 2, 1, 0].map((b, i) => [b, i]), len: 520, hit: 260, hold: 0.15 },   // 휘둘러 치기
      { body: 'slash', wy: 0, F: 192, fr: [0, 1, 2, 3, 4, 5].map((b, i) => [b, 5 - i]), len: 520, hit: 250, hold: 0.15 }]    // 되받아 치기
  };
  const pushOf = (M, k, dir) => (M.push && dir !== 'down' ? M.push[k] : 0);   // 아래로 찌를 때는 더 내밀면 자루가 손에서 떨어져 보인다
  const WEAPON_IMG = {};
  function weaponImg(w) {
    if (!WEAPON_MOVES[w]) return null;
    if (!WEAPON_IMG[w]) { const im = new Image(); im.onload = () => onArt && onArt(); im.src = 'assets/lpc/weapon-' + w + '.png'; WEAPON_IMG[w] = im; }
    const im = WEAPON_IMG[w]; return im.complete && im.naturalWidth ? im : null;
  }
  const movesOf = w => WEAPON_MOVES[w] || HERO_MOVES;
  // 고르기 화면에서 '무기를 쥐고 선 모습'으로 보여 줄 장면 [동작 번호, 진행 q]: 무기가 손에 쥐어져 보이고, 몸에 가려지지 않고, 휘두른 자국이 없는 칸
  // (공격 첫 칸을 그대로 쓰면 장검이 머리 옆에 떠 있거나 단검이 몸에 가려졌다)
  const HOLD_POSE = {
    sword:  { down: [0, 3 / 9], left: [0, 0], up: [0, 3 / 9], right: [0, 0] },               // 칼을 옆으로 내려 쥠
    dagger: { down: [0, 7 / 9], left: [1, 4 / 9], up: [0, 7 / 9], right: [1, 4 / 9] },       // 단검을 앞으로 내밂
    spear:  { down: [0, 0], left: [0, 3 / 9], up: [0, 3 / 9], right: [0, 3 / 9] },           // 앞: 두 손으로 가로로 쥠, 옆: 창끝을 앞으로, 뒤: 세워 쥠
    club:   { down: [0, 7 / 9], left: [0, 7 / 9], up: [0, 7 / 9], right: [0, 7 / 9] }        // 몽둥이를 아래로 늘어뜨려 쥠
  };
  const HOLD_VIEW = { spear: 52 };   // 고르기 화면에서 보여 줄 가로 칸 수 (기본 40). 창은 길어서 넓게
  const holdPose = (w, dir) => (HOLD_POSE[w] || HOLD_POSE.sword)[dir] || [0, 0];
  // 주인공 공격 장면 한 칸 그리기 (g: 그릴 곳, (px, py): 게임 좌표의 캐릭터 왼쪽 위). 그릴 수 없으면 false
  function drawAttack(g, lpc, w, m, q, dir, px, py) {
    const r = HERO_ROW[dir] ?? 2, ms = movesOf(w), M = ms[(m || 0) % ms.length];
    if (!WEAPON_MOVES[w]) {   // 장검: 주인공 그림판에 칼까지 그려져 있다 (128점 칸)
      if (lpc.height <= 1088) return false;
      g.drawImage(lpc, swordFrame(m, q, dir) * 128, SWORD_Y + r * 128, 128, 128, px - 24, py - 32, 64, 64); return true;
    }
    const W = weaponImg(w); if (!W || lpc.height <= 2112) return false;
    const n = M.fr.length, k = Math.min(n - 1, Math.floor(q / (1 - M.hold) * n)), [bf, wf] = M.fr[k];
    const [ux, uy] = DIRS[dir] || [0, 1], pu = pushOf(M, k, dir);   // 찌를 때 무기만 앞으로 쭉
    const F = M.F, S = F / 2, dx = px + 8 - F / 4 + ux * pu, dy = py - 16 - (F - 64) / 4 + uy * pu;
    // 긴 창으로 앞의 사람·동물을 찌르면 창끝이 상대 몸을 뚫고 뒤로 나와 보이지 않게, 상대 몸 안에서 창을 잘라 그린다
    const stop = w === 'spear' && g === ctx ? stabStop(dir, px, py) : null;
    if (g === ctx) fx.stab = stop;   // 시험용 (RPG.debug().stab)
    const weapon = sy => {
      if (stop === null) { g.drawImage(W, wf * F, sy, F, F, dx, dy, S, S); return; }
      const cx = px + 8, cy = py + 9, L = 200;
      g.save(); g.beginPath();
      if (ux > 0) g.rect(cx - L, cy - L, L + stop, 2 * L); else if (ux < 0) g.rect(cx - stop, cy - L, L + stop, 2 * L);
      else if (uy > 0) g.rect(cx - L, cy - L, 2 * L, L + stop); else g.rect(cx - L, cy - stop, 2 * L, L + stop);
      g.clip(); g.drawImage(W, wf * F, sy, F, F, dx, dy, S, S); g.restore();
    };
    // 위(등 쪽)를 볼 때는 무기를 몸 앞에 그린다: 뒤층을 몸 뒤에 그리면 단검·몽둥이가 몸에 가려 아무것도 안 휘두르는 것처럼 보였다
    if (dir !== 'up') weapon(M.wy + r * F);                                                                          // 몸 뒤 무기
    g.drawImage(lpc, bf * 64, M.body === 'thrust' ? 2112 + r * 64 : (4 + r) * 64, 64, 64, px - 8, py - 16, 32, 32);   // 몸
    if (dir === 'up') weapon(M.wy + r * F);
    weapon(M.wy + (4 + r) * F);                                                                                      // 몸 앞 무기
    return true;
  }
  // 창을 찌르는 쪽(dir) 앞에 있는 가장 가까운 상대까지의 거리(점). 창끝은 그 상대 몸 가운데쯤에서 멈춘다. 없으면 null
  function stabStop(dir, px, py) {
    const [ux, uy] = DIRS[dir] || [0, 1], cx = px + 8, cy = py + 9, reach = hitReach(dir);
    let best = null;
    swingList().forEach(o => {
      const dx = o.x + 8 - cx, dy = o.y + 9 - cy, along = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
      if (along < 4 || side > 9 || inFront(o, dir, cx, cy, reach) === null) return;   // 창이 지나가는 줄 위, 맞는 범위 안의 상대만 (잘려 보이면 꼭 맞는다)
      if (best === null || along < best) best = along;
    });
    return best === null ? null : Math.max(8, best + 1);
  }
  const HERO_ROW = { up: 0, left: 1, down: 2, right: 3 };
  // 주민·습격자의 칼: 몸 없이 칼만 있는 그림판 (동작 m마다 y = m*1024 뒤층, +512 앞층)
  const SWORD = new Image(); SWORD.src = 'assets/lpc/sword.png';
  // 사람 걸음 빠르기(1초에 몇 칸). 나는 4칸. 다른 사람은 모두 나보다 느리게, 네 단계로만
  const PACE = { stroll: 1.3, go: 2, hurry: 2.6, flee: 3.2 };
  // 다리 움직임을 실제 빠르기에 맞춘다: 걸음 한 칸(8장)에 약 2.4칸을 간다 → 1장 = 300ms ÷ 빠르기
  const stepMs = spd => Math.round(300 / (spd || PACE.go));
  // 주민·습격자가 베는 칸: 치켜든 자세(1번 칸)에 이어 2~5번. 몸(heroFrame)과 칼(swordAt)이 같은 칸을 써야 칼이 손에 붙는다. 등을 보일 때는 칼이 보이는 칸만
  const stabFrame = (q, dir) => { const fr = dir === 'up' ? SWORD_UP : [2, 3, 4, 5]; return fr[Math.min(fr.length - 1, Math.floor(q * fr.length))]; };
  function heroFrame(o) {
    const r = HERO_ROW[o.dir] ?? 2;
    if (o.faint != null) return [Math.min(5, Math.floor(o.faint * 6)), 8];   // 쓰러짐: 넘어지는 6칸을 차례로, 마지막 칸(누운 모습)에서 멈춤
    if (o.sit) return [2, 8];
    if (o.slash != null) return [stabFrame(o.slash, o.dir), 4 + r];
    if (o.kid) return [o.walk ? 1 + tick(stepMs(o.spd)) % 8 : 0, r];   // 아이 그림은 걷기만 있다
    if (o.raise) return [1, 4 + r];   // 팔(칼)을 치켜듦: 베기 첫 동작
    return [o.walk ? 1 + tick(stepMs(o.spd)) % 8 : 0, r];
  }

  // 땅: 섬 전체를 한 번 큰 그림(32점 칸)으로 미리 그려 두고, 매번 보이는 부분만 옮겨 그린다
  // 경계 그림은 칸을 4조각(16점)으로 나눠 이웃 칸을 보고 고른다 (자동 타일).
  // 틀 P: '안쪽 땅 2×2칸이 바깥 땅에 둘러싸인' 6×6조각 그림, 틀 Q: '바깥 땅 1칸이 안쪽 땅에 둘러싸인' 4×4조각 그림 (단위: 16점 조각)
  const GRASS_SET = { P: [0, 0], Q: [0, 12] };                                               // 풀(투명 가장자리) ↔ 흙·모래
  const WATER_SET = { g: { P: [0, 20], Q: [0, 26] }, p: { P: [12, 20], Q: [12, 26] }, s: { P: [0, 40], Q: [6, 40] } };   // 물 ↔ 풀·흙·모래
  const GM = 8;   // 섬 바깥 바다 여백(칸)
  let groundCv = null, groundMap = null;
  const kindOf = ch => ch === 'w' || ch === 'k' ? 'w' : ch === 's' ? 's' : ch === 'p' || ch === 'c' ? 'p' : 'g';
  // 오른쪽 아래 조각 기준 (h 옆, v 위아래, d 대각선이 '안쪽 땅'인가). 다른 조각은 좌우·상하를 뒤집어 쓴다
  function piece(set, inner, h, v, d, qx, qy) {
    let p;
    if (inner) p = h && v ? (d ? ['P', 2, 2] : ['Q', 0, 0]) : !h && v ? ['P', 4, 2] : h && !v ? ['P', 2, 4] : ['P', 4, 4];
    else p = h && v ? ['Q', 2, 2] : !h && v ? ['P', d ? 2 : 4, 0] : h && !v ? ['P', 0, d ? 2 : 4] : d ? ['P', 0, 0] : null;
    if (!p) return null;
    const [b, x, y] = p, n = b === 'P' ? 5 : 3, [ox, oy] = set[b];
    return [ox + (qx ? x : n - x), oy + (qy ? y : n - y)];
  }
  function lpcGround(map) {
    if (groundCv && groundMap === map) return groundCv;
    if (!lpcReady()) return null;
    const cols = map.rows[0].length + GM * 2, rows = map.rows.length + GM * 2, X0 = map.x0 - GM, Y0 = map.y0 - GM;
    const c = document.createElement('canvas'); c.width = cols * 32; c.height = rows * 32;
    const g = c.getContext('2d'), im = LPC.terrain;
    const K = (tx, ty) => kindOf(cellAt(map, tx, ty));
    const hash = (tx, ty) => ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
    const fill = (sx, sy, tx, ty) => g.drawImage(im, sx, sy, 32, 32, (tx - X0) * 32, (ty - Y0) * 32, 32, 32);
    const quarter = (pq, tx, ty, qx, qy) => pq && g.drawImage(im, pq[0] * 16, pq[1] * 16, 16, 16, (tx - X0) * 32 + qx * 16, (ty - Y0) * 32 + qy * 16, 16, 16);
    const near8 = (tx, ty, f) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && f(K(tx + i, ty + j))) return true; return false; };
    const waterSet = (tx, ty) => near8(tx, ty, k => k === 's') ? 's' : 'g';   // 바닷가(모래)인지 연못(풀)인지
    const FILL = { g: [[96, 64], [128, 64], [160, 64]], p: [[96, 96], [128, 96], [96, 128], [128, 128]], s: [[96, 192], [128, 192]], w: [[32, 352]] };
    // 1) 바탕: 풀 칸 옆에 흙·모래가 있으면 풀 가장자리 밑에 그 땅을 깐다
    for (let ty = Y0; ty < Y0 + rows; ty++) for (let tx = X0; tx < X0 + cols; tx++) {
      let k = K(tx, ty);
      if (k === 'g') { for (const n of ['p', 's']) if (near8(tx, ty, kk => kk === n)) { k = n; break; } }
      const f = FILL[k], h = hash(tx, ty);
      fill(...f[h % f.length], tx, ty);
    }
    // 2) 풀 가장자리 (물은 연못이면 풀처럼 본다: 물가는 3)에서 그림)
    const isG = (tx, ty) => { const k = K(tx, ty); return k === 'g' || (k === 'w' && waterSet(tx, ty) === 'g'); };
    for (let ty = Y0; ty < Y0 + rows; ty++) for (let tx = X0; tx < X0 + cols; tx++) {
      const k = K(tx, ty); if (k === 'w') continue;
      const inG = k === 'g';
      let mixed = false;
      for (let j = -1; j <= 1 && !mixed; j++) for (let i = -1; i <= 1; i++) if (isG(tx + i, ty + j) !== inG) { mixed = true; break; }
      if (!mixed) continue;
      for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) {
        const sx = qx ? 1 : -1, sy = qy ? 1 : -1;
        quarter(piece(GRASS_SET, inG, isG(tx + sx, ty), isG(tx, ty + sy), isG(tx + sx, ty + sy), qx, qy), tx, ty, qx, qy);
      }
    }
    // 3) 물가: 물과 땅이 만나는 조각을 물가 그림(풀·흙·모래별)으로
    const isW = (tx, ty) => K(tx, ty) === 'w';
    for (let ty = Y0; ty < Y0 + rows; ty++) for (let tx = X0; tx < X0 + cols; tx++) {
      const k = K(tx, ty), inW = k === 'w';
      for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) {
        const sx = qx ? 1 : -1, sy = qy ? 1 : -1;
        const h = isW(tx + sx, ty), v = isW(tx, ty + sy), d = isW(tx + sx, ty + sy);
        if (inW && h && v && d) continue;
        if (!inW && !h && !v && !d) continue;
        let land = inW ? [K(tx + sx, ty), K(tx, ty + sy), K(tx + sx, ty + sy)].find(n => n !== 'w') : k;
        if (land === 'g' && inW && waterSet(tx, ty) === 's') land = 's';
        quarter(piece(WATER_SET[land] || WATER_SET.g, inW, h, v, d, qx, qy), tx, ty, qx, qy);
      }
    }
    groundCv = c; groundMap = map;
    return c;
  }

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
  // 사람 그림 (16×16, 바깥선은 자동). H 머리 h 머리 윤기 S 피부 s 그늘 E 눈 C 옷 c 옷 그늘 K 허리띠 P 바지 B 신발
  // 0: 서 있기, A·B: 걷기 (팔과 다리가 번갈아 움직임)
  const HEAD = { down: ['................', '.....HHHHHH.....', '....HHhhHHHH....', '...HHhHHHHHHH...', '...HHHHHHHHHH...', '...HSSSSSSSSH...', '...SSESSSSESS...', '...SSESSSSESS...', '....sSSSSSSs....'],
    up: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHhhHHHH...', '...HHHhHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...sHHHHHHHHs...', '....sSSSSSSs....'],
    side: ['................', '....HHHHHHH.....', '...HHHhhHHHH....', '...HHhHHHHHHH...', '...HHHHHHHHSS...', '...HHHHHSSSSS...', '...HHHHSSSSES...', '...HHHHSSSSES...', '....HHsSSSSs....'] };
  const BODYS = { down: { '0': ['....cCCCCCCc....', '...SCCCCCCCCS...', '...SCCKKKKCCS...', '....PPPPPPPP....', '....PPP..PPP....', '....BBB..BBB....', '................'], A: ['....cCCCCCCcS...', '...SCCCCCCCCS...', '...SCCKKKKCC....', '...SPPPPPPPP....', '....PPP..BBB....', '....BBB.........', '................'], B: ['...ScCCCCCCc....', '...SCCCCCCCCS...', '....CCKKKKCCS...', '....PPPPPPPPS...', '....BBB..PPP....', '.........BBB....', '................'] },
    side: { '0': ['.....cCCCCc.....', '.....CCCCCC.....', '.....CCSSCC.....', '.....KKKKKK.....', '.....PPPPPP.....', '.....BBBBBB.....', '................'], A: ['.....cCCCCc.....', '.....CCCCCCS....', '.....CCCCCCS....', '.....KKKKKK.....', '....PPP..PPP....', '...BBB....BBB...', '................'], B: ['.....cCCCCc.....', '....SCCCCCC.....', '....SCCCCCC.....', '.....KKKKKK.....', '.....PP.PPP.....', '.....BB.BBB.....', '................'] } };
  const TPL = {};
  ['down', 'up', 'side'].forEach(d => ['0', 'A', 'B'].forEach(f => {
    TPL[d + f] = HEAD[d].concat(BODYS[d === 'side' ? 'side' : 'down'][f]);
    // 아이: 머리는 그대로 크고, 머리 한 줄·몸통 두 줄을 빼서 키가 3칸 작다 (머리가 큰 아이 체형)
    TPL['k' + d + f] = HEAD[d].filter((r, i) => i !== 4).concat(BODYS[d === 'side' ? 'side' : 'down'][f].filter((r, i) => i !== 1 && i !== 3));
  }));
  const DEER = [
    '...........A.A..', '...........AAA..', '..........DDD...', '..........DDED..',
    '...DDDDDDDDDD...', '..DDDDDDDDDDD...', '..WDDDDDDDDD....', '...DDDDDDDDD....',
    '...D.D....D.D...', '...D.D....D.D...', '...K.K....K.K...'];
  // 멧돼지 (오른쪽을 봄): B 털, E 눈, S 코, W 엄니, K 발굽
  const BOAR = [
    '....B.B.B.......', '...BBBBBBBBB....', '..BBBBBBBBBBBB..', '.BBBBBBBBBBBBEB.',
    '.BBBBBBBBBBBBBBS', '.BBBBBBBBBBBBBWS', '..BBBBBBBBBBBB..', '..K.K.....K.K...'];
  const RABBIT = ['..A.A...', '..A.A...', '.WWWW...', 'WWWEWW..', 'WWWWWW..', '.W..W...'];

  // ---------- 사람 ----------
  // 사람 모습: 머리색(hair), 옷(shirt), 바지(pants), 장식(hat 모자, band 두건, helmet 투구, beard 수염)
  const look = (hair, shirt, more = {}) => Object.assign({ hair, shirt }, more);
  const ME = look('#6b3e22', '#3f7cac', { me: 1 });
  // lpc: LPC 그림판 이름(assets/lpc/npc-이름.png). 그림이 오기 전이나 없으면 아래 색으로 작은 점그림
  const STR = look('#8a8580', '#9a8460', { beard: '#bdb6ad', pants: '#5c5346', lpc: 'stranger' });
  const NB = look('#2a2328', '#5a8a3a', { lpc: 'neighbor' });
  const THIEF = look('#2a2328', '#4a3a4a', { band: '#c0392b', pants: '#2e2a36', lpc: 'thief' });
  // 습격자·오두막 도둑은 올 때마다 다른 사람 (선생님: "똑같으니까 실감이 안 나"). 그림: npc-raider1~6.png (주민 그림의 머리·옷 색을 바꾼 것)
  const RAID_LOOKS = [THIEF, look('#46424e', '#7a2c26', { lpc: 'raider1' }), look('#d6c496', '#4a603a', { lpc: 'raider2' }), look('#96969e', '#705230', { lpc: 'raider3' }),
    look('#2a2328', '#60544a', { band: '#467842', lpc: 'raider4' }), look('#3c302c', '#3c4868', { lpc: 'raider5' }), look('#c4beb4', '#463e4a', { lpc: 'raider6' })];
  let raidDeck = [], lastFoe = THIEF;   // 일곱 명이 한 번씩 다 온 뒤에 다시 섞는다. lastFoe: 말풍선 얼굴
  function newFoe() {
    if (!raidDeck.length) {
      raidDeck = RAID_LOOKS.slice().sort(() => Math.random() - 0.5);
      if (raidDeck[raidDeck.length - 1] === lastFoe) raidDeck.unshift(raidDeck.pop());   // 바로 앞에 온 사람이 또 오지 않게
    }
    return raidDeck.pop();
  }
  const TAX = look('#3a2a1a', '#2f3e66', { hat: '#1d262c', belt: '#d4a017', lpc: 'taxman' });
  const SOL = look('#9aa5b1', '#6b7686', { helmet: 1, pants: '#4a5260', lpc: 'soldier' });
  const AGI = look('#a0522d', '#b03a2e', { lpc: 'agitator' });
  const VILL = [['#3a2a1a', '#c0504d'], ['#d9a441', '#4f81bd'], ['#2a2328', '#9bbb59'], ['#8a5a2a', '#8064a2'], ['#5a3418', '#f79646'],
    ['#2a2328', '#4bacc6'], ['#b0a8a0', '#7f6a5a'], ['#6b3e22', '#d4a017'], ['#3a2a1a', '#2a9d8f']].map(([h, c], i) =>
    look(h, c, { lpc: ['mother', 'youth', 'neighbor', 'grandma', 'potter', 'fisher', 'wanderer', 'carpenter', 'herbalist'][i] }));   // 마을 사람들(무리)

  // o: { look, dir:'down'|'up'|'left'|'right', walk, sit, rope, spear, torch, bag, meat, stone, club, raise }
  function chara(px, py, o) {
    add(py + 15, () => drawChara(px, py, o));
    if (o.look.me) marks.push({ x: px, y: py + (o.sit ? 3 : 0) - (heroImg(o.look) ? 4 : 0) });   // LPC 주인공은 키가 커서 표시를 더 위에
  }
  // 머리 모양 덧그리기 (주민): long 긴 머리, bob 단발, tail 묶은 머리. 좌표는 16칸 캐릭터 그림 기준
  // Rf(x, y, w, h, 색)은 그리는 곳(걷는 캐릭터 / 대화창 얼굴)에 맞춰 바깥에서 넘겨준다
  function hairStyle(Rf, lk, base, hair) {
    const st = lk.style; if (!st || st === 'short') return;
    const dk = shade(hair), box = (x, y, w, h) => { Rf(x - 1, y, w + 2, h + 1, OUT); Rf(x, y, w, h, hair); };
    if (base === 'down') {
      if (st === 'long' || st === 'bob') { const h = st === 'long' ? 9 : 5; box(2, 4, 2, h); box(12, 4, 2, h); Rf(3, 5, 1, h - 1, dk); Rf(12, 5, 1, h - 1, dk); }
      if (st === 'tail') { box(13, 2, 2, 6); Rf(13, 3, 1, 4, dk); }
    } else if (base === 'up') {
      if (st === 'long') { box(3, 8, 10, 5); Rf(7, 9, 2, 3, dk); }
      if (st === 'bob') { box(3, 8, 10, 2); }
      if (st === 'tail') { box(7, 8, 2, 5); Rf(7, 9, 1, 3, dk); }
    } else {   // 옆모습: 뒤통수 쪽(그림의 왼쪽)
      if (st === 'long') { box(2, 3, 3, 10); Rf(4, 5, 1, 7, dk); }
      if (st === 'bob') { box(2, 3, 3, 6); Rf(4, 5, 1, 3, dk); }
      if (st === 'tail') { box(0, 3, 3, 3); box(1, 5, 2, 4); }
    }
  }
  function drawChara(px, py, o) {
    const lk = o.look;
    const hair = lk.helmet ? '#9aa5b1' : lk.hair;
    const pal = { H: hair, h: lk.helmet ? '#d0d8e0' : shade(hair, 1.35), S: '#f2c29b', s: '#d99c74', E: '#2b1f33',
      C: lk.shirt, c: shade(lk.shirt), K: lk.belt || shade(lk.shirt, 0.55), P: lk.pants || '#3b3f5c', B: '#4a3020' };
    const frame = o.walk ? (tick(160) % 2 ? 'A' : 'B') : '0';
    const base = o.dir === 'up' ? 'up' : o.dir === 'down' || !o.dir ? 'down' : 'side';
    const kid = lk.kid ? 'k' : '';
    const npc = !lk.me && npcImg(lk);   // 주민·이야기 인물도 LPC 그림이 왔으면 같은 방식으로
    if (lk.me || npc) {   // LPC 그림: 64점 칸을 절반(32칸)으로. 발이 칸 아래쪽에 오게. 주인공 그림이 오기 전에는 그리지 않음
      const lpc = lk.me ? heroImg(lk) : npc; if (!lpc) return;
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.25; R(px + 2, py + 14, 12, 2, '#000'); ctx.globalAlpha = ga;
      if (!(lk.me && o.slash != null && drawAttack(ctx, lpc, lk.weapon, o.move, o.slash, o.dir, px, py))) {   // 공격 중이 아니거나 무기 그림이 아직 없으면 보통 그림
        const [f, r] = heroFrame(lk.kid ? Object.assign({}, o, { kid: 1, slash: null, sit: null }) : o);
        ctx.drawImage(lpc, f * 64, r * 64, 64, 64, px - 8, py - 16 + (o.sit ? 2 : 0), 32, 32);
      }
      const ax = (off, w = 1) => o.dir === 'left' ? px + 16 - off - w : px + off;
      if (o.rope) R(px + 3, py + 9, 10, 1, '#c8a060');
      // 창·횃불은 손에 쥔 자리(몸 가운데에서 4칸 옆, 허리 높이)에 세우고, 손(살색)이 자루를 감싸게 덧그린다. 등을 보일 때는 손이 안 보임
      const hx = o.dir === 'up' ? ax(3) : ax(12), hand = (hy = 8) => { if (o.dir !== 'up') { R(hx - 1, py + hy, 3, 1, '#f9d5ba'); R(hx - 1, py + hy + 1, 3, 1, '#e4a47c'); } };
      if (o.spear && lk.me) o = Object.assign({}, o, { spear: false });   // 나는 고른 무기만 쓴다 (경계·감시 뒤 창이 따로 붙어 몽둥이와 둘이 보이던 문제)
      if (o.spear) { R(hx, py - 9, 1, 21, '#8b5a2b'); R(hx, py - 12, 1, 3, '#e0e6ee'); P(hx, py - 13, '#c8d0dc'); hand(); }
      if (o.torch && !o.spear) { R(hx, py + 1, 1, 8, '#6b4226'); light(() => flame(hx - 1, py - 2, 1)); glow(hx - 1, py + 1, 44); hand(); }
      if (o.torch && o.spear) { const tx = o.dir === 'left' ? px + 13 : o.dir === 'right' ? px + 2 : ax(4); R(tx, py + 3, 1, 7, '#6b4226'); light(() => flame(tx - 1, py, 1)); glow(tx - 1, py + 3, 44); if (o.dir !== 'up') R(tx - 1, py + 7, 3, 2, '#e8b48a'); }
      // (목숨이 적을 때 머리에 감던 붕대는 LPC 그림과 어울리지 않아 뺐다: 하트·심장 소리로 알 수 있음)
      // 들고 있는 것들: 모두 손(hx, 허리 높이)에 쥔 채로. 손을 덧그려 붕 떠 보이지 않게 한다
      if (o.bag) { R(hx - 2, py + 9, 5, 5, '#2b1f33'); R(hx - 1, py + 9, 4, 4, '#c9a227'); R(hx - 1, py + 12, 4, 1, '#8b6d1e'); R(hx, py + 8, 1, 1, '#8b6d1e'); hand(8); }   // 자루: 목을 쥐고 늘어뜨림
      if (o.meat) { R(hx - 1, py + 8, 4, 3, '#a0522d'); P(hx, py + 7, '#f5f5f5'); hand(9); }
      if (o.stone && o.dir !== 'up') {   // 돌: 두 팔로 배 앞에 안음
        const sx = o.dir === 'down' || !o.dir ? px + 4 : ax(7, 8);
        R(sx - 1, py + 5, 10, 6, '#2b1f33'); R(sx, py + 6, 8, 4, '#9aa5b1'); R(sx, py + 9, 8, 1, '#6c7682'); R(sx + 1, py + 6, 4, 1, '#c3cad3');
        R(sx - 1, py + 8, 2, 2, '#f9d5ba'); R(sx + 7, py + 8, 2, 2, '#f9d5ba');
      }
      if (o.club) { R(hx, py - 3, 2, 11, '#6b4226'); R(hx - 1, py - 5, 3, 5, '#7d4e2d'); hand(); }
      if (o.paper) { R(hx - 1, py + 6, 4, 4, '#f3e5c0'); R(hx, py + 7, 2, 1, '#a89a78'); hand(9); }
      if (lk.cane && o.dir !== 'up') { R(hx, py + 8, 1, 7, '#6b4226'); R(ax(11, 2), py + 7, 2, 1, '#6b4226'); hand(9); }   // 지팡이: 창과 같은 자리, 손에 쥐고 땅을 짚는다
      return;
    }
    const img = sprite('p' + kid + base + frame, TPL[kid + base + frame], pal, o.dir === 'left');
    const y = py - (o.walk && frame === 'A' ? 1 : 0) + (o.sit ? 3 : 0) + (kid ? 3 : 0);
    const ax = (off, w = 1) => o.dir === 'left' ? px + 16 - off - w : px + off;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.25; R(px + 3, py + 14, 10, 2, '#000'); ctx.globalAlpha = ga;
    if (o.sit) {
      ctx.drawImage(img, 0, 0, 18, 14, px - 1, y - 1, 18, 14);
      R(px + 3, y + 12, 10, 2, pal.P); R(px + 2, y + 12, 1, 2, OUT); R(px + 13, y + 12, 1, 2, OUT); R(px + 3, y + 14, 10, 1, OUT);
    } else ctx.drawImage(img, px - 1, y - 1);
    const side = base === 'side', fx = (x, w) => o.dir === 'left' ? px + 16 - x - w : px + x;
    // 가만히 서 있으면 가끔 눈을 깜빡인다 (사람마다 때가 다르게)
    if (!o.walk && base !== 'up' && !lk.helmet && (t + ((px * 37 + py * 13) & 2047) * 3) % 3400 < 120) {
      const ey = y + (kid ? 5 : 6), sk = '#f2c29b';
      if (side) R(fx(10, 1), ey, 1, 2, sk); else { R(px + 5, ey, 1, 2, sk); R(px + 10, ey, 1, 2, sk); }
    }
    if (lk.style) hairStyle((x, yy, w, h, c) => R(fx(x, w), y + yy, w, h, c), lk, base, hair);
    if (lk.hat) { R(px + 2, y + 2, 12, 2, lk.hat); R(px + 4, y - 1, 8, 3, lk.hat); R(px + 4, y + 1, 8, 1, '#c9a227'); }
    if (lk.band) R(px + 3, y + 3, 10, 1, lk.band);
    if (lk.bun) { R(px + 6, y - 3, 4, 3, OUT); R(px + 7, y - 2, 2, 2, hair); P(px + 6, y - 2, OUT); }   // 쪽진 머리
    if (lk.skirt && !o.sit) { R(px + 3, y + 11, 10, 3, OUT); R(px + 4, y + 11, 8, 2, lk.skirt); R(px + 4, y + 13, 8, 1, shade(lk.skirt)); }   // 긴 치마
    if (lk.cane && base !== 'up') { R(ax(14), y + 7, 1, 8, '#6b4226'); R(ax(13, 2), y + 7, 2, 1, '#6b4226'); }   // 지팡이
    if (lk.helmet && base !== 'up') { R(fx(side ? 9 : 4, side ? 4 : 8), y + 4, side ? 4 : 8, 1, '#6c7682'); P(px + 7, y, '#e03131'); P(px + 8, y, '#e03131'); }
    if (lk.beard && base !== 'up') { R(fx(side ? 8 : 4, side ? 5 : 8), y + 8, side ? 5 : 8, 2, lk.beard); R(fx(side ? 9 : 6, side ? 3 : 4), y + 10, side ? 3 : 4, 1, lk.beard); }
    if (lk.crown) { R(px + 4, y, 8, 2, '#f5c518'); P(px + 4, y - 1, '#f5c518'); P(px + 8, y - 1, '#f5c518'); P(px + 11, y - 1, '#f5c518'); }
    if (o.rope) { R(px + 3, y + 10, 10, 1, '#c8a060'); }
    if (o.spear) { R(ax(13), y - 4, 1, 17, '#8b5a2b'); R(ax(13), y - 7, 1, 3, '#e0e6ee'); }
    if (o.torch) { R(ax(13), y + 4, 1, 7, '#6b4226'); light(() => flame(ax(12), y + 1, 1)); glow(ax(12), y + 4, 44); }
    if (o.bag) { R(ax(12, 4), y + 10, 4, 4, '#c9a227'); P(ax(13), y + 9, '#8b6d1e'); }
    if (o.meat) { R(ax(11, 4), y + 9, 4, 3, '#a0522d'); P(ax(15), y + 9, '#f5f5f5'); }
    if (o.stone) { R(px + 3, y - 4, 10, 4, '#9aa5b1'); R(px + 3, y - 1, 10, 1, '#6c7682'); }
    if (o.club) { R(ax(13, 2), y + 2, 2, 9, '#6b4226'); }
    if (o.raise) { R(ax(13, 2), y + 3, 2, 5, '#f6c79c'); R(ax(13, 2), y + 3, 2, 1, OUT); }
    if (o.paper) { R(ax(12, 3), y + 9, 3, 3, '#f3e5c0'); }
    if (o.hurt) { R(px + 3, y + 3, 10, 2, '#f8f9fa'); if (o.dir !== 'up') P(ax(10), y + 3, '#e03131'); }
  }

  // ---------- 지도 타일 ----------
  // 칸 글자: T 나무, g 풀, o 꽃밭, p 흙길, r 바위, s 모래, w 물, k 나무다리(부두), b 열매 덤불, c 밭. 칸 번호는 마을 왼쪽 위가 (0, 0)
  // 섬은 바다로 둘러싸인 둥근 섬이고, 이야기 무대인 마을(가로 10칸 × 세로 8칸)이 섬 한가운데에 있다(내 오두막이 어디서든 노려질 수 있는 자리).
  // 마을 밖: 북쪽 숲과 벌목터, 동쪽 바닷가 부두, 남쪽 밭, 서쪽 이웃 오두막들, 북서쪽 연못
  // 길이 마을 안에서 끊기지 않게 (선생님: "뚝뚝 이어붙인 느낌"): 서쪽 길(4줄)·북쪽 길(5열)·동쪽 길이 마을 안 길과 이어진다.
  // 오두막 옆 밭(6~8열, 4~5줄)은 피해 동쪽 길은 3줄로 돌아간다
  const VILLAGE = [
    'TTTTgpgTTT',
    'TggggpgrgT',
    'TgggopgggT',
    'Tgggpppppp',
    'pppppggggp',
    'ggggpggggg',
    'ggggpggggg',
    'TgggpggggT'];
  // 섬 넓히기: 마을(이야기 무대)은 그대로 두고, 마을 밖의 모든 것을 섬 가운데(4.5, 3.5)에서 GROW배 멀리 둔다.
  // 넓은 땅에 사람들이 뿔뿔이 흩어져 산다 (자연상태: 서로 모여 사는 '사회'가 아님)
  const GROW = 1.6, GC = [4.5, 3.5];
  const gx = x => Math.round(GC[0] + (x - GC[0]) * GROW), gy = y => Math.round(GC[1] + (y - GC[1]) * GROW);
  const gp = ([x, y]) => [gx(x), gy(y)];
  // 이웃 오두막 (왼쪽 위 칸, 지붕 색): 셋이 한 무리로 서쪽 멀리 (서로의 자리 관계는 그대로 옮김)
  const WEST = gx(-13) + 13;
  const HOUSES = { hobbes: [{ x: -14 + WEST, y: 0, roof: 'grey' }, { x: -14 + WEST, y: 6, roof: 'grey' }, { x: -9 + WEST, y: 7, roof: 'red' }] };
  function makeIsland() {
    const cx = 4.5, cy = 3.5, rx = 22 * GROW, ry = 15 * GROW;
    const x0 = Math.floor(cx - rx - 4), y0 = Math.floor(cy - ry - 4), cols = Math.ceil(2 * rx + 9), rows = Math.ceil(2 * ry + 9);
    const g = [];
    for (let j = 0; j < rows; j++) {
      const row = [];
      for (let i = 0; i < cols; i++) {
        const x = x0 + i, y = y0 + j, a = Math.atan2(y - cy, x - cx);
        const wob = 1 + 0.06 * Math.sin(a * 3 + 1.3) + 0.04 * Math.sin(a * 5 + 0.4);
        const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) / wob;
        row.push(d > 1 ? 'w' : d > 0.94 ? 's' : 'g');
      }
      g.push(row);
    }
    const put = (x, y, ch, only) => { const r = g[y - y0]; if (r && r[x - x0] !== undefined && (!only || only.includes(r[x - x0]))) r[x - x0] = ch; };
    const get = (x, y) => (g[y - y0] || [])[x - x0];
    const blob = (cx2, cy2, rx2, ry2, ch, only = 'g') => {   // 자리는 멀리, 크기는 조금(√GROW배) 크게
      cx2 = GC[0] + (cx2 - GC[0]) * GROW; cy2 = GC[1] + (cy2 - GC[1]) * GROW; rx2 *= Math.sqrt(GROW); ry2 *= Math.sqrt(GROW);
      for (let y = Math.floor(cy2 - ry2); y <= Math.ceil(cy2 + ry2); y++) for (let x = Math.floor(cx2 - rx2); x <= Math.ceil(cx2 + rx2); x++)
        if (((x - cx2) / rx2) ** 2 + ((y - cy2) / ry2) ** 2 <= 1) put(x, y, ch, only);
    };
    const pts = (list, ch, only) => list.forEach(q => { const [x, y] = gp(q); put(x, y, ch, only); });
    const line = (xa, ya, xb, yb, ch, only = 'gTos') => {   // 가로·세로 길 (좌표는 이미 옮긴 값)
      for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) for (let y = Math.min(ya, yb); y <= Math.max(ya, yb); y++) put(x, y, ch, only);
    };
    // 북쪽 큰 숲 (가운데에 벌목터 빈터), 동서 숲 조각
    blob(4.5, -8.5, 14, 3.6, 'T'); blob(-12, -6, 4, 2.6, 'T'); blob(20, -5, 4, 3, 'T');
    blob(4.5, -7.5, 3, 1.8, 'g', 'T');                       // 벌목터
    blob(21, 13, 2.5, 2, 'T'); blob(-13, 13, 2.2, 1.6, 'T'); blob(16, 1.5, 1.5, 1.2, 'T');
    blob(-17, -1, 2, 1.5, 'T'); blob(24, 0, 1.8, 2, 'T'); blob(10, 17, 2.4, 1.2, 'T'); blob(-6, 17, 2, 1.2, 'T');   // 넓어진 땅을 채우는 숲 조각
    pts([[-6, 0], [13, 8], [-3, 13], [11, -2], [-4, -3], [18, 9], [0, 16], [9, 16]], 'T', 'g');
    // 북서쪽 연못, 바위, 꽃밭
    blob(-6, -2.5, 2.6, 1.8, 'w');
    pts([[13, -3], [14, -2], [-2, -6], [19, 2], [-16, 3], [2, 12], [15, 15], [-9, 15], [22, 6]], 'r', 'g');
    blob(12, 11, 1.6, 0.8, 'o'); blob(-10, 10, 1.2, 0.8, 'o'); blob(17, -2, 1, 0.8, 'o'); blob(-2, 9, 1, 0.6, 'o');
    // 남쪽 밭 (걸어 다닐 수 있음)
    blob(1, 12, 2.6, 1.2, 'c'); blob(8, 12.5, 2.6, 1.2, 'c'); blob(4.5, 15, 2.2, 0.9, 'c');
    // 열매 덤불 (칼로 베면 열매를 딴다)
    pts([[-4, 10], [-6, 12], [-16, 10], [14, 12], [17, 6], [-11, -8], [10, -11], [-3, -10], [21, 9], [-14, -2], [12, 15], [24, 7], [-8, 16]], 'b', 'gT');
    // 빈 들판에 흩어진 나무·바위 (몇 칸에 하나 꼴, 마을 둘레 6칸 안은 비움)
    for (let y = y0; y < y0 + rows; y++) for (let x = x0; x < x0 + cols; x++) {
      const h = ((x * 73856093) ^ (y * 19349663)) >>> 0, far = Math.hypot((x - cx) / 1.3, y - cy) > 9;
      if (far && get(x, y) === 'g') { if (h % 37 === 0) put(x, y, 'T'); else if (h % 97 === 0) put(x, y, 'r'); }
    }
    // 길: 마을에서 네 방향으로 (마을 쪽 끝은 그대로, 바깥 끝만 멀리)
    line(5, -1, 5, gy(-6), 'p'); line(4, 8, 4, gy(16), 'p', 'gTosc'); line(-1, 4, -13 + WEST, 4, 'p');
    line(-13 + WEST, 3, -13 + WEST, 3, 'p'); line(-13 + WEST, 5, -13 + WEST, 5, 'p'); line(-8 + WEST, 5, -8 + WEST, 6, 'p'); line(10, 4, gx(22), 4, 'p');
    // 동쪽 바닷가 부두 (바다로 나간 나무다리, 끝에서 낚시)
    line(gx(22), 4, gx(29), 4, 's', 'gs'); line(gx(27) + 1, 4, gx(29) + 3, 4, 'k', 'ws');
    // 마을
    VILLAGE.forEach((r, y) => [...r].forEach((ch, x) => put(x, y, ch)));
    return { x0, y0, rows: g.map(r => r.join('')) };
  }
  const MAPS = { hobbes: makeIsland() };
  const curMap = () => MAPS[scene.island] || MAPS.hobbes;
  // 지도 왼쪽·오른쪽·위·아래 끝(점)
  const worldBox = map => [map.x0 * T, (map.x0 + map.rows[0].length) * T, map.y0 * T, (map.y0 + map.rows.length) * T];
  function cellAt(map, tx, ty) {
    const row = map.rows[ty - map.y0];
    return row && row[tx - map.x0] || 'w';   // 지도 밖은 바다
  }
  // 화면에 보이는 칸 범위
  const viewTiles = () => [Math.floor(camX / T) - 1, Math.ceil((camX + CW) / T) + 1, Math.floor(camY / T) - 1, Math.ceil((camY + VH) / T) + 2];
  function drawGround(map) {
    const [a, b, c, d] = viewTiles();
    const bg = lpcGround(map);
    if (!bg) return;   // 그림이 오는 중 (바다색 바탕만)
    // LPC 땅: 미리 그려 둔 큰 그림에서 보이는 부분만 (32점 = 16칸이라 그림판 2배와 딱 맞음)
    const X0 = map.x0 - GM, Y0 = map.y0 - GM;
    const sx = Math.max(0, (a - X0) * 32), sy = Math.max(0, (c - Y0) * 32);
    const sw = Math.min(bg.width - sx, (b - a) * 32), sh = Math.min(bg.height - sy, (d - c) * 32);
    if (sw > 0 && sh > 0) ctx.drawImage(bg, sx, sy, sw, sh, X0 * T + sx / 2, Y0 * T + sy / 2, sw / 2, sh / 2);
    for (let ty = c; ty < d; ty++) for (let tx = a; tx < b; tx++) {   // 밭 작물, 부두 널빤지는 그 위에
      const ch = cellAt(map, tx, ty), x = tx * T, y = ty * T;
      // 홉스: 자연상태에는 애써 일궈도 빼앗기니 농사가 없다 → 계약 전에는 버려진 잡초밭, 리바이어던 뒤에 곡식이 자란다
      if (ch === 'c' && !lawful() && ready(LPC.plants)) { const k = ((tx * 7 + ty * 13) % 3 + 3) % 3; ctx.drawImage(LPC.plants, 256 + k * 32, 64, 32, 32, x, y, 16, 16); continue; }
      if (ch === 'c') for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
        const px = x + 2 + i * 5, py = y + 3 + r * 7;
        R(px, py + 2, 3, 1, '#5a3a1e'); R(px, py, 3, 2, '#3f7f35'); R(px + 1, py - 1, 1, 3, '#6fae45'); P(px + 1, py - 2, '#f2d14b');
      }
      if (ch === 'k') {
        for (let i = 0; i < 4; i++) { R(x, y + 1 + i * 4, T, 3, i % 2 ? '#a0703c' : '#b07e46'); R(x, y + 3 + i * 4, T, 1, '#6b4226'); }
        R(x + 1, y + 14, 2, 2, '#5a361f'); R(x + 13, y + 14, 2, 2, '#5a361f');
      }
    }
  }
  // 나무·덤불·바위·꽃 (LPC 그림)
  function drawTrees(map) {
    if (!lpcReady()) return;
    const [a, b, c, d] = viewTiles();
    for (let ty = c; ty < d + 3; ty++) for (let tx = a - 1; tx < b + 1; tx++) {   // 큰 나무는 아래 칸에서 위로 솟으므로 조금 더 넓게
      const ch = cellAt(map, tx, ty), x = tx * T, y = ty * T;
      lpcThing(map, ch, tx, ty, x, y);
    }
  }

  // LPC 나무·덤불·바위·꽃 (그림 단위 32점 → 게임 16칸: 크기를 절반으로)
  // 큰 나무 그림 [x, y, 너비, 높이] (trees.png 안 위치, 아래 끝이 땅에 닿는 곳): 참나무 3가지 색 × 모양 3가지, 키 작은 나무 3, 전나무 4
  const TREES = [
    [129, 16, 94, 93], [225, 16, 94, 100], [321, 16, 94, 125],      // 연두 참나무: 둥근 것, 밑동 굵은 것, 줄기 긴 것
    [129, 144, 94, 93], [225, 144, 94, 100], [417, 112, 94, 125],   // 밝은 참나무
    [129, 272, 94, 93], [225, 272, 94, 100], [321, 272, 94, 125],   // 짙은 참나무
    [321, 176, 94, 80], [417, 16, 94, 80], [417, 272, 94, 80],      // 키 작은 둥근 나무
    [132, 389, 85, 104], [228, 389, 85, 111], [324, 421, 85, 91], [420, 357, 85, 136]];   // 전나무
  const DEAD_TREE = [3, 274, 90, 123];   // 잎이 다 떨어진 마른 나무 (자연상태 섬에 드문드문)
  // 바위 [x, y, 너비, 높이] (rocks.png, 갈색 줄 0~127 · 회색 줄 256~383): 중간 바위 2, 넓적 바위 2
  const ROCKS = [[128, 64, 32, 32], [128, 96, 32, 32], [64, 64, 64, 32], [0, 96, 64, 32]];
  // 숲 사이 덤불·풀 (plants.png 32점 칸 [x, y])
  const BUSHES = [[0, 0], [32, 0], [64, 0], [96, 0], [128, 0], [160, 0], [192, 0], [224, 0], [0, 32], [32, 32], [64, 32], [96, 32], [128, 32], [192, 32]];
  // 풀밭 곳곳 작은 꾸밈 (밟고 지나갈 수 있음): 풀 포기 3, 버섯·들꽃 4, 조약돌 2 (조약돌은 rocks.png)
  const DECOR = [['plants', 256, 64], ['plants', 288, 64], ['plants', 320, 64], ['plants', 448, 0], ['plants', 480, 0], ['plants', 448, 32], ['plants', 480, 32], ['rocks', 160, 64], ['rocks', 160, 352]];
  function lpcThing(map, ch, tx, ty, x, y) {
    const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
    const pic = (im, sx, sy, w, hh, dx, dy) => ctx.drawImage(LPC[im], sx, sy, w, hh, dx, dy, w / 2, hh / 2);
    // 그림을 칸 가운데 아래(발 자리)에 맞춰 절반 크기로
    const foot = (im, [sx, sy, w, hh], dy = 15) => pic(im, sx, sy, w, hh, x + 8 - w / 4, y + dy - hh / 2);
    if (ch === 'r') { const [sx, sy, w, hh] = ROCKS[(h >>> 3) % ROCKS.length]; add(y + 12, () => foot('rocks', [sx, sy + ((h >>> 7) % 3 === 0 ? 256 : 0), w, hh])); return true; }
    const busy = (tx >= 0 && tx <= 9 && ty >= 0 && ty <= 5) || (HOUSES[scene.island] || []).some(o => tx >= o.x - 1 && tx <= o.x + 3 && ty >= o.y - 1 && ty <= o.y + 3);   // 오두막·마당은 비워 둔다
    if (ch === 'g' && h % 23 === 0 && !busy) {   // 풀밭 꾸밈: 23칸에 1칸 꼴
      const [im, sx, sy] = DECOR[(h >>> 5) % DECOR.length];
      add(y + 4, () => pic(im, sx, sy, 32, 32, x, y));
      return false;   // 땅은 그대로 그린다
    }
    if (ch === 'o') { add(y + 2, () => pic('flowers', (h % 9) * 32, 96 + (h >>> 5) % 2 * 32, 32, 32, x, y)); return true; }
    if (ch === 'b') {   // 열매 덤불: 딴 뒤에는 열매가 없다
      const ripe = !fx.picked[tx + ',' + ty] && !withered(tx + ',' + ty), dead = withered(tx + ',' + ty);
      add(y + 12, () => {
        if (dead) {   // 🍂 말라 죽은 덤불: 흐릿한 잎 + 갈색 마른 가지
          ctx.globalAlpha = 0.45; pic('plants', 0, 0, 32, 32, x, y); ctx.globalAlpha = 1;
          [[3, 6, 9], [6, 3, 11], [10, 5, 8], [12, 8, 6]].forEach(([bx, by, hgt]) => R(x + bx, y + by, 1, hgt, '#7a5230'));
          [[2, 12, 12]].forEach(([bx, by, w]) => R(x + bx, y + by, w, 1, '#6b4a2b'));
          return;
        }
        pic('plants', 0, 0, 32, 32, x, y);
        if (ripe) [[4, 5], [9, 4], [6, 9], [11, 8], [3, 10]].forEach(([bx, by]) => { R(x + bx, y + by, 2, 2, '#c92a4a'); P(x + bx, y + by, '#ff8fab'); });
      });
      return true;
    }
    if (ch !== 'T') return false;
    // 숲: 큰 나무는 띄엄띄엄(3칸에 1그루 꼴), 사이는 덤불로 메운다. 홀로 선 나무 칸은 늘 큰 나무
    const isT = (i, j) => cellAt(map, tx + i, ty + j) === 'T';
    const alone = !isT(-1, 0) && !isT(1, 0) && !isT(0, -1) && !isT(0, 1);
    if (alone || ((tx + ty * 2) % 3 + 3) % 3 === 0) {
      const tr = scene.island === 'hobbes' && !lawful() && h % 29 === 0 ? DEAD_TREE : TREES[(h >>> 3) % TREES.length];
      add(y + 13, () => {   // 내가 나무 뒤(위쪽)에 있으면 나무를 반투명하게 해서 내 모습이 보이게
        if (me.y < y && me.y + 16 > y - tr[3] / 2 + 4 && Math.abs(me.x - x) < 26) ctx.globalAlpha *= 0.5;
        foot('trees', tr, 16);
      });
    } else { const [sx, sy] = BUSHES[(h >>> 4) % BUSHES.length]; add(y + 10, () => pic('plants', sx, sy, 32, 32, x, y)); }
    return true;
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
    light(() => flame(x, y + 2)); glow(x + 8, y + 8, 40);
  }
  function bigFire(tx, ty) {
    const x = tx * T, y = ty * T;
    light(() => { flame(x - 2, y); flame(x + 4, y + 2); smoke(x + 6, y - 2); }); glow(x + 6, y + 6, 56);
  }
  function smoke(x, y) {
    ctx.globalAlpha *= 0.45;
    for (let i = 0; i < 4; i++) R(x + Math.sin(t / 500 + i) * 2, y - i * 4 - (t / 90 % 4), 3, 3, '#6a6a72');
    ctx.globalAlpha = 1;
  }
  // 이웃 오두막 (3×3칸: 지붕 2줄 + 벽 1줄)
  function houses() {
    (HOUSES[scene.island] || []).forEach(h => {
      const x = h.x * T, y = h.y * T, grey = h.roof === 'grey';
      add(y + 47, () => {
        (grey ? [48, 49, 50] : [52, 53, 54]).forEach((i, c) => tile('town', i, x + c * T, y));
        (grey ? [60, 61, 62] : [64, 65, 66]).forEach((i, c) => tile('town', i, x + c * T, y + T));
        (grey ? [76, 89, 88] : [72, 85, 84]).forEach((i, c) => tile('town', i, x + c * T, y + 2 * T));
      });
    });
  }
  function hut() {
    const x = T, y = T;   // 1~3칸, 1~3줄: 지붕 2줄 + 벽 1줄
    const open = has('robbed'), locked = has('locked');
    add(y + 47, () => {
      [52, 53, 54].forEach((i, c) => tile('town', i, x + c * T, y));
      [64, 65, 66].forEach((i, c) => tile('town', i, x + c * T, y + T));
      tile('town', 72, x, y + 2 * T);
      tile('town', open ? 74 : 85, x + T, y + 2 * T);
      tile('town', 84, x + 2 * T, y + 2 * T);
      if (open) R(x + T + 5, y + 2 * T + 6, 6, 9, '#120c08');
      if (locked) { R(x + T + 2, y + 2 * T + 8, 12, 2, '#3a2414'); R(x + T + 2, y + 2 * T + 8, 12, 1, '#6b4226'); }
      if (locked) R(x + 2 * T + 4, y + 2 * T + 4, 8, 7, 'rgba(20,24,40,.75)');
    });
    if (!locked) light(() => { ctx.globalAlpha *= 0.55; R(x + 2 * T + 4, y + 2 * T + 4, 8, 7, '#ffe08a'); ctx.globalAlpha = 1; });
  }
  function field() {
    const x = 6 * T, y = 4 * T, trampled = has('raided') || has('field-lost');
    add(-1e4, () => {   // 밭은 땅바닥이라 언제나 인물 밑에 그린다
      if (!lpcReady()) return;
      // 홉스 섬 계약 전: 애써 일궈도 빼앗기니 버려진 잡초밭 (먹을 것이 없다). 리바이어던 뒤에야 곡식이 자란다 (docs/content.md)
      if (scene.island === 'hobbes' && !lawful()) {
        if (!ready(LPC.plants)) return;
        // 네모난 흙바닥·밭둑 없이 잡초 포기를 들쭉날쭉 흩어 풀밭과 이어지게 (네모 칸이 덧붙인 것처럼 보였다)
        const tufts = [[0.1, 0.0], [1.0, -0.15], [1.9, 0.05], [0.45, 0.85], [1.45, 0.95], [2.3, 0.8], [-0.4, 0.45], [2.75, 0.3], [0.9, 1.45], [1.95, 1.4]];
        tufts.forEach(([tx, ty], i) => {
          const k = i % 3, sz = i < 6 ? T : T * 0.75, ox = x + tx * T + (T - sz) / 2, oy = y + ty * T + (T - sz);
          ctx.globalAlpha = i < 6 ? 1 : 0.85; ctx.drawImage(LPC.plants, 256 + k * 32, 64, 32, 32, ox, oy, sz, sz); ctx.globalAlpha = 1;
        });
        // 쓰러진 옛 울타리 말뚝 두 개 (여기가 예전엔 밭이었다는 흔적)
        R(x + 1, y + 2 * T - 6, 2, 5, '#6b4a2b'); R(x + 3 * T - 4, y + 3, 5, 2, '#6b4a2b');
        return;
      }
      // LPC 흙 위에 갈아 놓은 밭
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) ctx.drawImage(LPC.terrain, 96 + (c % 2) * 32, 96, 32, 32, x + c * T, y + r * T, T, T);
      R(x, y, 3 * T, 1, '#4b2e17'); R(x, y + 2 * T - 1, 3 * T, 1, '#4b2e17'); R(x, y, 1, 2 * T, '#4b2e17'); R(x + 3 * T - 1, y, 1, 2 * T, '#4b2e17');
      for (let r = 0; r < 3; r++) {
        const ry = y + 6 + r * 9;
        R(x + 4, ry + 4, 3 * T - 8, 1, '#b5763f');          // 고랑
        for (let i = 0; i < 7; i++) {
          const px = x + 5 + i * 6;
          if (trampled && (i + r) % 3 !== 1) { R(px, ry + 2, 3, 1, '#7a5030'); P(px + 1, ry + 1, '#6b8f3a'); continue; }
          R(px, ry, 3, 3, '#1f4a2a');                       // 바깥선
          R(px + 1, ry, 1, 3, '#4f9a3a'); P(px, ry + 1, '#6fbf4a'); P(px + 2, ry + 1, '#6fbf4a');
          P(px + 1, ry - 1, '#f2d14b');                     // 이삭
        }
      }
    });
  }
  function wallTiles(c0, c1) {
    const y = T;
    add(y + 15, () => {
      for (let c = c0; c <= c1; c++) tile('town', c === c0 ? 99 : c === c1 ? 101 : 100, c * T, y);
    });
  }
  function table(tx, ty, signed) {
    const x = tx * T, y = ty * T;
    add(y + 14, () => {
      tile('dun', 72, x, y);
      R(x + 4, y + 2, 8, 6, OUT); R(x + 5, y + 3, 6, 4, '#f3e5c0'); R(x + 6, y + 4, 4, 1, '#b39b6a');
      if (signed) R(x + 9, y + 5, 2, 2, '#c1121f');
    });
  }
  function weaponPile(tx, ty) {
    const x = tx * T, y = ty * T;
    add(y + 12, () => { tile('dun', 104, x - 4, y + 2); tile('dun', 117, x + 3, y + 2); tile('dun', 131, x + 8, y + 1); });
  }
  function crate(tx, ty) {
    const x = tx * T, y = ty * T;
    add(y + 15, () => tile('dun', 66, x, y + 2));
  }
  function deer(px, py, left) { add(py + 14, () => beastArt('deer', px, py, 0, 0, left) || ctx.drawImage(sprite('deer', DEER, { A: '#d7c4a3', D: '#a0703c', E: '#222', W: '#f5f5f5', K: '#5a361f' }, left), px - 1, py + 3)); }
  function deerDown(px, py) { add(py + 14, () => {
    if (beastImg('deer')) {   // 쓰러진 사슴 (LPC 그림을 뒤집어 납작하게)
      ctx.save(); ctx.translate(0, py + 4); ctx.scale(1, -0.55); ctx.translate(0, -py - 8); const ok = beastArt('deer', px, py, 0, 0, true); ctx.restore(); if (ok) return;
    }
    R(px + 1, py + 9, 14, 6, OUT); R(px + 2, py + 10, 12, 4, '#a0703c'); P(px + 13, py + 9, '#d7c4a3'); }); }
  function rabbit(px, py) { add(py + 14, () => beastArt('rabbit', px, py, 1, 0, false) || ctx.drawImage(sprite('rabbit', RABBIT, { A: '#d0d0d0', W: '#e8e8e8', E: '#333' }), px + 3, py + 8)); }
  function item(px, py, kind) {
    add(py + 16, () => {
      if (kind === 'meat') { R(px, py, 5, 4, OUT); R(px + 1, py + 1, 3, 2, '#a0522d'); P(px + 4, py + 1, '#fff'); }
      if (kind === 'coin') { R(px, py, 4, 4, OUT); R(px + 1, py + 1, 2, 2, '#f5c518'); }
      if (kind === 'stone') { R(px, py, 8, 5, OUT); R(px + 1, py + 1, 6, 3, '#9aa5b1'); }
      if (kind === 'bag') { R(px, py, 5, 5, OUT); R(px + 1, py + 1, 3, 3, '#c9a227'); }
      if (kind === 'berry') { R(px, py, 5, 4, OUT); R(px + 1, py + 1, 3, 2, '#d6336c'); P(px + 1, py + 1, '#ff8fab'); }
      if (kind === 'fish') { R(px, py, 7, 4, OUT); R(px + 1, py + 1, 4, 2, '#74c0fc'); P(px + 5, py + 1, '#4dabf7'); P(px + 5, py + 2, '#4dabf7'); P(px + 1, py + 1, '#111'); }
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
    'note': ['..##.', '..#.#', '..#..', '###..', '##...'],
    'drop': ['..#..', '.###.', '#####', '#####', '.###.'],
    'berry': ['...#.', '..#..', '.##..', '####.', '.##..']
  };
  const GCOL = { '!': '#e03131', 'x': '#e03131', 'heart': '#e03131', 'crown': '#e0a800', 'ok': '#2f9e44', 'drop': '#339af0', 'berry': '#c2255c', 'z': '#5c7cfa' };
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
  const RAIDERS = [[10.4, 0.3, 'right'], [11.3, 0, 'down'], [12.1, 0.4, 'left']];   // h3 멀리 모인 무리 (칸)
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
  function ch(p, look, extra = {}) { if (skipMe && look === ME) return p; chara(p.x, p.y, Object.assign({ look, dir: p.dir, walk: p.walk }, extra)); return p; }
  const still = (tx, ty, dir) => ({ x: tx * T, y: ty * T, walk: false, dir });
  function fly(k, a, b, kind) { if (k > 0 && k < 1) item(L(a[0], b[0], k), L(a[1], b[1], k) - Math.sin(k * Math.PI) * 8, kind); }
  const shake = (on) => on && tick(60) % 2 ? 1 : 0;

  // ---------- 홉스 섬: 인물 자리와 찾아갈 곳 (칸 단위) ----------
  const CROWD = [[1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6]];
  const FOLLOW = [[4, 6], [5, 6], [6, 6], [7, 6]];
  const SOLDIERS = [[2.5, 5.2], [3.5, 5.2]];
  const WORKERS = [[4, 2.4], [5, 2.4]];
  function crowdAt(o = {}) {
    CROWD.forEach(([x, y], i) => chara(x * T, y * T, { look: VILL[i], dir: 'up', spear: (o.spear && i % 2 === 1) || stillArmed(i), raise: o.raise && i % 2 === 0 }));
  }
  const crowdEmo = (g) => CROWD.forEach(([x, y], i) => { const e = g(i); if (e) emo(x * T, y * T, e); });
  // npc: ❗ 가 뜨는 곳, stand: 대화할 때 내가 서는 곳, face: 그때 바라보는 방향
  const SPOTS = {
    // knock: 상대가 내 오두막 문을 두드리며 기다린다. 내가 다가가면 돌아서서 옆으로 비켜 선다(3.3, 4)
    h1: { npc: [2.4, 4], stand: [2, 4], face: 'right', knock: [3.3, 4] },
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
  const SPAWN = { hobbes: [7, 6] };   // 처음엔 마을 아래쪽 (내 오두막에서 조금 떨어진 곳)

  // ---------- 섬 주민과 동물 (마을 밖을 돌아다닌다. 주민은 💬를 누르면 한마디. 대사는 data/cards.js 의 TALK) ----------
  // at: 사는 곳(칸). 그 근처 roam 칸 안에서 천천히 걸어 다닌다
  const FOLK = {
    hobbes: [
      // 주민 14명: 여성 7명(여자아이 포함)·남성 7명. 맞서 싸우는 사람과 사정하는 사람도 남녀가 고루 섞이게 했다
      { id: 'fisher', at: [24, 4], roam: 1, dir: 'right', look: look('#3a2a1a', '#4bacc6', { pants: '#5c5346', lpc: 'fisher' }) },          // 동쪽 부두 (남)
      { id: 'woodcutter', at: [4, -8], roam: 2, dir: 'down', look: look('#5a3418', '#a0522d', { style: 'tail', pants: '#4a3a2a', lpc: 'woodcutter' }) },   // 북쪽 벌목터 (여)
      { id: 'grandma', at: [-11, 2], roam: 1, dir: 'down', look: look('#f1efea', '#8064a2', { bun: 1, skirt: '#5c3f7a', cane: 1, lpc: 'grandma' }) },   // 서쪽 이웃 (여)
      { id: 'child', at: [-10, 6], roam: 2, dir: 'left', look: look('#2a2328', '#f79646', { kid: 1, style: 'tail', lpc: 'child' }) },          // (여자아이)
      { id: 'mother', at: [-11, 5], roam: 2, dir: 'right', look: look('#8a4a2a', '#c0504d', { style: 'long', skirt: '#7a3030', lpc: 'mother' }) },   // (여)
      { id: 'farmer', at: [5, 13], roam: 2, dir: 'down', look: look('#a0522d', '#9bbb59', { hat: '#d9b45a', lpc: 'farmer' }) },             // 남쪽 밭 (남)
      { id: 'gatherer', at: [-5, 9], roam: 2, dir: 'left', look: look('#3a2a1a', '#d4a017', { pants: '#6b5a2a', lpc: 'gatherer' }) },         // 열매 덤불 (남)
      { id: 'hunter', at: [15, -1], roam: 2, dir: 'left', look: look('#7a4a2a', '#5a6a3a', { style: 'long', band: '#8b5a2b', pants: '#3a3020', lpc: 'hunter' }) },   // 북동쪽 숲 가 (여)
      { id: 'wanderer', at: [12, 7], roam: 3, dir: 'down', look: look('#8a8580', '#7f6a5a', { beard: '#bdb6ad', lpc: 'wanderer' }) },          // 길을 떠돎 (남)
      { id: 'youth', at: [17, 9], roam: 2, dir: 'left', look: look('#d9a441', '#4f81bd', { lpc: 'youth' }) },                                   // 남동쪽 언덕 (남)
      { id: 'smith', at: [9, -3], roam: 1, dir: 'down', look: look('#8a5a2a', '#6c7682', { style: 'bob', belt: '#5a3a20', pants: '#3a3a44', lpc: 'smith' }) },   // 마을 북동쪽 (여)
      { id: 'carpenter', at: [11, -5], roam: 2, dir: 'left', look: look('#6b3e22', '#c9a227', { beard: '#6b3e22', pants: '#5c5346', lpc: 'carpenter' }) },          // 숲 가 (남)
      { id: 'herbalist', at: [-12, -5], roam: 2, dir: 'right', look: look('#b0a8a0', '#2a9d8f', { pants: '#4a5a3a', lpc: 'herbalist' }) },     // 연못가 (남)
      { id: 'potter', at: [-2, 14], roam: 2, dir: 'up', look: look('#5a3418', '#c06a4a', { style: 'tail', skirt: '#8a4a3a', lpc: 'potter' }) }   // 남쪽 들판 (여)
    ].map(v => Object.assign(v, { at: ['grandma', 'child', 'mother'].includes(v.id) ? [v.at[0] + WEST, v.at[1]] : gp(v.at), roam: Math.round(v.roam * 1.5) })).map(v => Object.assign(v, { x: v.at[0], y: v.at[1], wait: 1 + Math.random() * 3 }))   // 서쪽 이웃 셋은 오두막과 함께 옮김
  };
  const ANIMALS = {
    hobbes: [
      { kind: 'deer', at: [4.5, -7.6], roam: 2 }, { kind: 'deer', at: [12, 0], roam: 2 }, { kind: 'deer', at: [-10, -2], roam: 2 }, { kind: 'deer', at: [17, 13], roam: 2 },
      { kind: 'rabbit', at: [7, -3], roam: 3 }, { kind: 'rabbit', at: [-3, 7], roam: 2 }, { kind: 'rabbit', at: [10, 9], roam: 3 },
      { kind: 'rabbit', at: [20, 0], roam: 2 }, { kind: 'rabbit', at: [0, 10], roam: 2 }, { kind: 'rabbit', at: [13, 6], roam: 2 },
      { kind: 'boar', at: [16, -3], roam: 2 }, { kind: 'boar', at: [-13, -3], roam: 2 }, { kind: 'boar', at: [20, 10], roam: 2 }   // 맞서는 멧돼지
    ].map(v => Object.assign(v, { at: gp(v.at), roam: Math.round(v.roam * 1.5) })).map(v => Object.assign(v, { x: v.at[0], y: v.at[1], side: 'right', wait: Math.random() * 3 }))
  };
  [STR, NB, TAX, SOL, AGI].concat(RAID_LOOKS, VILL, ...Object.values(FOLK).map(l => l.map(v => v.look))).forEach(npcImg);   // 그림을 미리 받아 둔다
  const folk = () => (FOLK[scene.island] || []).filter(v => !v.dead);   // 쓰러진 주민은 빼고
  const allAnimals = () => ANIMALS[scene.island] || [];
  // 밤에는 동물들이 굴·숲속으로 들어가 잠든다: 지도에서 사라지고 사냥할 수 없다 (아침이면 돌아옴)
  const animals = () => (dayData() && dayPhase().night ? [] : allAnimals().filter((a, i) => { const s = scarce(); return a.fight || !(s && s.hide && hash01('a' + i) < s.hide); }));   // 먹을 것이 줄면 짐승도 숨는다
  function talkOf(v) {
    const d = window.TALK && window.TALK[scene.island] && window.TALK[scene.island][v.id];
    return d || { name: '주민', before: '…', after: '…' };
  }
  // ---------- ⚔️ 사냥과 싸움 (홉스 섬. 문장과 수치는 data/cards.js 의 FIGHT) ----------
  // 자연상태: 칼로 동물을 사냥하거나 주민의 먹을 것을 빼앗을 수 있다. 빼앗으면 주민이 나를 피하고, 얼마 뒤 보복이 온다.
  // 리바이어던(주권자)이 생긴 뒤에는 주민을 공격하려 하면 병사가 막아선다.
  const fightData = () => window.FIGHT && window.FIGHT[scene.island];
  const fx = { robbed: {}, wary: false, raids: 0, raidAt: 0, raider: null, swing: 0, guard: 0, drops: [], picked: {}, graves: [], talked: {}, grazed: {}, clock: 0, thirst: 0, hunger: 0, deaths: 0 };
  function resetFight() {
    Object.assign(fx, { hunger: 0, hungerWarned: false, waryAt: 0, homeAt: 0, homeSoon: false, homeThief: null, fish: null, picked: {}, robbed: {}, wary: false, raids: 0, raidAt: 0, raider: null, task: null, foeBack: null, swing: 0, guard: 0, drops: [], shake: 0, spark: null, meHit: 0,
      clock: (dayData() && dayData().start) || 0, phaseKey: '', visitor: false, visitorDone: false, lastCard: null, duskN: 0, thirst: 0, thirstWarned: false, hungerT: 0, thirstT: 0, needSaid: 0, busy: null, sleep: null, sleptN: 0, nightRaidC: 0, nightRaidN: 0,
      brawl: null, brawlC: 0, deaths: 0, graves: [], claim: null, claimCool: 0, talked: {}, lonely: false, grazed: {}, scream: null, actKind: null });
    allAnimals().forEach(a => { a.gone = false; a.died = 0; a.scare = 0; a.hp = undefined; a.fight = null; });
    (FOLK[scene.island] || []).forEach(v => {
      if (!v.home) v.home = { at: v.at, roam: v.roam };
      Object.assign(v, { scare: 0, hp: undefined, fight: null, dead: false, claim: false, brawl: null, goPath: null, bag: false, at: v.home.at, roam: v.home.roam, x: v.home.at[0], y: v.home.at[1], to: null });
    });
  }
  const lawful = () => has('leviathan');
  // ✋ 무기를 광장에 내려놓은 뒤에는 빈손. 사냥할 때만 사냥용 창을 쓴다
  const bare = () => has('weapons-down');
  const wpn = () => bare() ? 'spear' : ME.weapon;
  // 계약을 의논하는 동안(직접 하는 일 중·무기를 내려놓은 뒤)에는 싸움·습격·도둑이 새로 생기지 않는다
  const truce = () => !!fx.task || bare();
  // 😌 사건은 한 번에 하나: 주민 싸움·오두막 도둑·습격 중 하나가 진행 중이거나, 끝난 뒤 calm 초 동안은 다음 사건이 기다린다 (FIGHT.calm)
  // homeSoon: '쫓아내기'만 남아 곧 도둑이 올 차례이면, 그 사이에 새 싸움·습격이 끼어들지 않는다
  const calm = () => !fx.homeSoon && !fx.brawl && !fx.homeThief && !fx.raider && performance.now() > (fx.calmUntil || 0);
  const quiet = () => { fx.calmUntil = performance.now() + (((fightData() && fightData().calm) || 20) * 1000); };
  const raidDelay = () => ((fightData() && fightData().revenge.delay) || 15) * 1000;
  let onFight = null;
  // 히트박스: 내 몸 가운데에서 reach칸 안, 바라보는 쪽 앞 부채꼴(좌우 arc°씩)에 몸 가운데가 들어오면 맞는다. 가장 가까운 하나
  // 무기마다 다르다 (data/cards.js 의 WEAPONS: 창은 멀리·좁게, 몽둥이는 가깝게·넓게). 아주 가까우면(0.6칸) 어느 쪽이든 맞는다
  function weaponReach() {
    const w = ((window.WEAPONS && window.WEAPONS.list) || []).find(x => x.id === wpn()) || {};
    return [w.reach || 1.45, Math.cos((w.arc || 80) * Math.PI / 180)];
  }
  function swingList() {
    const r = fx.raider, raiderOk = r && (r.phase === 'come' || r.phase === 'raise' || (r.phase === 'stab' && !r.done));
    const list = [...animals().filter(a => !a.gone).map(v => ({ v, x: v.x * T, y: v.y * T })), ...folk().map(v => ({ v, x: v.x * T, y: v.y * T }))];
    if (raiderOk) list.push({ raider: r, x: r.x, y: r.y });
    const h = fx.homeThief;
    if (h && h.phase !== 'flee') list.push({ home: h, x: h.x, y: h.y });
    return list;
  }
  // 앞에 아무도 없는데 바로 옆·뒤(1.3칸 안)에 누가 있으면 그쪽으로 돌아서서 휘두른다 (옆에 붙은 토끼를 아무리 쳐도 안 맞던 문제)
  function autoFace() {
    if (swingHit()) return;
    const cx = me.x + 8, cy = me.y + 9;
    let best = null, bd = 1.3 * T;
    swingList().forEach(o => { const d = Math.hypot(o.x + 8 - cx, o.y + 9 - cy); if (d < bd) { bd = d; best = o; } });
    if (!best) return;
    const dx = best.x + 8 - cx, dy = best.y + 9 - cy;
    me.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  function swingHit() {
    const reach = hitReach(me.dir), cx = me.x + 8, cy = me.y + 9;
    let best = null, bd = 1e9;
    swingList().forEach(o => {
      const d = inFront(o, me.dir, cx, cy, reach);
      if (d !== null && d < bd) { bd = d; best = o; }
    });
    return best;
  }
  // o 가 (cx, cy)에서 dir 쪽 부채꼴 안, reach 점 안에 있으면 그 거리(점), 아니면 null. 아주 가까우면(0.6칸) 어느 쪽이든 들어온다
  function inFront(o, dir, cx, cy, reach) {
    const [ux, uy] = DIRS[dir] || [0, 1], cosA = weaponReach()[1];
    const dx = o.x + 8 - cx, dy = o.y + 9 - cy, d = Math.hypot(dx, dy);
    if (d > reach) return null;
    if (d > 0.6 * T && (dx * ux + dy * uy) / d < cosA) return null;   // 부채꼴 밖(옆·등 뒤)은 안 맞음
    return d;
  }
  // 맞는 거리(점): data/cards.js 의 reach 와, 무기 그림 끝이 실제로 나가는 거리(+ 상대 몸 반쪽 6점) 중 큰 쪽.
  // 그림에서 무기가 상대 몸에 닿아 보이는데 안 맞던 문제 (창은 그림이 reach 보다 10점쯤 더 길었다)
  const hitReach = dir => Math.max(weaponReach()[0] * T, tipReach(wpn(), fx.move || 0, dir) + 6);
  // 무기 그림의 끝: 이 동작의 모든 칸에서, 바라보는 쪽 부채꼴 안에 그려진 점 가운데 몸 가운데(+8, +9)에서 가장 먼 거리. 한 번 재면 기억
  const TIP = {}, PIX = new Map();
  function pixelsOf(im) {
    if (!PIX.has(im)) { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); PIX.set(im, { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data }); }
    return PIX.get(im);
  }
  function tipReach(w, m, dir) {
    const sword = !WEAPON_MOVES[w], ms = movesOf(w), mi = (m || 0) % ms.length, key = w + mi + dir;
    if (key in TIP) return TIP[key];
    const im = sword ? (SWORD.complete && SWORD.naturalWidth ? SWORD : null) : weaponImg(w);
    if (!im) return 0;   // 그림이 아직 안 왔으면 재지 않고 reach 만 쓴다 (다음에 다시 잼)
    let P; try { P = pixelsOf(im); } catch (e) { return (TIP[key] = 0); }
    const [ux, uy] = DIRS[dir] || [0, 1], cosA = weaponReach()[1], r = HERO_ROW[dir] ?? 2, M = ms[mi];
    let best = 0;
    const scan = (sx, sy, size, ox, oy) => {   // 그림판 (sx, sy)에서 size 점 칸을 반 크기로 (ox, oy)에 그렸을 때
      for (let j = 0; j < size; j += 2) for (let i = 0; i < size; i += 2) {
        if (P.d[((sy + j) * P.w + sx + i) * 4 + 3] < 60) continue;
        const x = ox + i / 2, y = oy + j / 2, d = Math.hypot(x, y), al = x * ux + y * uy;
        if (al > best && d > 0 && al / d >= cosA) best = al;
      }
    };
    if (sword) for (const k of (dir === 'up' ? SWORD_UP : M.fr)) [0, 512].forEach(l => scan(k * 128, l + r * 128, 128, -32, -41));
    else M.fr.forEach(([bf, wf], k) => {
      const F = M.F, pu = pushOf(M, k, dir);
      [r, 4 + r].forEach(row => scan(wf * F, M.wy + row * F, F, -F / 4 + ux * pu, -25 - (F - 64) / 4 + uy * pu));
    });
    return (TIP[key] = best);
  }


  const STAB_LEN = 320, STAB_HIT = 130;   // 칼 한 번 베기 0.32초, 0.13초에 닿음
  // 뒤로 밀려나기 (갈 수 없는 칸이면 덜 밀림)
  function knock(v, [dx, dy], dist) {
    const d = Math.hypot(dx, dy) || 1;
    for (let k = dist; k > 0.05; k -= 0.15) {
      const nx = v.x + dx / d * k, ny = v.y + dy / d * k;
      if (!blocked(Math.round(nx), Math.round(ny), v)) { v.kb = { fx: v.x, fy: v.y, tx: nx, ty: ny, t: performance.now() }; v.to = null; return; }
    }
  }
  // 밀려나는 중이면 위치를 옮긴다 (0.15초)
  function knockMove(v) {
    if (!v.kb) return false;
    const q = Math.min(1, (performance.now() - v.kb.t) / 150);
    v.x = v.kb.fx + (v.kb.tx - v.kb.fx) * q; v.y = v.kb.fy + (v.kb.ty - v.kb.fy) * q;
    if (q >= 1) v.kb = null;
    return true;
  }
  // 주민·습격자의 칼: 주인공과 같은 LPC 장검 그림. pose: 0~1 = 베는 중(진행), 'raise' = 뒤로 젖혀 치켜듦, 그 밖 = 앞으로 쥐고 있음
  // 몸 그림(heroFrame 의 베기 줄)과 같은 칸을 겹쳐야 칼이 손에 붙는다
  function swordAt(px, py, dir, pose) {
    if (!SWORD.complete || !SWORD.naturalWidth) return;
    const f = typeof pose === 'number' ? stabFrame(pose, dir) : pose === 'raise' ? 1 : 0, sy = (HERO_ROW[dir] ?? 2) * 128;
    // 몸(64점 칸 → 32)과 같은 비율·같은 자리
    add(py + 14.9, () => ctx.drawImage(SWORD, f * 128, sy, 128, 128, px - 24, py - 32, 64, 64));         // 몸 뒤로 가는 칼
    add(py + 15.1, () => ctx.drawImage(SWORD, f * 128, sy + 512, 128, 128, px - 24, py - 32, 64, 64));   // 몸 앞으로 오는 칼
  }
  // 베는 동안 몸이 살짝 앞으로 (픽셀)
  const swingLunge = q => q > 0.2 && q < 0.6 ? 2 : q >= 0.6 ? Math.round(2 * (1 - (q - 0.6) / 0.4)) : 0;
  // ⚔️ 버튼·X 키: 바라보는 쪽으로 칼을 휘두른다. 앞에 아무도 없으면 허공을 가른다
  function fight() {
    if (!canMove() || !fightData() || fx.swing) return false;
    me.path = []; me.autoTalk = null;
    autoFace();
    const t0 = performance.now();
    fx.move = fx.swingEnd && t0 - fx.swingEnd < COMBO_GAP ? ((fx.move || 0) + 1) % movesOf(wpn()).length : 0;
    // 위를 볼 때: 단검은 베기만 (찌르기 위쪽 그림이 비어 있어 아무것도 안 보였다)
    const UP_MOVE = { dagger: 0 };
    if (me.dir === 'up' && UP_MOVE[wpn()] !== undefined) fx.move = UP_MOVE[wpn()];
    const ms = movesOf(wpn()), M = ms[fx.move % ms.length];
    fx.swing = t0; fx.swingLen = M.len;
    if (window.Sound) window.Sound.play('swish');
    if (M.twice) setTimeout(() => { if (fx.swing === t0 && window.Sound) window.Sound.play('swish'); }, M.len * 0.5);   // 되돌려 벨 때 한 번 더 휙
    // 맞았는지는 칼이 닿는 순간(동작마다 0.19~0.24초)에, 그때 내 앞 부채꼴 안에 있는지로 판단한다
    setTimeout(() => {
      if (!fx.swing) return;
      const h = swingHit();
      if (h && h.raider) repel(h.raider); else if (h && h.home) repelHome(h.home); else if (h) hitDone(h.v); else gatherFront();
    }, M.hit);
    setTimeout(() => { if (fx.swing === t0) { fx.swing = 0; fx.swingEnd = performance.now(); } }, M.len);
    return true;
  }
  function hitDone(v) {
    const t0 = performance.now();
    if (v.fight && t0 < v.fight.guard) {   // 방금 맞은 사람은 잠깐 칼을 막아 낸다 (챙 소리)
      fx.spark = { t: t0, x: v.x * T + 8, y: v.y * T + 8, block: true };
      if (window.Sound) window.Sound.play('block');
      return;
    }
    // 타격감: 맞은 쪽이 깜빡이며 뒤로 밀리고, 화면이 짧게 흔들린다 (맞서 싸우는 사람은 조금만 밀림)
    v.hit = t0; fx.shake = t0; fx.spark = { t: t0, x: v.x * T + 8, y: v.y * T + 8 };
    knock(v, [v.x - me.x / T, v.y - me.y / T], v.fight || folkSpec(v).fight ? 0.25 : 0.6);
    if (window.Sound) window.Sound.play('hit');
    if (!onFight || !fightData() || !canMove()) return;   // 그사이 대화·지도로 넘어갔으면 없던 일
    const now = performance.now(), show = r => { if (r && r.d) pop = { t: now, d: r.d }; };
    if (v.kind) {   // 동물 사냥. 멧돼지는 체력이 남아 있으면 맞서 들이받는다
      const bs = beastSpec(v);
      if (bs) {
        if (v.hp === undefined) v.hp = bs.hp;
        v.hp -= 1;
        if (v.hp > 0) {
          const first = !v.fight;
          v.fight = { phase: 'come', t: now, guard: now + 600 };
          if (first && bs.line && onSay) onSay(bs.name, bs.line, true);
          return;
        }
        v.fight = null;
      }
      const r = onFight({ kind: 'hunt', what: v.kind });
      if (r && r.ok) { v.gone = true; v.died = now; ate(); fx.drops.push({ x: v.x * T + 5, y: v.y * T + 8, t: now }); } else v.scare = now + 3000;
      return show(r);
    }
    if (lawful()) { v.scare = now + 4000; fx.guard = now; return show(onFight({ kind: 'guarded' })); }   // 계약 뒤: 병사가 막아선다
    if (fx.robbed[v.id]) return kill(v, false);   // 이미 빌며 다 내준 사람을 또 치면 죽는다
    // 주민마다 반응이 다르다: 맞서 싸우는 사람은 체력이 남아 있는 동안 반격한다
    const spec = folkSpec(v);
    if (v.hp === undefined) v.hp = spec.hp || 1;
    v.hp -= 1;
    if (v.hp <= 0 && spec.fight) return kill(v, true);   // 끝까지 맞서던 사람은 쓰러져 죽고, 지니던 먹을 것은 내 차지
    if (v.hp > 0 && spec.fight) {
      const first = !v.fight;
      v.fight = { phase: 'come', t: now, guard: now + 700, first: !!(v.fight && v.fight.first) };   // 먼저 덤빈 사람이면 계속 그 설명
      if (first && spec.line && onSay) onSay(talkOf(v).name, spec.line, true);
      return;
    }
    if (v.hp > 0) { v.scare = now + 2500; const F = fightData(); if (F.fleeLine && onSay) onSay(talkOf(v).name, F.fleeLine, true); return; }   // 처음엔 달아난다 (다시 맞으면 빌며 내준다)
    v.fight = null; v.scare = now + 4000;
    fx.robbed[v.id] = true; fx.wary = true; fx.raids += 1;
    if (!fx.raidAt) fx.raidAt = now + raidDelay();
    ate();
    show(onFight({ kind: 'rob', name: talkOf(v).name, plead: spec.plead }));
  }
  // ☠️ 내가 주민을 죽였을 때: 무덤이 남고, 마을 사람들이 나를 경계하며, 원수 갚기 습격이 앞당겨진다
  // fought: 맞서 싸우다 죽음(지니던 먹을 것을 얻음) / 아니면 이미 다 내준 사람을 친 것
  function kill(v, fought) {
    const now = performance.now();
    v.dead = true; v.fight = null; fx.deaths += 1;
    if (fx.claim && fx.claim.v === v) { if (!fx.claim.met && onClaim) onClaim(); fx.claim = null; }
    if (fx.brawl && (fx.brawl.a === v || fx.brawl.v === v || fx.brawl.h === v)) endBrawl();
    fx.graves.push({ x: Math.round(v.x), y: Math.round(v.y), t: now, look: v.look, dir: v.dir, px: v.x * T, py: v.y * T });   // 쓰러진 몸을 잠깐 보여 준 뒤 무덤
    fx.robbed[v.id] = true; fx.wary = true; fx.raids += 1;
    fx.raidAt = fx.raidAt ? Math.min(fx.raidAt, now + raidDelay() / 2) : now + raidDelay() / 2;
    fx.scream = { t: now, x: v.x * T + 8, y: v.y * T + 8 };
    folk().forEach(o => { if (Math.hypot(o.x - v.x, o.y - v.y) < 8) o.scare = now + 6000; });   // 본 사람들은 달아난다
    if (window.Sound) window.Sound.play('toll');
    if (fought) ate();
    const r = onFight({ kind: 'kill', name: talkOf(v).name, fought });
    if (r && r.d) pop = { t: now, d: r.d };
  }
  const beastSpec = v => fightData() && fightData().beast && fightData().beast[v.kind];
  // 아무도 안 맞았으면: 앞 칸이 열매 덤불이면 열매를 따고, 물이면 낚싯줄을 드리운다
  function gatherFront() {
    if (!onFight || !fightData() || !canMove()) return;
    const [ux, uy] = DIRS[me.dir], [tx, ty] = tileOf(me.x, me.y), gx = tx + ux, gy = ty + uy, key = gx + ',' + gy;
    const ch = cellAt(curMap(), gx, gy), now = performance.now();
    if (ch === 'b' && ripe(key, fx.picked)) interact('pick');
    else if (ch === 'w' && !fx.fish) interact(isSea(gx, gy) ? 'fish' : 'drink');
  }
  // 낚시: 1.8초 기다리면 물고기가 문다. 그사이 움직이면 그만둔다
  function tickFish() {
    const f = fx.fish;
    if (!f) return;
    if (!canMove() || Math.hypot(me.x - f.x, me.y - f.y) > 2) { fx.fish = null; return; }
    const now = performance.now();
    if (now - f.t > 1800) {
      fx.fish = null;
      const s = scarce();
      if (s && s.fishFail && Math.random() < s.fishFail) { if (onSay && fightData().scarceFish) onSay('나', fightData().scarceFish, true); return; }   // 물고기도 잘 안 잡힌다
      const r = onFight && onFight({ kind: 'gather', what: 'fish' });
      if (r && r.ok) { ate(); fx.drops.push({ x: f.bx - 3, y: f.by - 2, t: now, kind: 'fish' }); }
      if (r && r.d) pop = { t: now, d: r.d };
    }
  }
  const folkSpec = v => (fightData() && fightData().folk && fightData().folk[v.id]) || { hp: 1 };
  // 맞서 싸우는 주민: 다가와서 → 칼을 치켜들고(0.45초) → 벤다 → 잠깐 쉬고 다시. 내가 멀리(5칸) 달아나면 포기
  function tickCounter(v, dt, now) {
    const f = v.fight, dx = me.x / T - v.x, dy = me.y / T - v.y, d = Math.hypot(dx, dy);
    v.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    v.side = dx > 0 ? 'right' : 'left';
    v.walk = false; v.to = null;
    if (d > (v.claim ? 11 : 5)) { v.fight = null;   // 연못을 막는 사람은 건너편까지 쫓아온다
      v.scare = now + 1500; return; }
    if (f.phase === 'warn') { if (now - f.t > 700) { f.phase = 'come'; f.t = now; } return; }   // 먼저 덤비기 전에 멈칫 (!)
    if (f.phase === 'come') {
      if (d > 1.05) {
        const s = PACE.hurry * dt, nx = v.x + dx / d * s, ny = v.y + dy / d * s; v.spd = PACE.hurry;
        // 주민은 물·나무를 피해 길을 찾아온다 (0.5초마다 다시 찾음). 곧장 가다 연못가에 걸려 못 오던 문제
        if (!v.kind && d > 1.6 && now - (f.pathT || 0) > 500) { f.path = findPath(...tileOf(me.x, me.y), [Math.round(v.x), Math.round(v.y)]); f.pathT = now; }
        if (!v.kind && d > 1.6 && f.path && f.path.length) {
          const gx = f.path[0][0] / T - v.x, gy = f.path[0][1] / T - v.y, gd = Math.hypot(gx, gy);
          if (gd <= s) { v.x += gx; v.y += gy; f.path.shift(); } else { v.x += gx / gd * s; v.y += gy / gd * s; v.dir = Math.abs(gx) >= Math.abs(gy) ? (gx > 0 ? 'right' : 'left') : (gy > 0 ? 'down' : 'up'); }
          v.walk = true;
        }
        else if (!blocked(Math.round(nx), Math.round(ny), v)) { v.x = nx; v.y = ny; v.walk = true; }
        else if (!blocked(Math.round(nx), Math.round(v.y), v)) { v.x = nx; v.walk = true; }
        else if (!blocked(Math.round(v.x), Math.round(ny), v)) { v.y = ny; v.walk = true; }
      } else { f.phase = 'raise'; f.t = now; }
    } else if (f.phase === 'raise' && now - f.t > 450) {
      f.phase = 'stab'; f.t = now; f.done = false;
      if (window.Sound) window.Sound.play('swish');
    } else if (f.phase === 'stab' && !f.done && now - f.t > STAB_HIT) {
      f.done = true;
      if (d < 1.6) {   // 그사이 내가 비켜났으면 헛찌름
        fx.shake = now; fx.meHit = now; fx.spark = { t: now, x: me.x + 8, y: me.y + 8 };
        if (window.Sound) window.Sound.play('hit');
        const res = onFight && onFight(v.kind ? { kind: 'counter', what: v.kind, name: beastSpec(v).name } : { kind: f.first ? 'strike' : 'counter', claim: !!v.claim, name: talkOf(v).name });
        if (res && res.d) pop = { t: now, d: res.d };
        // 먼저 덤빈 주민은 두 번 베고 나면 물러난다 (내가 맞서 베면 계속 싸움)
        if (f.first && !v.kind && (f.hits = (f.hits || 0) + 1) >= 2 && v.hp >= (folkSpec(v).hp || 1)) { v.fight = null; v.scare = now + 3000; }
      }
    } else if (f.phase === 'stab' && now - f.t > STAB_LEN + 600) { f.phase = 'come'; f.t = now; }
  }

  // ---------- 배고픔 (계약 전) ----------
  // ❗ 인물을 찾아 돌아다니는 동안 배고픔 막대가 차오른다. 가득 차면 하트가 줄고 다시 0부터. 무엇이든 먹으면(사냥·채집·빼앗기) 0으로 (화면에는 거꾸로 "남은 배부름 = 1 - fx.hunger" 막대가 줄어든다)
  const hungerData = () => fightData() && fightData().hunger;
  function ate() { fx.hunger = 0; fx.hungerWarned = false; }
  // 배고픔·목마름 알림이 연달아 뜨지 않게: 마지막 알림 뒤 needGap 초가 지나야 다음 알림
  function needSayOk() {
    const now = performance.now(), gap = ((fightData() && fightData().needGap) || 20) * 1000;
    if (now - (fx.needSaid || -1e9) < gap) return false;
    fx.needSaid = now; return true;
  }
  function tickHunger(dt) {
    const H = hungerData();
    if (!H || lawful() || fx.task || mode !== 'explore' || fx.sleep) return;   // 자는 동안·직접 하는 일 중에는 배고픔도 멈춤
    fx.hungerT = (fx.hungerT || 0) + dt; if (fx.hungerT < (H.delay || 0)) return;   // 처음 delay 초는 차지 않는다
    fx.hunger += dt / H.every;
    if (!fx.hungerWarned && fx.hunger > 0.8 && needSayOk()) { fx.hungerWarned = true; if (onSay && H.warn) onSay('나', H.warn, true); }   // 일상 알림: toast
    if (fx.hunger >= 1) {
      // 물 마시는 중이거나 말풍선을 닫은 지 3초 안이면 잠깐 미룬다 (물 마신 결과처럼 보이지 않게)
      if (fx.busy || performance.now() - (fx.unfrozeAt || -1e9) < 3000) { fx.hunger = 1; return; }
      fx.hunger = 0; fx.hungerWarned = false;
      const now = performance.now(), r = onFight && onFight({ kind: 'hunger' });
      if (r && r.saved) return;   // 식량 주머니에서 꺼내 먹었으면 다치지 않는다
      fx.meHit = now; if (r && r.d) pop = { t: now, d: r.d };
    }
  }
  // ---------- 경계하는 주민 (계약 전) ----------
  // 서로 믿지 못하니, 맞서 싸우는 주민은 내가 가까이 가면 '당하기 전에 먼저' 덤비기도 한다.
  // 내가 남의 것을 빼앗은 적이 있으면 훨씬 자주. 한 번 덤빈 뒤에는 잠깐(gap 초) 아무도 덤비지 않는다
  const waryData = () => fightData() && fightData().wary;
  function tickWary(dt) {
    const W = waryData();
    if (!W || lawful() || truce() || mode !== 'explore' || !onFight) return;
    const now = performance.now();
    if (!fx.waryAt) fx.waryAt = now + W.first * 1000;
    if (now < fx.waryAt || folk().some(v => v.fight) || fx.raider) { folk().forEach(v => { v.met = Math.hypot(v.x - me.x / T, v.y - me.y / T) < 2.2; }); return; }
    for (const v of folk()) {
      const d = Math.hypot(v.x - me.x / T, v.y - me.y / T), spec = folkSpec(v);
      if (d > 3.5) { v.met = false; continue; }
      if (d > 2.2 || v.met) continue;
      v.met = true;   // 가까이 갈 때마다 한 번만 마음을 정한다
      if (!spec.fight || fx.robbed[v.id] || (v.scare || 0) > now) continue;
      if (Math.random() >= (fx.wary ? W.robbed : W.chance)) continue;
      if (v.hp === undefined) v.hp = spec.hp || 1;
      v.fight = { phase: 'warn', t: now, guard: 0, first: true };
      fx.waryAt = now + W.gap * 1000;
      if (onSay) onSay(talkOf(v).name, W.lines[Math.floor(Math.random() * W.lines.length)]);
      return;
    }
  }
  const deadlyData = () => fightData() && fightData().deadly;
  function repel(r) {
    const now = performance.now();
    if (r.deadly) {   // 목숨을 노리는 습격자: 베어도 물러서지 않는다. 체력이 다하면 쓰러져 죽는다
      if (now < (r.guard || 0)) { fx.spark = { t: now, x: r.x + 8, y: r.y + 8, block: true }; if (window.Sound) window.Sound.play('block'); return; }
      r.hp -= 1; r.hit = now; fx.shake = now; fx.spark = { t: now, x: r.x + 8, y: r.y + 8 };
      if (window.Sound) window.Sound.play('hit');
      if (r.hp > 0) {
        const kx = r.x < me.x ? -1 : 1; r.x += kx * 0.5 * T; r.phase = 'come'; r.t = now; r.done = false; r.guard = now + 600;
        if (onSay && deadlyData().hurt && !r.said) { r.said = true; onSay('☠️ 습격자', deadlyData().hurt, true); }
        return;
      }
      fx.graves.push({ x: Math.round(r.x / T), y: Math.round(r.y / T), t: now, look: r.look, dir: r.dir, px: r.x, py: r.y });
      fx.raider = null; fx.deaths += 1; quiet(); ate();
      fx.raidAt = now + raidDelay() * 3;   // 쓰러뜨려도 끝이 아니다: 얼마 뒤 또 다른 누군가가 온다
      if (window.Sound) window.Sound.play('toll');
      const res = onFight && onFight({ kind: 'killRaider' });
      if (res && res.d) pop = { t: now, d: res.d };
      return;
    }
    r.hit = now; r.repelled = true; r.done = true;
    fx.shake = now; fx.spark = { t: now, x: r.x + 8, y: r.y + 8 };
    if (window.Sound) window.Sound.play('hit');
    r.phase = 'flee'; r.t = now; r.vx = r.x < me.x ? -1 : 1; r.dir = r.vx < 0 ? 'left' : 'right';
    r.x += r.vx * 0.5 * T;
    if (onFight) onFight({ kind: 'repel' });
  }
  // 보복: 빼앗은 횟수만큼, 얼마 뒤 누군가 나를 덮친다. ❗ 인물을 찾아 돌아다니는 동안에만 (대화·결과 중에는 시간이 멈춤)
  // 경고(1.5초) → 천천히 다가옴 → 칼을 치켜듦(0.7초) → 벰 → 먹을 것을 빼앗아 달아남
  function tickRaid(dt) {
    if (lawful() || truce()) { fx.raids = 0; fx.raidAt = 0; fx.nightRaidC = 0; fx.raider = null; return; }
    if (mode !== 'explore') { if (fx.raidAt) fx.raidAt += dt * 1000; if (fx.raider) fx.raider.t += dt * 1000; return; }
    const now = performance.now();
    const spawn = night => {
      const side = me.x / T > 4 ? -1 : 1;
      fx.raider = { x: me.x + side * 6 * T, y: me.y, phase: 'warn', t: now, dir: side < 0 ? 'right' : 'left', night };
      // ☠️ 며칠째부터는 목숨을 노리는 습격자: 쫓아내도 물러서지 않고, 쓰러뜨려야 멈춘다 (선생님: 살기 위해 남을 죽여야 하는 상황)
      fx.raider.look = lastFoe = fx.foeBack || newFoe(); fx.foeBack = null;   // 달아나 따돌린 습격자는 같은 사람이 다시 온다
      const K = deadlyData(), deadly = K && dayPhase().n >= K.from;
      if (deadly) { fx.raider.deadly = true; fx.raider.hp = K.hp; }
      const F = fightData(), w = deadly ? K.warn : night ? F.day.raid.warn : F.revenge.warn;
      if (onSay && w) onSay('❗ 조심!', w);
      if (window.Sound) window.Sound.play('growl');
    };
    if (!fx.raider && fx.raidAt && now > fx.raidAt) { if (calm()) spawn(false); else fx.raidAt = now + 3000; }
    // 밤 습격: 내가 아무 짓을 안 했어도 밤마다 한 번쯤 누군가 어둠 속에서 덮친다 (시계 기준)
    if (!fx.raider && fx.nightRaidC && fx.clock > fx.nightRaidC && !fx.sleep && calm()) {
      const ph = dayPhase();
      if (ph.night && ph.n === fx.nightRaidN) spawn(true);
      fx.nightRaidC = 0;
    }
    const r = fx.raider;
    if (!r) return;
    const dx = me.x - r.x, dy = me.y - r.y, d = Math.hypot(dx, dy);
    const face = () => { r.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); };
    if (r.phase === 'warn' && now - r.t > 1500) { r.phase = 'come'; r.t = now; }
    else if (r.deadly && r.phase === 'come' && d > (deadlyData().giveUp || 10) * T) {   // 멀리 달아나면 일단 물러가지만, 곧 다시 온다
      r.phase = 'flee'; r.t = now; r.vx = r.x < me.x ? -1 : 1; r.dir = r.vx < 0 ? 'left' : 'right'; r.gaveUp = true;
      if (onSay && deadlyData().gaveUp) onSay('나', deadlyData().gaveUp, true);
    }
    else if (r.phase === 'come') {
      face();
      if (d > 1.1 * T) {   // 물·나무는 피해서 길을 찾아 다가온다 (0.5초마다 길을 다시 찾음)
        const s = PACE.hurry * T * dt;
        if (!r.path || now - (r.pathT || 0) > 500) { r.path = findPath(...tileOf(me.x, me.y), tileOf(r.x, r.y)); r.pathT = now; }
        const goal = r.path.length > 1 ? r.path[0] : [me.x, me.y];
        const gx = goal[0] - r.x, gy = goal[1] - r.y, gd = Math.hypot(gx, gy);
        if (gd <= s) { r.x = goal[0]; r.y = goal[1]; if (r.path.length) r.path.shift(); }
        else { r.x += gx / gd * s; r.y += gy / gd * s; }
        r.dir = Math.abs(gx) >= Math.abs(gy) ? (gx > 0 ? 'right' : 'left') : (gy > 0 ? 'down' : 'up');
      }
      else { r.phase = 'raise'; r.t = now; }
    } else if (r.phase === 'raise' && now - r.t > 700) {
      r.phase = 'stab'; r.t = now; face();
      if (window.Sound) window.Sound.play('swish');
    } else if (r.phase === 'stab' && now - r.t > STAB_HIT && !r.done) {
      r.done = true;
      fx.shake = now; fx.meHit = now; fx.spark = { t: now, x: me.x + 8, y: me.y + 8 };
      if (window.Sound) window.Sound.play('hit');
      const res = onFight && onFight({ kind: r.night ? 'nightRaid' : 'revenge' });
      if (res && res.d) pop = { t: now, d: res.d };
    } else if (r.phase === 'stab' && now - r.t > 900 && r.deadly) {
      r.phase = 'come'; r.t = now; r.done = false;   // 목숨을 노리는 습격자는 달아나지 않고 다시 덤빈다
    } else if (r.phase === 'stab' && now - r.t > 900) {
      r.phase = 'flee'; r.t = now; r.vx = r.x < me.x ? -1 : 1; r.dir = r.vx < 0 ? 'left' : 'right';
    } else if (r.phase === 'flee') {
      r.x += r.vx * PACE.flee * T * dt;
      if (now - r.t > 2200) {   // 쫓아냈으면 빼앗긴 게 없으니 언젠가 다시 온다
        fx.raider = null; quiet();
        if (r.gaveUp) fx.foeBack = r.look;
        if (r.gaveUp) fx.raidAt = now + (deadlyData().back || 25) * 1000;   // 달아나 따돌린 습격자는 곧 다시 온다
        else if (!r.night) {
          if (!r.repelled) fx.raids = Math.max(0, fx.raids - 1);
          fx.raidAt = fx.raids ? now + raidDelay() : 0;
        }
      }
    }
  }
  // 집 지키기: 계약 전에는 내가 아무 짓을 안 해도 가끔 누군가 내 오두막(섬 한가운데)을 노린다.
  // 섬 가장자리에서 나타나 오두막 문으로 걸어가고, 문 앞에서 1.5초 뒤지다가 먹을 것을 들고 달아난다. 그 전에 베면 쫓아낸다.
  // 내가 남의 것을 빼앗았으면 더 자주 온다. ❗ 인물을 찾아 돌아다니는 동안에만 시간이 흐른다
  const DOOR = [2, 4], THIEF_FROM = [[-16, 4], [26, 4], [4, 17], [4, -8], [-12, -9], [19, 13]].map(gp);
  const homeData = () => fightData() && fightData().home;
  function homeDelay(first) {
    const H = homeData(), [a, b] = H.every;
    return (first ? H.first : a + Math.random() * (b - a)) * 1000 * (fx.raids || Object.keys(fx.robbed).length ? 0.6 : 1);
  }
  function tickHome(dt) {
    const H = homeData();
    if (!H) return;
    if (lawful() || truce()) { fx.homeAt = 0; fx.homeThief = null; fx.homeSoon = false; return; }
    const now = performance.now();
    if (mode !== 'explore') { if (fx.homeAt) fx.homeAt += dt * 1000; if (fx.homeThief) fx.homeThief.t += dt * 1000; return; }
    if (!fx.homeAt) fx.homeAt = now + homeDelay(true);
    let h = fx.homeThief;
    if (!h && now > fx.homeAt) {
      // 이야기 인물이 오두막 앞에 있거나 다른 습격 중이면 조금 미룬다
      const near = target && Math.hypot(npcAt()[0] - DOOR[0], npcAt()[1] - DOOR[1]) < 3;
      if (near || fx.raider || fx.brawl || now < (fx.calmUntil || 0)) { fx.homeAt = now + (fx.homeSoon ? 1000 : fx.visitor ? 3000 : 8000); return; }   // 곧 올 차례면 그 사건이 끝나는 대로
      const far = THIEF_FROM.filter(([x, y]) => Math.hypot(x * T - me.x, y * T - me.y) > 7 * T && !blocked(x, y));
      const [sx, sy] = far[Math.floor(Math.random() * far.length)] || THIEF_FROM[0];
      h = fx.homeThief = { x: sx * T, y: sy * T, from: [sx, sy], phase: 'come', t: now, dir: 'down', path: findPath(DOOR[0], DOOR[1], [sx, sy]) };
      fx.homeSoon = false;
      if (fx.visitor) { h.visitor = true; fx.visitor = false; fx.visitorDone = true; }
      h.look = lastFoe = h.visitor ? STR : newFoe();   // 낮에 왔던 낯선 사람이면 바로 그 사람
      if (onSay) onSay('❗ 내 오두막이 위험해요', h.visitor ? H.visitor.warn : H.warn);
      if (window.Sound) window.Sound.play('free');
    }
    if (!h) return;
    const walk = (speed) => {
      if (!h.path.length) return true;
      const [gx, gy] = h.path[0], dx = gx - h.x, dy = gy - h.y, d = Math.hypot(dx, dy), s = speed * T * dt;
      h.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      if (d <= s) { h.x = gx; h.y = gy; h.path.shift(); } else { h.x += dx / d * s; h.y += dy / d * s; }
      return !h.path.length;
    };
    // 🗡️ 오두막 주인(나)과 마주치면 그냥 지나치지 않는다: 멈춰 무기를 치켜들고(이때 먼저 베면 쫓아냄) 덤빈 뒤 달아난다
    const mdx = me.x - h.x, mdy = me.y - h.y, md = Math.hypot(mdx, mdy);
    const faceMe = () => { h.dir = Math.abs(mdx) >= Math.abs(mdy) ? (mdx > 0 ? 'right' : 'left') : (mdy > 0 ? 'down' : 'up'); };
    if ((h.phase === 'come' || h.phase === 'steal') && md < 1.6 * T && !fx.sleep) {
      h.phase = 'raise'; h.t = now; faceMe();
      if (window.Sound) window.Sound.play('swish');
      return;
    }
    if (h.phase === 'raise') { faceMe(); if (now - h.t > 650) { h.phase = 'stab'; h.t = now; if (window.Sound) window.Sound.play('swish'); } return; }
    if (h.phase === 'stab') {
      if (!h.done && now - h.t > STAB_HIT) {
        h.done = true;
        if (md < 1.9 * T) {
          fx.shake = now; fx.meHit = now; fx.spark = { t: now, x: me.x + 8, y: me.y + 8 };
          if (window.Sound) window.Sound.play('hit');
          const res = onFight && onFight({ kind: 'homeClash', visitor: !!h.visitor });
          if (res && res.d) pop = { t: now, d: res.d };
        }
      }
      if (now - h.t > 700) { h.phase = 'flee'; h.t = now; h.bag = false; h.path = findPath(h.from[0], h.from[1], tileOf(h.x, h.y)); }
      return;
    }
    if (h.phase === 'come' && walk(PACE.go)) { h.phase = 'steal'; h.t = now; h.dir = 'up'; }
    else if (h.phase === 'steal' && now - h.t > 1500) {
      h.phase = 'flee'; h.t = now; h.bag = true; h.path = findPath(h.from[0], h.from[1], DOOR);
      const res = onFight && onFight({ kind: 'home', visitor: !!h.visitor });
      if (res && res.d) pop = { t: now, d: res.d };
    } else if (h.phase === 'flee' && (walk(PACE.flee) || now - h.t > 9000)) {
      fx.homeThief = null; fx.homeAt = now + homeDelay(); quiet();
    }
  }
  function repelHome(h) {
    const now = performance.now();
    h.hit = now; h.phase = 'flee'; h.t = now; h.bag = false;
    fx.shake = now; fx.spark = { t: now, x: h.x + 8, y: h.y + 8 };
    if (window.Sound) window.Sound.play('hit');
    const [tx, ty] = tileOf(h.x, h.y);
    h.path = findPath(h.from[0], h.from[1], [tx, ty]);
    if (onFight) onFight({ kind: 'homeRepel', visitor: !!h.visitor });
  }
  // ---------- 🌗 낮과 밤 (홉스 섬) ----------
  // 시계는 ❗ 인물을 찾아 돌아다니는 동안에만 흐른다 (대화·선택 중에는 멈춤). 길이는 data/cards.js 의 FIGHT.hobbes.day
  // 밤: 어두워지고(나와 불 근처만 보임) 밤 습격이 온다. 오두막 문 앞에서 잠을 잘 수 있다
  const dayData = () => fightData() && fightData().day;
  function dayPhase() {   // { n: 며칠째, night: 밤인지, dark: 어둠 0~1, dusk: 노을 0~1 }
    const D = dayData();
    if (!D) return { n: 1, night: false, dark: 0, dusk: 0 };
    const len = D.day + D.night, c = (fx.clock || 0) % len, n = Math.floor((fx.clock || 0) / len) + 1, F = 6;
    const dark = c < D.day - F ? 0 : c < D.day ? (c - (D.day - F)) / F : c < len - F ? 1 : (len - c) / F;
    return { n, night: c >= D.day, dark, dusk: dark > 0 && dark < 1 ? Math.sin(dark * Math.PI) : 0, c, len, left: c < D.day ? D.day - c : len - c };
  }
  let onClock = null, holdDusk = null, onClaim = null;
  function tickClock(dt) {
    const D = dayData();
    if (!D || mode !== 'explore' || fx.sleep || fx.task) return;
    // 그날 꼭 만날 ❗ 인물을 아직 못 만났으면 해 질 녘 알림 직전에서 해가 멈춘다 (앱이 holdDusk 로 알려 줌)
    { const p0 = dayPhase(); if (!p0.night && p0.left - dt < 11 && holdDusk && holdDusk()) { if (fx.holdN !== p0.n) { fx.holdN = p0.n; if (onClock) onClock({ kind: 'hold', n: p0.n, lawful: lawful() }); } return; } }
    fx.clock += dt;
    const ph = dayPhase(), key = ph.n + (ph.night ? 'n' : 'd');
    if (!ph.night && ph.left < 10 && fx.duskN !== ph.n) { fx.duskN = ph.n; if (onClock) onClock({ kind: 'dusk', n: ph.n, lawful: lawful() }); if (window.Sound) window.Sound.play('dusk'); }
    if (key === fx.phaseKey) return;
    const first = !fx.phaseKey;
    fx.phaseKey = key;
    if (window.Sound) window.Sound.ambient(ph.night ? 'night' : 'day');
    if (first) return;
    if (ph.night) {
      // 밤 습격 예약 (계약 전에만): 밤이 시작되고 raid.after 초 뒤 언저리
      if (!lawful()) { const [a, b] = D.raid.after; fx.nightRaidC = fx.clock + a + Math.random() * (b - a); fx.nightRaidN = ph.n; }
      // 낮에 먹을 것을 나눠 준 그 낯선 사람이 첫 밤에 오두막을 털러 온다 (첫 카드 '먹을 것을 꺼내 준다')
      if (!lawful() && has('robbed') && !fx.visitorDone && homeData() && homeData().visitor) { fx.visitor = true; fx.homeAt = performance.now() + 4000; if (fx.homeThief && fx.homeThief.phase !== 'flee') fx.homeThief = null; }
      if (window.Sound) window.Sound.play('howl');
    } else {
      if (window.Sound) window.Sound.play('dawn');
      // 😌 아침(자고 일어났든 밤을 버텼든) 20초는 아무도 덤비지 않는다 (깨자마자 또 쫓기던 문제)
      fx.homeSoon = false;   // 새 날이 오면 어제 앞당긴 도둑은 잊는다 (오늘 할 일에 맞춰 앱이 다시 부름)
      const now = performance.now(), calmMs = ((D.morningCalm || 20) * 1000);
      fx.calmUntil = Math.max(fx.calmUntil || 0, now + calmMs);
      ['waryAt', 'raidAt', 'homeAt'].forEach(k => { if (fx[k]) fx[k] = Math.max(fx[k], now + calmMs); });
      if (!fx.waryAt) fx.waryAt = now + calmMs;
      folk().forEach(v => { if (v.fight && v.fight.phase === 'warn') v.fight = null; });
      startClaim(ph.n);
    }
    if (onClock) onClock({ kind: ph.night ? 'night' : 'dawn', n: ph.n, lawful: lawful(), claim: fx.claim && fx.claim.day === ph.n ? talkOf(fx.claim.v).name : null });
  }

  // ---------- 💧 목마름 (계약 전) ----------
  // 배고픔처럼 막대가 차오르고, 가득 차면 하트가 준다. 연못(민물)에서 마시면 0으로. 바닷물은 짜서 못 마신다
  const thirstData = () => fightData() && fightData().thirst;
  function tickThirst(dt) {
    const H = thirstData();
    if (!H || lawful() || fx.task || mode !== 'explore' || fx.sleep) return;
    fx.thirstT = (fx.thirstT || 0) + dt; if (fx.thirstT < (H.delay || 0)) return;
    fx.thirst += dt / H.every;
    if (!fx.thirstWarned && fx.thirst > 0.8 && needSayOk()) { fx.thirstWarned = true; if (onSay && H.warn) onSay('나', H.warn, true); }   // 일상 알림: toast
    if (fx.thirst >= 1) {
      fx.thirst = 0; fx.thirstWarned = false;
      const now = performance.now(), r = onFight && onFight({ kind: 'thirst' });
      fx.meHit = now; if (r && r.d) pop = { t: now, d: r.d };
    }
  }
  // 바다와 이어진 물 = 바다(짠물), 나머지 = 연못(민물). 처음 한 번 지도 가장자리에서 물을 따라 칠해 둔다
  let seaSet = null;
  function isSea(tx, ty) {
    if (!seaSet) {
      const m = curMap(), w = m.rows[0].length, h = m.rows.length, q = [];
      seaSet = new Set();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((!x || !y || x === w - 1 || y === h - 1) && m.rows[y][x] === 'w') { seaSet.add(x + ',' + y); q.push([x, y]); }
      while (q.length) {
        const [x, y] = q.pop();
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seaSet.has(k) || m.rows[ny][nx] !== 'w') return;
          seaSet.add(k); q.push([nx, ny]);
        });
      }
    }
    const m = curMap(), x = tx - m.x0, y = ty - m.y0;
    return x < 0 || y < 0 || x >= m.rows[0].length || y >= m.rows.length || seaSet.has(x + ',' + y);
  }
  // 열매 덤불·풀은 따고 나서 regrow 초가 지나면 다시 자란다
  // 🍂 먹을 것이 날마다 줄어든다 (data/cards.js FIGHT.hobbes.scarce): 며칠째부터 열매 덤불이 말라 죽고, 남은 덤불도 늦게 열리고, 짐승은 숨고, 물고기도 덜 잡힌다
  // → 날이 갈수록 남의 것을 빼앗거나, 맞서는 사람을 쓰러뜨려야 먹을 수 있다 (선생님: 살기 위해 남을 죽여야 하는 상황)
  function scarce() {
    const S = fightData() && fightData().scarce;
    if (!S || lawful()) return null;
    return S.days[Math.min(dayPhase().n, S.days.length) - 1] || null;
  }
  const hash01 = key => { let h = 2166136261; for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
  const withered = key => { const s = scarce(); return !!(s && s.wither && hash01(key) < s.wither); };
  const ripe = (key, list) => {
    if (list === fx.picked && withered(key)) return false;   // 말라 죽은 덤불
    const t0 = list[key], s = scarce();
    return !t0 || performance.now() - t0 > ((fightData() && fightData().gather.regrow) || 90) * 1000 * ((s && s.regrow) || 1);
  };

  // ---------- 상황에 맞는 행동 (행동 버튼 하나 / 키보드 X) ----------
  // 말 걸기 > 잠자기(밤, 오두막 문 앞) > 공격(앞에 동물·사람) > 따기·풀 뜯기·마시기·낚시(바라보는 칸) > 칼 휘두르기
  const frontCell = () => { const [ux, uy] = DIRS[me.dir], [tx, ty] = tileOf(me.x, me.y); return [tx + ux, ty + uy]; };
  function actKind() {
    if (fx.task) return !canMove() ? null : fx.busy ? 'wait' : taskNear() ? 'task' + fx.task.i : 'far';   // ✋ 직접 하는 일
    if (near === 'target') return 'talk';
    if (!canMove() || !fightData()) return null;
    if (fx.sleep || fx.busy) return 'wait';
    if (dayData() && dayPhase().night && fx.sleptN !== dayPhase().n && Math.hypot(me.x - DOOR[0] * T, me.y - DOOR[1] * T) < 1.3 * T && !(swingHit() && threat())) return 'sleep';   // 문 앞에서 덤비는 사람이 있으면 맞서 싸울 수 있게
    // 🔒 계약 뒤에는 사람을 칠 수 없다. 사냥감이 닿는 곳에 있을 때만 무기를 쓴다
    if (lawful() || bare()) { if (swingList().some(o => o.v && o.v.kind && Math.hypot(o.x - me.x, o.y - me.y) < 2 * T)) return 'hunt'; }
    else if (swingHit()) return 'fight';
    const [gx, gy] = frontCell(), ch = cellAt(curMap(), gx, gy), key = gx + ',' + gy;
    if (ch === 'b' && ripe(key, fx.picked)) return 'pick';
    if (ch === 'o' && ripe(key, fx.grazed) && !lawful()) return 'herb';
    if (ch === 'w') return isSea(gx, gy) ? (fx.fish ? 'wait' : 'fish') : 'drink';
    return lawful() ? 'locked' : bare() ? 'bare' : 'fight';
  }
  let onAct = null;
  function action() {
    const k = actKind();
    if (k === 'talk') return talk();
    if (k === 'sleep') return sleep();
    if (k === 'pick' || k === 'herb' || k === 'drink' || k === 'fish') return interact(k);
    if (k === 'wait') return false;
    if (k === 'locked') return lockedAct();
    if (k === 'far') return false;
    if (k && k.startsWith('task')) return taskStep();
    if (k === 'bare') { if (onFight && performance.now() > (fx.lockedT || 0)) { fx.lockedT = performance.now() + 2500; onFight({ kind: 'bare' }); } return true; }
    return fight();
  }
  // 🔒 계약 뒤 공격 버튼: 휘두르지 않는다. 곁에 사람이 있으면 병사가 막아선다
  function lockedAct() {
    const now = performance.now();
    if (!onFight || now < (fx.lockedT || 0)) return false;
    fx.lockedT = now + 2500;
    if (folk().some(v => Math.hypot(v.x - me.x / T, v.y - me.y / T) < 1.8)) { fx.guard = now; onFight({ kind: 'guarded' }); }
    else onFight({ kind: 'locked' });
    return true;
  }
  // ---------- ✋ 직접 하는 일 (5일째 계약: 무기 내려놓기·도장 찍기·계약서 넘기기) ----------
  // fx.task = { id, steps, i: 지금 할 차례, t: 이 차례가 시작된 때, on: 한 차례 끝날 때 fn(i), cb: 다 하면 }
  const taskNow = () => fx.task && fx.task.steps[fx.task.i];
  const taskNear = () => { const s = taskNow(); return !!s && Math.hypot(me.x / T - s.at[0], me.y / T - s.at[1]) < 1.4; };
  function taskStep() {
    const K = fx.task, s = taskNow(), now = performance.now();
    if (!s || !taskNear() || fx.busy || !canMove()) return false;
    me.path = []; me.hold = null; me.dir = dirTo([me.x / T, me.y / T], s.at);
    fx.busy = { t: now, kind: 'task', dur: 550 };
    K.did = now; K.from = [me.x, me.y];
    if (window.Sound) window.Sound.play(K.id === 'stamp' ? 'hit' : 'pick');
    K.i += 1; K.t = now; K.hinted = false;
    if (K.on) K.on(K.i, s);
    if (K.i >= K.steps.length) setTimeout(() => { if (fx.task === K) { fx.task = null; mode = 'talk'; K.cb(); } }, 1100);
    return true;
  }
  function tickTask() {
    const K = fx.task;
    if (K && taskNow() && !K.hinted && performance.now() - K.t > 20000) { K.hinted = true; if (K.hint) K.hint(); }
  }
  // 마을 사람 i 가 아직 무기를 들고 있는지: 함께할 차례가 지난 사람과, 그 사이 저절로 내려놓은 사람은 빈손
  function stillArmed(i) {
    const K = fx.task; if (!K || K.id !== 'lay') return false;
    const at = K.steps.findIndex(s => s.npc === i);
    return at >= 0 ? K.i <= at : K.i <= 1 + (i % 3);
  }
  function drawTask() {
    const K = fx.task; if (!K) return;
    const now = performance.now(), s = taskNow(), since = K.did ? (now - K.did) / 700 : 9, last = K.steps[K.i - 1];
    if (K.id === 'lay' || K.id === 'late') {
      weaponPile(2, 5);
      // 방금 내려놓은 무기가 더미로 날아간다
      if (last && since < 1) { const a = last.npc !== undefined ? [last.at[0] * T + 8, last.at[1] * T + 2] : [K.from[0] + 8, K.from[1] + 6], x = L(a[0], 2 * T + 8, since), y = L(a[1], 5 * T + 8, since) - Math.sin(since * Math.PI) * 12; add(9000, () => { R(x - 4, y, 8, 1, '#c8d0dc'); R(x - 5, y, 2, 1, '#6b4226'); }); }
    }
    if (K.id === 'stamp' || K.id === 'hand') {
      if (K.i === 0) table(5, 5, K.id === 'hand');
      else add(5 * T + 14, () => tile('dun', 72, 5 * T, 5 * T));   // 계약서는 내가 들고 있다
    }
    if (K.id === 'hand') { crate(4.5, 1); if (K.i < K.steps.length) emo(4.5 * T, 1 * T - 4, 'crown'); }
    if (last && last.npc !== undefined && since < 2.4) emo(last.at[0] * T, last.at[1] * T, 'ok');
    if (s) {
      const x = s.at[0] * T, y = s.at[1] * T;
      marks.push({ x, y: y - (s.npc !== undefined ? 8 : K.id === 'hand' && K.i ? 14 : 2) });
      edgeArrow(x + 8, y + 8, '#ffd43b');
    }
  }

  // 따기·풀 뜯기·마시기: 잠깐 쪼그려 앉는다 (그동안 못 움직임)
  function interact(k) {
    if (!onFight || !canMove()) return false;
    const [ux, uy] = DIRS[me.dir], [gx, gy] = frontCell(), key = gx + ',' + gy, now = performance.now();
    me.path = []; me.autoTalk = null;
    if (k === 'fish') {
      fx.fish = { t: now, x: me.x, y: me.y, bx: gx * T + 8 + ux * 5, by: gy * T + 9 + uy * 5 };
      if (window.Sound) window.Sound.play('cast');
      return true;
    }
    if (k === 'drink' && claimBlocks()) return true;
    fx.busy = { t: now, kind: k, dur: k === 'drink' ? 900 : 550, gx, gy };
    if (window.Sound) window.Sound.play(k === 'drink' ? 'drink' : 'pick');
    let r = null;
    if (k === 'pick') {
      r = onFight({ kind: 'gather', what: 'berry' });
      if (r && r.ok) { ate(); fx.picked[key] = now; fx.drops.push({ x: gx * T + 6, y: gy * T + 6, t: now, kind: 'berry' }); }
    } else if (k === 'herb') {
      fx.grazed[key] = now;
      const H = hungerData();
      fx.hunger = Math.max(0, (fx.hunger || 0) - ((fightData().gather.herb) || 0.35));
      if (fx.hunger < 0.8) fx.hungerWarned = false;
      r = onFight({ kind: 'herb' });
    } else if (k === 'drink') {
      fx.thirst = 0; fx.thirstWarned = false;
      // 마시는 모습을 먼저 다 보여 주고 말풍선을 띄운다 (바로 띄우면 세상이 멈춰 숙인 몸이 굳어 보였다)
      const t0 = fx.busy.t;
      setTimeout(() => { if (fx.busy && fx.busy.t === t0 && mode === 'explore') onFight({ kind: 'drink' }); }, fx.busy.dur - 60);
    }
    if (r && r.d) pop = { t: now, d: r.d };
    return true;
  }

  // ---------- 😴 집에 들어가 자기 (밤, 내 오두막 문 앞) ----------
  // 화면이 까매졌다가 아침이 된다. 계약 전에는 자는 사이 털릴 수도 있다 (문을 잠갔으면 덜)
  const SLEEP_LEN = 6400;   // 문으로 들어감 → 오두막 안(밤, 침대에서 잠) → 아침(일어나 앉음) → 문으로 나옴
  // 나를 덮치려는 사람이 가까이 있는지: 습격자(물러가는 중은 빼고)·오두막 도둑·나와 싸우는 주민
  function threat() {
    const by = (o, d) => o && o.phase !== 'flee' && Math.hypot(o.x - me.x, o.y - me.y) < d * T;
    return by(fx.raider, 10) || by(fx.homeThief, 6) || folk().some(v => v.fight && Math.hypot(v.x - me.x / T, v.y - me.y / T) < 6);
  }
  function sleep() {
    if (!canMove()) return false;
    if (threat()) { const S = dayData().sleep || {}; if (onSay && S.chased) onSay('나', S.chased, true); return false; }   // 쫓기는 중에 자면 습격이 없던 일이 되던 문제
    const now = performance.now(), ph = dayPhase();
    fx.sleep = { t: now, n: ph.n, jumped: false };
    fx.sleptN = ph.n;
    me.path = []; me.hold = null; me.autoTalk = null; me.dir = 'up';
    if (window.Sound) window.Sound.play('sleep');
    return true;
  }
  function tickSleep() {
    const s = fx.sleep;
    if (!s) return;
    if (mode !== 'explore') { fx.sleep = null; return; }
    const now = performance.now(), k = (now - s.t) / SLEEP_LEN, D = dayData();
    if (k >= 0.5 && !s.jumped) {   // 화면이 가장 까말 때 아침으로
      s.jumped = true;
      const len = D.day + D.night, gone = s.n * len - fx.clock;
      fx.clock = s.n * len + 1;
      fx.nightRaidC = 0; fx.raider = null; fx.homeThief = null;
      if (fx.raidAt) fx.raidAt += 4000; if (fx.homeAt) fx.homeAt += 6000;
      const S = D.sleep || {};
      fx.hunger = Math.min(0.95, (fx.hunger || 0) + (S.hunger || 0.3)); fx.thirst = Math.min(0.95, (fx.thirst || 0) + (S.thirst || 0.3));
      if (gone > 0 && fx.brawlC) fx.brawlC = Math.max(fx.clock + 8, fx.brawlC);
      let kind = 'sleepSafe';
      if (!lawful()) {
        const chance = (has('locked') ? S.robLocked : S.rob) + (fx.raids || Object.keys(fx.robbed).length ? S.robBad : 0);
        kind = Math.random() < chance ? 'sleepRobbed' : 'sleep';
      }
      s.kind = kind;
    }
    if (k >= 1) {
      fx.sleep = null; me.x = DOOR[0] * T; me.y = DOOR[1] * T + 4; me.dir = 'down';   // 아침: 문 앞에 나와 섬 쪽을 본다
      const r = onFight && onFight({ kind: s.kind || 'sleep' });
      if (r && r.d) pop = { t: now, d: r.d };
      if (s.kind === 'sleepRobbed') { fx.meHit = now; fx.shake = now; }
    }
  }

  // ---------- 주민끼리의 싸움 (계약 전) ----------
  // 모두가 자기보존을 위해 무엇이든 한다: 가끔 힘센 주민이 약한 주민을 덮쳐 먹을 것을 빼앗는다. 쓰러져 다시 일어나지 못하는 사람도 생긴다
  const brawlData = () => fightData() && fightData().brawl;
  function startBrawl() {
    const B = brawlData(), list = folk().filter(v => !v.fight && !v.claim && !v.brawl && !v.kb);
    // 능력의 대체적 평등: 누구든(아이 빼고) 누구를 덮칠 수 있다. 맞서 싸우지 않는 사람은 몰래 다가가거나, 옆 사람과 손잡고 덮친다
    const spare = id => (B.spare || []).includes(id);
    const atk = list.filter(v => !spare(v.id) && !fx.robbed[v.id]);
    const pairs = [];
    atk.forEach(a => list.forEach(v => {
      if (v === a || spare(v.id)) return;
      const d = Math.hypot(a.x - v.x, a.y - v.y);
      if (d > 2 && d < 13) pairs.push([a, v]);
    }));
    if (!pairs.length) return false;
    let [a, v] = pairs[Math.floor(Math.random() * pairs.length)];
    const weak = !folkSpec(a).fight;
    let h = weak ? list.find(o => o !== a && !spare(o.id) && !folkSpec(o).fight && Math.hypot(o.x - a.x, o.y - a.y) < 7) : null;
    if (h && Math.random() < 0.6) {   // 손잡을 사람이 있으면 주로 센 사람을 노린다
      const strong = list.filter(y => y !== a && y !== h && folkSpec(y).fight && Math.hypot(y.x - a.x, y.y - a.y) < 20);   // 둘이면 조금 멀리까지 찾아간다
      if (strong.length) v = strong[Math.floor(Math.random() * strong.length)];
    }
    if (h === v) h = null;
    const how = !weak ? null : h && folkSpec(v).fight ? 'team' : 'sneak';
    fx.brawl = { a, v, h: how === 'team' ? h : null, how, phase: 'come', t: performance.now(), hits: 0, start: performance.now() };
    a.brawl = 'atk'; v.brawl = 'vic'; a.to = null; v.to = null;
    if (fx.brawl.h) { fx.brawl.h.brawl = 'atk'; fx.brawl.h.to = null; }
    if (onSay && B.warn) onSay('❗ 비명', B.warn, true);   // 비명: toast (세상을 멈추지 않음)
    if (window.Sound) window.Sound.play('scream');
    return true;
  }
  function endBrawl() {
    const b = fx.brawl;
    if (!b) return;
    b.a.brawl = null; b.v.brawl = null; if (b.h) b.h.brawl = null;
    fx.brawl = null; quiet();
    const B = brawlData();
    if (B) { const [x, y] = B.every; fx.brawlC = fx.clock + x + Math.random() * (y - x); }
  }
  function tickBrawl(dt) {
    const B = brawlData();
    if (!B) return;
    if (lawful() || truce()) { if (fx.brawl) endBrawl(); return; }
    if (mode !== 'explore' || fx.sleep) return;
    if (!fx.brawlC) { fx.brawlC = fx.clock + B.first; return; }
    if (!fx.brawl) { if (fx.clock > fx.brawlC && (!calm() || !startBrawl())) fx.brawlC = fx.clock + 5; return; }
    const b = fx.brawl, a = b.a, v = b.v, now = performance.now();
    if (a.fight || v.fight || a.dead || v.dead || (b.h && (b.h.fight || b.h.dead)) || now - b.start > (b.h ? 28000 : 15000)) return endBrawl();   // 내가 끼어들었거나 너무 오래 걸리면 그만
    const dx = v.x - a.x, dy = v.y - a.y, d = Math.hypot(dx, dy);
    a.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    a.walk = false;
    if (d < (b.how === 'sneak' ? 1.3 : 3.5) && b.phase !== 'flee') { v.walk = false; v.dir = dirTo([v.x, v.y], [a.x, a.y]); }   // 피해자는 얼어붙는다 (몰래 오면 코앞에서야 눈치챈다)
    if (b.h) {   // 손잡은 사람: 피해자의 반대쪽으로 다가가 함께 칼을 든다
      const hx = v.x - (a.x - v.x) / (d || 1), hy = v.y - (a.y - v.y) / (d || 1), ex = hx - b.h.x, ey = hy - b.h.y, e = Math.hypot(ex, ey);
      b.h.dir = dirTo([b.h.x, b.h.y], [v.x, v.y]); b.h.walk = false;
      if (e > 0.2) { const s = Math.min(e, PACE.hurry * dt), nx = b.h.x + ex / e * s, ny = b.h.y + ey / e * s; b.h.spd = PACE.hurry; if (!blocked(Math.round(nx), Math.round(ny), b.h)) { b.h.x = nx; b.h.y = ny; b.h.walk = true; } }
    }
    if (b.phase === 'come') {
      if (d > 1.05) {
        const s = PACE.hurry * dt, nx = a.x + dx / d * s, ny = a.y + dy / d * s; a.spd = PACE.hurry;
        if (!blocked(Math.round(nx), Math.round(ny), a)) { a.x = nx; a.y = ny; a.walk = true; }
        else if (!blocked(Math.round(nx), Math.round(a.y), a)) { a.x = nx; a.walk = true; }
        else if (!blocked(Math.round(a.x), Math.round(ny), a)) { a.y = ny; a.walk = true; }
        else { const p = findPath(Math.round(v.x), Math.round(v.y), tileOf(a.x * T, a.y * T)); if (p.length) { a.x = p[0][0] / T; a.y = p[0][1] / T; } }
      } else { b.phase = 'raise'; b.t = now; }
    } else if (b.phase === 'raise' && now - b.t > 450) {
      b.phase = 'stab'; b.t = now; b.done = false;
    } else if (b.phase === 'stab' && !b.done && now - b.t > STAB_HIT) {
      b.done = true; b.hits += 1;
      v.hit = now; knock(v, [dx, dy], 0.4);
      const seen = Math.abs(v.x * T - me.x) < CW / 2 + 16 && Math.abs(v.y * T - me.y) < VH / 2 + 16;
      if (seen) { fx.spark = { t: now, x: v.x * T + 8, y: v.y * T + 8 }; if (window.Sound) window.Sound.play('hit'); }
    } else if (b.phase === 'stab' && now - b.t > STAB_LEN + 350) {
      if (b.hits < 2) { b.phase = 'raise'; b.t = now; return; }
      // 끝: 빼앗고 달아나거나, 피해자가 쓰러진다
      const die = fx.deaths < (B.maxDeath || 0) && Math.random() < B.death;
      const names = { a: talkOf(a).name, v: talkOf(v).name, h: b.h ? talkOf(b.h).name : '' };
      if (die) {
        v.dead = true; fx.deaths += 1;
        fx.graves.push({ x: Math.round(v.x), y: Math.round(v.y), t: now });
        if (window.Sound) window.Sound.play('toll');
        if (onFight) onFight({ kind: 'death', a: names.a, name: names.v });
      } else {
        v.scare = now + 5000; a.bag = true; setTimeout(() => { a.bag = false; }, 8000);
        if (onFight) onFight({ kind: 'brawl', a: names.a, h: names.h, how: b.how, name: names.v });
      }
      fx.scream = { t: now, x: v.x * T + 8, y: v.y * T + 8 };
      endBrawl();
    }
  }
  function drawBrawl() {
    const b = fx.brawl, now = performance.now();
    if (b && mode === 'explore') {
      const a = b.a, q = b.phase === 'stab' ? Math.min(1, (now - b.t) / STAB_LEN) : 0;
      swordAt(a.x * T, a.y * T, a.dir, b.phase === 'stab' ? q : b.phase === 'raise' ? 'raise' : 'hold');
      if (b.h) swordAt(b.h.x * T, b.h.y * T, b.h.dir, b.phase === 'stab' ? q : b.phase === 'raise' ? 'raise' : 'hold');
      if (b.phase === 'raise') emo(a.x * T, a.y * T, '!');
      emo(b.v.x * T, b.v.y * T, '!');
      edgeArrow(b.v.x * T + 8, b.v.y * T + 8, '#ff922b');
    }
    // 무덤: 흙더미와 나무 십자가
    if (fx.blood && fx.blood.length) {   // 다친 사람이 흘린 핏방울 (8초 뒤 사라짐)
      const now0 = performance.now(); fx.blood = fx.blood.filter(b => now0 - b.t < 8000);
      fx.blood.forEach(b => add(-1e4 + 2, () => { ctx.globalAlpha = 0.8 * (1 - (now0 - b.t) / 8000); R(Math.round(b.x), Math.round(b.y), 1, 1, '#a61e1e'); ctx.globalAlpha = 1; }));
    }
    fx.graves.forEach(g => {
      const x = g.x * T, y = g.y * T, k = (performance.now() - g.t) / 1000;
      // ☠️ 내 손에 죽은 사람: 4초 동안 쓰러져 피를 흘리며 누워 있다가 무덤이 된다 (선생님: 죽음이 보여야 한다)
      if (g.look && k < 4) {
        add(g.py + 13, () => { ctx.globalAlpha = 0.75; ctx.fillStyle = '#8a1c1c'; ctx.beginPath(); ctx.ellipse(g.px + 8, g.py + 14, 3 + Math.min(1, k / 2) * 6, 1.5 + Math.min(1, k / 2) * 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; });
        chara(g.px, g.py, { look: g.look, dir: g.dir, faint: Math.min(1, k / 0.8) });
        return;
      }
      if (g.look) add(y + 11, () => { ctx.globalAlpha = 0.35; ctx.fillStyle = '#8a1c1c'; ctx.beginPath(); ctx.ellipse(x + 8, y + 14, 8, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; });   // 남은 핏자국
      add(y + 12, () => {
        R(x + 3, y + 11, 10, 3, '#6b4a2b'); R(x + 4, y + 10, 8, 1, '#7d5a36');
        R(x + 7, y + 2, 2, 10, '#8b5a2b'); R(x + 5, y + 4, 6, 2, '#8b5a2b'); P(x + 7, y + 2, '#a0703c');
      });
    });
  }

  // ---------- 연못 차지 (계약 전, claim.day 째 날 아침부터) ----------
  // 힘센 주민이 연못 옆에 버티고 서서 물을 독차지한다. 낮에 가까이 가거나 물을 마시려 하면 덤빈다. 밤에는 잠들어 있다
  const claimData = () => fightData() && fightData().claim;
  function startClaim(n) {
    const C = claimData();
    if (!C || fx.claim || lawful() || n < C.day) return;
    // 정한 사람이 이미 털렸거나 쓰러졌으면, 맞서 싸우는 다른 주민이 대신 차지한다
    const ok = f => !fx.robbed[f.id] && !f.dead;
    const v = folk().find(f => f.id === C.who && ok(f)) || folk().find(f => ok(f) && folkSpec(f).fight) || folk().find(f => ok(f) && !f.look.kid);
    if (!v) return;
    // 연못 가장자리 중 마을에서 가장 가까운 빈칸
    const m = curMap(), spots = [];
    for (let y = m.y0; y < m.y0 + m.rows.length; y++) for (let x = m.x0; x < m.x0 + m.rows[0].length; x++) {
      if (blocked(x, y, v) || cellAt(m, x, y) === 'w') continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cellAt(m, x + dx, y + dy) === 'w' && !isSea(x + dx, y + dy))) spots.push([x, y]);
    }
    spots.sort((p, q) => Math.hypot(p[0] - DOOR[0], p[1] - DOOR[1]) - Math.hypot(q[0] - DOOR[0], q[1] - DOOR[1]));
    if (!spots.length) return;
    fx.claim = { v, post: spots[0], day: n };
    if (!v.home) v.home = { at: v.at, roam: v.roam };   // 새로 고침해 이어 하면 아직 없다 (계약 때 돌아갈 자리를 몰라 화면이 멈추던 문제)
    v.claim = true; v.at = spots[0]; v.roam = 0;
    v.goPath = null; [v.x, v.y] = spots[0];   // 아침에는 벌써 연못에 서 있다 (걸어오는 동안 연못이 비거나 그냥 마실 수 있던 문제)
  }
  function endClaim(say) {
    const c = fx.claim;
    if (!c) return;
    const v = c.v;
    if (!c.met && onClaim) onClaim();   // 만나기 전에 이미 맞붙어 끝났으면 만난 것으로 (해가 영영 안 지는 일이 없게)
    v.claim = false; v.at = v.home.at; v.roam = v.home.roam; v.goPath = null;
    fx.claim = null;
    if (say && onSay && claimData()[say]) onSay(say === 'won' ? '나' : talkOf(v).name, claimData()[say]);
  }
  const claimAwake = () => fx.claim && !dayPhase().night;
  // 차지한 사람이 깨어 있으면 덤빈다 (물을 마시려 할 때, 너무 가까이 갈 때)
  function claimCharge() {
    const c = fx.claim, v = c.v, now = performance.now();
    if (v.fight || now < fx.claimCool) return;
    fx.claimCool = now + 9000; v.goPath = null;
    if (v.hp === undefined) v.hp = folkSpec(v).hp || 1;
    v.fight = { phase: 'warn', t: now, guard: 0, first: true };
    if (onSay) onSay(talkOf(v).name, claimData().line);
  }
  function claimBlocks() {
    if (!claimAwake() || lawful()) return false;
    const v = fx.claim.v;
    if (Math.hypot(v.x - me.x / T, v.y - me.y / T) > 8) return false;
    const now = performance.now(), before = v.fight;
    claimCharge();
    // 이미 덤비는 중이거나 방금 소리쳤으면: 왜 못 마시는지 짧게 알려 준다 (눌러도 아무 반응이 없던 문제)
    if ((before || !v.fight) && now > (fx.glareT || 0)) { fx.glareT = now + 2500; if (onSay && claimData().glare) onSay('나', claimData().glare, true); }
    return true;
  }
  function tickClaim() {
    const c = fx.claim;
    if (!c) return;
    if (lawful()) return endClaim('freed');
    if (fx.robbed[c.v.id] || c.v.dead) return endClaim('won');
    // 연못을 차지한 사람을 만났다 (연못에 서 있을 때 2.5칸 안까지 다가감, 낮이든 밤이든): 오늘의 미션 한 줄. 연못으로 걸어가다 스친 것은 세지 않는다
    if (!c.met && mode === 'explore' && !c.v.goPath && Math.hypot(c.v.x - me.x / T, c.v.y - me.y / T) < 2.5) { c.met = true; if (onClaim) onClaim(); }
    if (mode === 'explore' && claimAwake() && !c.v.fight && Math.hypot(c.v.x - me.x / T, c.v.y - me.y / T) < 2.4) claimCharge();
  }

  function drawFight() {
    const now = performance.now(), r = fx.raider;
    drawBrawl();
    // 계약 뒤의 밤: 횃불을 든 병사 둘이 마을 큰길을 오가며 지킨다 (자연상태의 밤과 대비)
    if (lawful() && dayData() && dayPhase().dark > 0.2 && scene.island === 'hobbes') [0, 0.5].forEach(o => {
      const k = (t / 26000 + o) % 1, q = k < 0.5 ? k * 2 : 2 - k * 2, x = -6 + q * 20;
      chara(x * T, 4.6 * T, { look: SOL, dir: k < 0.5 ? 'right' : 'left', walk: true, spd: 1.5, torch: 1 });
    });
    if (r && mode === 'explore') {
      const stab = r.phase === 'stab' ? Math.min(1, (now - r.t) / STAB_LEN) : 0;
      const [ux, uy] = DIRS[r.dir || 'left'], lunge = r.phase === 'stab' ? swingLunge(stab) : 0;
      const blink = (r.phase === 'warn' && !(tick(200) % 2)) || (now - (r.hit || 0) < 400 && tick(60) % 2);
      if (!blink) {   // 경고 중에는 깜빡이며 멀리서 노려본다
        chara(r.x + ux * lunge, r.y + uy * lunge, { look: r.look, dir: r.dir, walk: r.phase === 'come' || r.phase === 'flee', spd: r.phase === 'flee' ? PACE.flee : PACE.hurry, raise: r.phase === 'raise', bag: r.phase === 'flee' && !r.repelled });
        if (r.phase === 'stab') swordAt(r.x + ux * lunge, r.y + uy * lunge, r.dir, stab);
        else if (r.phase !== 'flee') swordAt(r.x, r.y, r.dir, r.phase === 'raise' ? 'raise' : 'hold');
      }
      if (r.phase === 'warn' || r.phase === 'raise') emo(r.x, r.y, '!');
      if (r.deadly && r.phase !== 'flee') { const mx = deadlyData().hp; add(9998, () => { for (let i = 0; i < mx; i++) R(r.x + 8 - mx * 2 + i * 4, r.y - 4, 3, 2, i < r.hp ? '#e03131' : '#5c5346'); }); }
    }
    const h = fx.homeThief;
    if (h && mode === 'explore' && !(now - (h.hit || 0) < 400 && tick(60) % 2)) {
      const fight = h.phase === 'raise' || h.phase === 'stab';
      chara(h.x, h.y, { look: h.look, dir: h.dir, walk: h.phase === 'come' || h.phase === 'flee', spd: h.phase === 'flee' ? PACE.flee : PACE.go, bag: h.bag, raise: h.phase === 'steal' && tick(200) % 2 });
      if (fight) swordAt(h.x, h.y, h.dir, h.phase === 'stab' ? Math.min(1, (now - h.t) / STAB_LEN) : 'raise');
      if (h.phase === 'steal' || h.phase === 'raise') emo(h.x, h.y, '!');
    }
    if (fx.spark && now - fx.spark.t < 160) {   // 칼이 닿은 곳에 번쩍
      const { x, y } = fx.spark, k = (now - fx.spark.t) < 80 ? 3 : 2;
      const c = fx.spark.block ? '#ffd43b' : '#fff';
      add(9999, () => { R(x - k, y, k * 2 + 1, 1, c); R(x, y - k, 1, k * 2 + 1, c); P(x - 1, y - 1, '#ffd43b'); P(x + 1, y + 1, '#ffd43b'); });
    }
    if (fx.guard && now - fx.guard < 2500) {   // 병사가 내 옆에 나타나 막아선다
      const sx = me.x + (me.dir === 'left' ? -T : T);
      chara(sx, me.y, { look: SOL, dir: me.dir === 'left' ? 'right' : 'left', spear: 1 });
      emo(sx, me.y, '!');
    }
    fx.drops = fx.drops.filter(d => now - d.t < 700);
    fx.drops.forEach(d => fly((now - d.t) / 700, [d.x, d.y], [me.x + 6, me.y + 2], d.kind || 'meat'));
    if (fx.fish) {   // 낚싯줄과 찌 (찌가 까딱까딱, 물기 직전에 쑥 잠긴다)
      const f = fx.fish, k = (now - f.t) / 1800, dip = k > 0.8 ? 2 : tick(300) % 2;
      add(9997, () => {
        // 낚싯대: 오른손(몸 오른쪽)에서 바라보는 쪽 위로 비스듬히. 줄은 대 끝에서 찌까지 늘어진다
        const [ux, uy] = DIRS[me.dir], hx = me.x + (me.dir === 'left' ? 3 : 12), hy = me.y + 9;
        const tx = hx + ux * 7 + (uy ? 3 : 0), ty = hy + uy * 7 - 8;
        for (let i = 0; i <= 8; i++) P(Math.round(hx + (tx - hx) * i / 8), Math.round(hy + (ty - hy) * i / 8), '#8b5a2b');
        const n = 14;
        for (let i = 1; i <= n; i++) P(Math.round(tx + (f.bx - tx) * i / n), Math.round(ty + (f.by - ty) * i / n + Math.sin(i / n * Math.PI) * 3), '#f1f3f5');
        R(f.bx - 1, f.by - 1 + dip, 3, 2, '#e03131'); P(f.bx, f.by - 2 + dip, '#fff');
      });
    }
  }
  const dirTo = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); };
  // 한 칸씩 걷고 잠깐 쉬기를 되풀이한다. away 가 있으면 그 점에서 멀어지는 쪽으로 달아난다
  function roam(v, dt, speed, away) {
    if (v.to) {
      const dx = v.to[0] - v.x, dy = v.to[1] - v.y, d = Math.hypot(dx, dy), s = speed * dt;
      v.walk = true;
      if (d <= s) { v.x = v.to[0]; v.y = v.to[1]; v.to = null; v.wait = away ? 0 : 0.8 + Math.random() * 2.5; }
      else { v.x += dx / d * s; v.y += dy / d * s; }
      return;
    }
    v.walk = false;
    v.wait -= dt;
    if (v.wait > 0 && !away) return;
    const [mx, my] = tileOf(me.x, me.y);
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [Math.round(v.x) + dx, Math.round(v.y) + dy])
      .filter(([x, y]) => Math.abs(x - v.at[0]) <= v.roam + (away ? 2 : 0) && Math.abs(y - v.at[1]) <= v.roam + (away ? 2 : 0)
        && !blocked(x, y, v) && !(x === mx && y === my));
    if (away) opts.sort((a, b) => Math.hypot(b[0] - away[0], b[1] - away[1]) - Math.hypot(a[0] - away[0], a[1] - away[1]));
    const pick = away ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
    if (!pick || (away && Math.hypot(pick[0] - away[0], pick[1] - away[1]) <= Math.hypot(v.x - away[0], v.y - away[1]))) { v.wait = 0.5; return; }
    v.dir = dirTo([v.x, v.y], pick);
    if (pick[0] !== Math.round(v.x)) v.side = pick[0] > v.x ? 'right' : 'left';
    v.to = pick;
  }
  function moveFolk(dt) {
    const now = performance.now(), p = [me.x / T, me.y / T];
    folk().forEach(v => {
      if (v.fight && (!canMove() || lawful())) v.fight = null;   // 대화·동작이 시작되면 싸움은 끝
      if (knockMove(v)) return;
      if (v.fight) return tickCounter(v, dt, now);
      if (v.brawl) return;   // 주민끼리 싸우는 중 (tickBrawl 이 움직임)
      if (now < (fx.stillUntil || 0)) { v.walk = false; return; }   // 시험용 RPG.debugStill: 잠깐 제자리에 세움
      if (v.goPath && v.goPath.length) {   // 정해진 곳(연못 등)으로 걸어가는 중
        const [gx, gy] = v.goPath[0], dx = gx - v.x, dy = gy - v.y, d = Math.hypot(dx, dy), s = PACE.go * dt;
        v.walk = true; v.spd = PACE.go; v.dir = dirTo([v.x, v.y], [gx, gy]);
        if (d <= s) { v.x = gx; v.y = gy; v.goPath.shift(); if (!v.goPath.length) v.goPath = null; } else { v.x += dx / d * s; v.y += dy / d * s; }
        return;
      }
      // 사는 곳(또는 지키는 곳)에서 멀어졌으면 길을 찾아 돌아간다 (싸움·연못 차지가 끝난 뒤)
      if ((Math.abs(v.x - v.at[0]) > v.roam + 2.5 || Math.abs(v.y - v.at[1]) > v.roam + 2.5) && !(v.homeTry > now)) {
        v.homeTry = now + 2000;
        const p = findPath(v.at[0], v.at[1], [Math.round(v.x), Math.round(v.y)]);
        if (p.length) { v.goPath = p.map(([px, py]) => [px / T, py / T]); return; }
      }
      if (v.claim) { v.walk = false; v.dir = dayPhase().night ? 'down' : dirTo([v.x, v.y], [me.x / T, me.y / T]); return; }   // 연못을 지키고 섰다 (밤에는 잠)
      // 계약 전: 배고픈 주민은 옆 덤불의 열매를 먼저 따 먹는다 (먹을 것이 점점 모자라진다)
      if (!lawful() && !v.to && fightData() && Math.random() < dt * 0.25) {
        const m = curMap(), bx = Math.round(v.x), by = Math.round(v.y);
        const b = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [bx + dx, by + dy]).find(([x, y]) => cellAt(m, x, y) === 'b' && ripe(x + ',' + y, fx.picked));
        if (b) { fx.picked[b[0] + ',' + b[1]] = now; v.dir = dirTo([v.x, v.y], b); v.until = now + 1200; v.munch = now; }
      }
      // 맞았거나, 내가 빼앗은 뒤(계약 전)에는 나를 피해 달아난다
      // 달아나기 (선생님: "가까이 가면 너무 빨리 뛰어서 말도 못 걸고 싸우지도 못한다"):
      // 맞은 직후(scare)는 서둘러(2.6칸/초), 내가 빼앗은 뒤 경계할 때(wary)는 2칸 안에 오면 걸음으로(2칸/초) 피하고,
      // 2.5초 넘게 쫓기면 지쳐서 3.5초 멈춰 선다(그동안 말 걸기·싸움 가능). 나는 4칸/초라 따라잡을 수 있다
      const scared = (v.scare || 0) > now, tired = (v.stand || 0) > now;
      const flee = canMove() && (scared || (fx.wary && !lawful() && !tired && Math.hypot(v.x - p[0], v.y - p[1]) < 2));
      const limp = v.hp !== undefined && v.hp < (folkSpec(v).hp || 1) ? 0.55 : 1;   // 다친 사람은 다리를 절어 느리다
      if (flee) {
        v.fleeT = (v.fleeT || 0) + dt;
        if (!scared && v.fleeT > 2.5) { v.stand = now + 3500; v.fleeT = 0; v.walk = false; v.dir = dirTo([v.x, v.y], p); return; }
        const sp = (scared ? PACE.hurry : PACE.go) * limp; v.spd = sp; return roam(v, dt, sp, p);
      }
      v.fleeT = Math.max(0, (v.fleeT || 0) - dt * 0.5);   // 잠깐 벗어났다고 바로 기운이 돌아오지는 않는다 (0으로 되돌리면 끝없이 달아날 수 있었다)
      if (tired) { v.walk = false; v.dir = dirTo([v.x, v.y], p); return; }   // 지쳐 멈춰 서서 나를 본다
      if (v.until > now || near === v || me.autoTalk === v) { v.walk = false; return; }   // 말하는 중이거나 내가 다가오면 멈춤
      v.spd = PACE.stroll * limp; roam(v, dt, PACE.stroll * limp);
    });
    animals().forEach(a => {
      if (a.fight && !canMove()) a.fight = null;
      if (a.gone || knockMove(a)) return;
      if (a.fight) return tickCounter(a, dt, now);
      // 멧돼지는 다가가도 달아나지 않는다 (건드리면 맞선다)
      const scared = canMove() && ((a.kind !== 'boar' && Math.hypot(a.x - p[0], a.y - p[1]) < 2.4) || (a.scare || 0) > now);
      roam(a, dt, scared ? 3 : a.kind === 'rabbit' ? 1.6 : 1, scared ? p : null);
    });
  }
  function drawFolk() {
    const now = performance.now();
    folk().forEach(v => {
      const munch = v.munch && now - v.munch < 1300, talking = v.until > now && !munch, hit = now - (v.hit || 0) < 400;
      if (hit && tick(60) % 2) return;   // 맞으면 깜빡
      const f = v.fight, px = v.x * T + shake(hit), py = v.y * T;
      chara(px, py, { look: v.look, dir: talking ? v.face : v.dir, walk: v.walk, spd: v.spd, slash: f && f.phase === 'stab' ? Math.min(1, (now - f.t) / STAB_LEN) : null, raise: (f && f.phase === 'raise') || (v.brawl === 'atk' && fx.brawl && fx.brawl.phase === 'raise'), bag: v.bag, sit: v.claim && dayPhase().night && !f });
      if (munch) emo(px, py, 'berry');
      if (v.claim && !f && !v.goPath) { if (dayPhase().night) emo(px, py, 'z'); else if (Math.hypot(v.x - me.x / T, v.y - me.y / T) < 5) emo(px, py, '!'); }
      if (f) {
        const q = f.phase === 'stab' ? Math.min(1, (now - f.t) / STAB_LEN) : 0;
        swordAt(px, py, v.dir, f.phase === 'stab' ? q : f.phase === 'raise' ? 'raise' : 'hold');
        const max = folkSpec(v).hp || 1;   // 머리 위 체력 칸
        add(9998, () => { for (let i = 0; i < max; i++) R(px + 8 - max * 2 + i * 4, py - 4, 3, 2, i < v.hp ? '#e03131' : '#5c5346'); });
        if (f.phase === 'raise' || f.phase === 'warn') emo(px, py, '!');
      }
      else if (hit) emo(v.x * T, v.y * T, '!');
      // 🩸 다친 사람은 멀쩡하지 않다: 머리 위 남은 체력, 몸에 핏자국, 걸으면 핏방울을 흘리고 다리를 전다
      const maxHp = folkSpec(v).hp || 1;
      if (!f && v.hp !== undefined && v.hp < maxHp) {
        add(9998, () => { for (let i = 0; i < maxHp; i++) R(px + 8 - maxHp * 2 + i * 4, py - 4, 3, 2, i < v.hp ? '#e03131' : '#5c5346'); });
        add(py + 16.5, () => { R(px + 6, py + 6, 2, 2, '#c92a2a'); P(px + 9, py + 8, '#a61e1e'); if (v.hp <= 0) { R(px + 5, py + 9, 3, 1, '#c92a2a'); } });
        if (v.walk && (!v.bleedT || now - v.bleedT > 450)) { v.bleedT = now; (fx.blood = fx.blood || []).push({ x: px + 7 + Math.random() * 2, y: py + 14, t: now }); }
      }
      if (talking) emo(v.x * T, v.y * T, '...');
    });
    animals().forEach(a => {
      if (a.gone) {   // 쓰러진 멧돼지는 1초 동안 쓰러지는 모습을 보여 주고 사라진다
        const k = (now - (a.died || 0)) / 1000;
        if (a.kind === 'boar' && k < 1) { const px = a.x * T, py = a.y * T; add(py + 14, () => { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; beastArt('boar', px, py, 2, Math.min(3, Math.floor(k * 5)), a.side === 'left'); ctx.globalAlpha = 1; }); }
        return;
      }
      if (now - (a.hit || 0) < 320 && tick(60) % 2) return;
      const px = a.x * T + shake(now - (a.hit || 0) < 320), py = a.y * T, left = a.side === 'left';
      if (a.kind === 'deer') {
        // 쉬는 동안에는 가끔 고개를 숙여 풀을 뜯는다
        const graze = !a.walk && tick(900 + (a.at[0] & 3) * 130) % 3 === 0;
        const doe = (a.at[0] + a.at[1]) & 1;   // 수사슴·암사슴을 섞어서
        add(py + 14, () => {
          if (beastArt('deer', px, py, doe, a.walk ? tick(140) % 4 : graze ? 1 : 0, left)) return;
          ctx.drawImage(sprite('deer', DEER, { A: '#d7c4a3', D: '#a0703c', E: '#222', W: '#f5f5f5', K: '#5a361f' }, left), px - 1, py + 3 + (a.walk ? tick(120) % 2 : 0));
          if (graze) { const hx = left ? px + 1 : px + 10; R(hx, py + 4, 5, 4, '#6b9a4a'); R(hx, py + 8, 5, 3, '#a0703c'); }
        });
      } else if (a.kind === 'boar') {
        const f = a.fight, lunge = f && f.phase === 'stab' ? (left ? -3 : 3) * Math.sin(Math.min(1, (now - f.t) / STAB_LEN) * Math.PI) : 0;
        const paw = f && f.phase === 'raise' ? tick(80) % 2 : 0;   // 돌진 전에 앞발로 땅을 긁는다
        // 들이받기: 칼을 휘두르는 시간 동안 6칸을 차례로. 앞발 긁기(raise)는 0·1칸을 오간다
        const bcol = f && f.phase === 'stab' ? Math.min(5, Math.floor(Math.min(1, (now - f.t) / STAB_LEN) * 6)) : f && f.phase === 'raise' ? tick(120) % 2 : a.walk ? tick(130) % 4 : 0;
        const brow = f && (f.phase === 'stab' || f.phase === 'raise') ? 1 : 0;
        add(py + 14, () => beastArt('boar', px + (f && f.phase === 'stab' ? lunge : 0), py, brow, bcol, left) || ctx.drawImage(sprite('boar', BOAR, { B: '#5a3a28', E: '#111', S: '#d9a088', W: '#f5f5f5', K: '#2a1a10' }, left), px - 1 + lunge + paw, py + 5 + (a.walk ? tick(110) % 2 : 0)));
        if (f) {
          const max = (beastSpec(a) || {}).hp || 1;
          add(9998, () => { for (let i = 0; i < max; i++) R(px + 8 - max * 2 + i * 4, py + 1, 3, 2, i < a.hp ? '#e03131' : '#5c5346'); });
          if (f.phase === 'raise') emo(px, py + 2, '!');
        }
      } else {
        const hop = a.walk ? Math.round(Math.abs(Math.sin(t / 90)) * 3) : 0;
        add(py + 14, () => beastArt('rabbit', px, py, a.walk ? 0 : 1, a.walk ? tick(100) % 4 : tick(700 + (a.at[0] & 3) * 90) % 4, left) || ctx.drawImage(sprite('rabbit', RABBIT, { A: '#d0d0d0', W: '#e8e8e8', E: '#333' }, left), px + 3, py + 8 - hop));
      }
    });
  }

  // ---------- 선택 동작 ----------
  // dur: 길이(ms), hide: 동작 중 기본 장면에서 감출 인물, me: 내 움직임(끝 위치가 다음 카드의 내 자리),
  // end: 끝 위치를 따로 정할 때, early: 동작 도중 미리 나타나는 섬 변화
  // h2 함께 사냥에서 내가 걷는 길 (이웃과 나란히 → 왼쪽에서 다가감). HUNT_END: 사슴을 잡고 서로 갈리는 순간
  const HUNT_END = 0.62, HUNT_ME = [[0, 4, 3, 'right'], [0.1, 4, 3, 'right'], [0.24, 5.4, 2.6], [0.4, 6.4, 2.6], [0.41, 6.4, 2.6, 'right'], [0.62, 6.4, 2.6, 'right']];
  const ACTS = {
    'h1-give': { dur: 4200, hide: ['me', 'stranger'], me: [[0, 2, 4, 'right'], [0.12, 2, 3.5, 'up'], [0.3, 2, 3.5, 'up'], [0.4, 2, 4, 'right'], [1, 2, 4, 'right']], draw(k, M) {
      // 오두막에 들어가 먹을 것을 꺼내 와서 건넨다 → 받은 사람이 오두막 안을 슬쩍 보고 떠난다
      const S = at(k, [[0, 3.3, 4, 'left'], [0.55, 3.3, 4, 'left'], [0.6, 3.1, 3.8, 'up'], [0.76, 3.1, 3.8, 'up'], [1, 10.6, 3.2]]);
      if (k > 0.1 && k < 0.34 || k > 0.58 && k < 0.76) add(T + 47, () => R(T + 20, T + 35, 8, 12, '#120c08'));
      if (!(k > 0.2 && k < 0.3)) ch(M, ME, { meat: k > 0.3 && k < 0.44 });
      ch(S, STR, { meat: k > 0.5 });
      fly(seg(k, 0.44, 0.5), [M.x + 11, M.y + 8], [S.x + 1, S.y + 8], 'meat');
      if (k > 0.6 && k < 0.76) emo(S.x, S.y, '?');
      if (k > 0.8) emo(M.x, M.y, '...');
    } },
    'h1-lock': { dur: 3600, hide: ['me', 'stranger'], me: [[0, 2, 4, 'right'], [0.15, 2, 3.6, 'up'], [0.25, 2, 3.3, 'up']], end: [2, 4], draw(k, M) {
      // 오두막에 들어가 문을 잠근다 → 낯선 사람이 문을 두드리다 떠난다
      if (k < 0.25) ch(M, ME);
      if (k > 0.25) add(T + 47, () => { R(T + 17, T + 40, 14, 2, '#3a2414'); R(T + 36, T + 37, 7, 5, '#283040'); });
      const knock = k > 0.4 && k < 0.8;
      const S = at(k, [[0, 3.3, 4, 'left'], [0.3, 3.3, 4, 'left'], [0.38, 2.4, 4, 'up'], [0.8, 2.4, 4, 'up'], [1, 10.6, 3.2]]);
      ch({ x: S.x + shake(knock), y: S.y, walk: S.walk, dir: S.dir }, STR, { raise: knock && tick(150) % 2 });
      if (knock) emo(S.x, S.y, '!');
    } },
    // 함께 사냥: 둘이 나란히 다가가 → 양쪽에서 에워싸고 → 이웃이 몰고 내가 치고, 둘이 같이 잡는다. 그다음이 갈린다 (선생님: "혼자 사냥하는 것 같아")
    'h2-betray': { dur: 7200, hide: ['me', 'neighbor', 'deer'], me: HUNT_ME.concat([[1, 6.4, 2.6, 'right']]), draw(k, M) {
      huntTogether(k, M);
      if (k < HUNT_END) return;
      const N = at(k, [[HUNT_END, 9, 2.6, 'left'], [0.7, 8, 2.6, 'left'], [0.76, 8, 2.6, 'left'], [0.97, 11.6, 5.6]]);
      if (k < 0.72) item(7.8 * T, 2.9 * T, 'meat');
      ch(N, NB, { meat: k >= 0.72, spd: k > 0.76 ? PACE.flee : PACE.go });   // 고기를 집어 들고 혼자 달아난다
      ch(M, ME);
      if (k > 0.78) emo(M.x, M.y, '!');
      if (k > 0.8 && k < 0.95) emo(N.x, N.y, 'note');
    } },
    'h2-share': { dur: 7600, hide: ['me', 'neighbor', 'deer'], me: HUNT_ME.concat([[0.68, 6.4, 2.6, 'left'], [0.84, 4, 2, 'left'], [1, 4, 2, 'right']]), draw(k, M) {
      huntTogether(k, M);
      if (k < HUNT_END) return;
      const sit = k > 0.86, N = at(k, [[HUNT_END, 9, 2.6, 'left'], [0.68, 8, 2.6, 'left'], [0.84, 6, 2, 'left']]);
      if (k < 0.68) item(7.8 * T, 2.9 * T, 'meat');
      if (k > 0.76) campfire(5, 2, sit);
      ch(N, NB, { meat: k >= 0.68 && !sit, sit });
      ch(M, ME, { meat: k >= 0.68 && !sit, sit });   // 반씩 나눠 들고 모닥불로
      if (sit) { emo(M.x, M.y + 3, 'heart'); emo(N.x, N.y + 3, 'heart'); }
    } },
    'h2-alone': { dur: 3400, hide: ['me', 'neighbor', 'deer'], me: [[0, 4, 3, 'right'], [0.3, 4, 3, 'left'], [0.7, 2.4, 4.4, 'left']], draw(k, M) {
      const N = at(k, [[0, 5, 3, 'left'], [0.25, 5, 3, 'left'], [0.7, 10.5, 3]]);
      ch(N, NB);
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
    // 경계: 오두막 앞에서 창과 횃불을 들고 지킨다. 멀리 있던 무리는 이쪽을 한 번 보더니 그냥 지나간다 (싸우지 않음, 망보기)
    'h3-watch': { dur: 4200, hide: ['me', 'raiders'], me: [[0, 7, 2.6, 'up'], [0.12, 6, 3], [0.18, 6, 3, 'right'], [0.42, 8.2, 3], [0.5, 8.2, 3, 'right'], [0.72, 6, 3], [0.8, 6, 3, 'right'], [1, 7, 2.6, 'up']], draw(k, M) {
      const armed = k > 0.15;
      ch(M, ME, { spear: armed, torch: armed });
      if (k > 0.2 && k < 0.5) emo(M.x, M.y, '!');
      RAIDERS.forEach(([x, y, d], i) => {
        const p = at(k, [[0, x, y, d], [0.3, x, y, 'left'], [0.5, x, y, 'left'], [0.95, x + 5, y - 0.6]]);
        if (k > 0.3 && k < 0.5 && i === 1) emo(p.x, p.y, '?');
        ch(p, THIEF, { spear: 1, spd: PACE.stroll });
      });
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
    // -done: 학생이 직접 한 뒤의 짧은 마무리 (내 자리는 그대로)
    'h6-lay-done': { dur: 1800, hide: ['me'], me: [[0, 5, 5, 'down']], draw(k, M) { weaponPile(2, 5); ch(M, ME); crowdEmo(i => k > 0.15 + i * 0.05 ? (i % 3 ? 'ok' : 'heart') : null); } },
    'h7-all-done': { dur: 1600, hide: ['me'], me: [[0, 5, 5, 'down']], draw(k, M) { table(5, 5, 1); ch(M, ME); crowdEmo(i => k > 0.1 + i * 0.06 ? 'ok' : null); } },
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
  // h2 함께 사냥 (HUNT_END 까지): 나는 왼쪽에서, 이웃은 아래로 돌아 오른쪽에서 사슴을 에워싼다
  function huntTogether(k, M) {
    if (k >= HUNT_END) return;
    const N = at(k, [[0, 5, 3, 'left'], [0.08, 5, 3, 'left'], [0.2, 5.6, 3.7], [0.36, 9, 3.7], [0.42, 9, 2.6], [0.43, 9, 2.6, 'left'], [HUNT_END, 9, 2.6, 'left']]);
    // 사슴: 이웃이 몰면 내 쪽으로 달아나다 둘 사이에 갇힌다
    const D = at(k, [[0, 8, 2.2, 'right'], [0.4, 8, 2.2, 'right'], [0.46, 7.5, 2.6, 'left'], [HUNT_END, 7.6, 2.6, 'left']]);
    const mine = seg(k, 0.46, 0.53), his = seg(k, 0.49, 0.56), swinging = q => q > 0 && q < 1;
    if (k < 0.55) { if (!(k > 0.49 && tick(60) % 2)) deer(D.x, D.y, D.dir === 'left'); } else deerDown(7.6 * T, 2.4 * T);
    ch(M, ME, swinging(mine) ? { slash: mine, move: 0 } : {});
    ch(N, NB, swinging(his) ? { slash: his } : { raise: k > 0.43 && k <= 0.49 });
    if (k > 0.14 && k < HUNT_END - 0.02) swordAt(N.x, N.y, N.dir, swinging(his) ? his : k > 0.43 && k <= 0.49 ? 'raise' : 'hold');
    if (k < 0.08) emo(N.x, N.y, 'note');
    if (k > 0.38 && k < 0.45) emo(D.x, D.y, '!');
    if (k > 0.56) { emo(M.x, M.y, 'ok'); emo(N.x, N.y, 'ok'); }
  }

  // ---------- 홉스 섬 장면 ----------
  function buildHobbes() {
    hut();
    houses();
    field();
    when('wall1', () => wallTiles(4, 6));
    when('wall2', () => wallTiles(7, 8));
    // h3: 멀리 언덕 위에 무기를 든 무리가 모여 있다 (내 쪽을 노려보지 않고, 저희끼리 모여 서 있음). 오른쪽에서 걸어와 모인다
    when('raiders', () => {
      const k = Math.min(1, (performance.now() - (born.raiders || 0)) / 2600);
      RAIDERS.forEach(([x, y, d], i) => { const w = k < 1, p = at(k, [[0, x + 4, y], [1, x, y]]); chara(p.x, p.y, { look: RAID_LOOKS[[1, 0, 4][i]], dir: w ? 'left' : d, walk: w, spd: PACE.stroll, spear: 1 }); });
    });
    when('raided', () => bigFire(7, 5));
    when('fire', () => bigFire(8, 4));
    when('chaos', () => bigFire(1, 5));
    when('field-lost', () => { if (!has('thief')) chara(7 * T, 4 * T, { look: THIEF, dir: 'left', spear: 1 }); });
    when('thief', () => chara(7 * T, 4 * T, { look: THIEF, dir: 'left', bag: 1 }));
    when('stranger', () => {
      if (target && target.knock && !knockOff) {   // 문 앞에서 똑똑 두드리며 기다린다
        const knock = tick(900) % 3 !== 2;
        chara(2.4 * T + shake(knock), 4 * T, { look: STR, dir: 'up', raise: knock && tick(150) % 2 });
        return;
      }
      // 내가 다가오면 돌아서서 옆으로 비켜 선다
      const k = knockOff ? Math.min(1, (performance.now() - knockOff) / 500) : 1;
      chara((2.4 + 0.9 * k) * T, 4 * T, { look: STR, dir: k < 1 ? 'right' : 'left', walk: k < 1 });
    });
    when('neighbor', () => chara(5 * T, 3 * T, { look: NB, dir: 'left' }));
    when('deer', () => deer(8 * T, 2 * T, true));
    when('shared-meat', () => campfire(5, 2, 1));
    when('rabbit', () => rabbit(1 * T, 4.4 * T));
    when('weapons-down', () => weaponPile(2, 5));
    if (!fx.task) when('scroll', () => table(5, 5, has('signed')));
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
  const me = { x: 7 * T, y: 6 * T, dir: 'up', walk: false, path: [], hold: null, autoTalk: null };
  let knockOff = 0;       // 문 두드리던 사람이 돌아선 때
  const npcAt = () => target.knock && knockOff ? target.knock : target.npc;   // ❗ 인물이 지금 서 있는 곳
  // idle: 멈춤, free: 자유롭게 걷기(찾아갈 사람 없음), explore: 자유롭게 걷기(❗ 인물 있음),
  // approach: 💬를 눌러 대화 자리로 가는 중, talk: 대화 중, act: 선택 동작
  let mode = 'idle';
  // 💬 대화창이 떠 있는 동안은 세상이 멈춘다(frozen): 나도 못 움직이고, 주민·동물·시간·배고픔도 그대로 (글을 다 읽을 수 있게)
  let frozen = false;
  const canMove = () => !frozen && (mode === 'free' || mode === 'explore');
  // 밤에는 ❗ 이야기 인물도 잠든다: 말을 걸 수 없고 💤만 뜬다 (밤에 사냥하자고 찾아오는 일이 없게)
  const targetAsleep = () => !!dayData() && dayPhase().night;
  // 가까이 있어서 말을 걸 수 있는 상대: 'target'(❗ 인물) 또는 주민
  let near = null, onNear = null, onSay = null;
  function setNear(n) {
    if (n === near) return;
    near = n;
    if (n === 'target' && target.knock && !knockOff) knockOff = performance.now();   // 내가 다가오면 문 두드리던 사람이 돌아선다
    if (onNear) onNear(!n ? null : n === 'target' ? { kind: 'target' } : { kind: 'folk', name: talkOf(n).name });
  }
  function findNear() {
    if (!canMove() || fx.task) return null;   // 직접 하는 일 중에는 말 걸기 단추를 띄우지 않는다
    if (mode === 'explore' && target && !targetAsleep()) {
      const [nx, ny] = npcAt(), [sx, sy] = target.stand;
      if (Math.hypot(me.x - nx * T, me.y - ny * T) < 1.6 * T || Math.hypot(me.x - sx * T, me.y - sy * T) < 0.8 * T) return 'target';
    }
    return folk().find(v => Math.hypot(me.x - v.x * T, me.y - v.y * T) < 1.5 * T) || null;
  }
  // 💬 말 걸기
  function talk() {
    const n = near;
    if (!n) return false;
    me.hold = null; me.autoTalk = null;
    if (n === 'target') {
      // 대화 자리까지 길을 찾아 걷는다 (벽·나무를 뚫고 가지 않게). 마지막에 정확한 자리로
      const [sx, sy] = target.stand;
      me.path = findPath(Math.round(sx), Math.round(sy)).concat([[sx * T, sy * T]]);
      mode = 'approach'; setNear(null); return true;
    }
    const line = talkOf(n), p = [me.x / T, me.y / T];
    n.face = dirTo([n.x, n.y], p); n.until = performance.now() + 3500; me.dir = dirTo(p, [n.x, n.y]); me.path = [];
    if (window.Sound) window.Sound.play('talk');
    const said = n.claim && !lawful() && claimData() ? (dayPhase().night ? claimData().asleep : claimData().talk) : fx.wary && !lawful() && fightData() ? fightData().shun : has('leviathan') ? line.after : line.before;
    if (onSay) onSay(line.name, said);
    // 계약 전: 누구와 말해도 서로 믿지 못한다 → 두 사람째(또는 나를 피하면 바로) '고독'
    if (fightData() && !lawful() && !fx.lonely) {
      fx.talked[n.id] = 1;
      if (fx.wary || Object.keys(fx.talked).length >= 2) { fx.lonely = true; setTimeout(() => { if (onFight) onFight({ kind: 'lonely' }); }, 1800); }
    }
    return true;
  }
  // 화면(카메라): 걷는 동안은 캐릭터를 따라가고, 대화·동작 중에는 마을을 가운데에 둔다
  function camGoal() {
    const [wL, wR, wT, wB] = worldBox(curMap());
    let gx = W / 2 - CW / 2, gy = (H - VH) / 2;   // 마을이 화면 가운데에
    if (canMove() || mode === 'approach') {
      const follow = (c, cam, size, dz) => c > cam + size / 2 + dz ? c - dz - size / 2 : c < cam + size / 2 - dz ? c + dz - size / 2 : cam;
      gx = follow(me.x + 8, camX, CW, Math.min(32, CW / 6));
      gy = follow(me.y + 8, camY, VH, 24);
    }
    const clamp = (v, a, b) => b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v));
    return [clamp(gx, wL, wR - CW), clamp(gy, wT, wB - VH)];
  }
  let target = null;      // { npc, stand, face, cb }
  let lastT = 0;
  const SPEED = 64;       // 1초에 4칸
  function blocked(tx, ty, self) {
    const map = curMap();
    const ch = cellAt(map, tx, ty);
    if (ch === 'T' || ch === 'w' || ch === 'r' || ch === 'b') return true;
    if ((HOUSES[scene.island] || []).some(h => tx >= h.x && tx <= h.x + 2 && ty >= h.y && ty <= h.y + 2)) return true;   // 이웃 오두막
    if (folk().some(v => v !== self && ((Math.round(v.x) === tx && Math.round(v.y) === ty) || (v.to && v.to[0] === tx && v.to[1] === ty)))) return true;
    if (scene.island === 'hobbes') {
      if (tx >= 1 && tx <= 3 && ty >= 1 && ty <= 3) return true;       // 오두막
      if (ty === 1 && tx >= 4 && tx <= 6 && has('wall1')) return true;
      if (ty === 1 && tx >= 7 && tx <= 8 && has('wall2')) return true;
    }
    return false;
  }
  const tileOf = (x, y) => [Math.round(x / T), Math.round(y / T)];
  function findPath(tx, ty, from) {     // 칸 단위 너비 우선 탐색 (from: 출발 칸, 없으면 내 자리)
    const [sx, sy] = from || tileOf(me.x, me.y);
    if (blocked(tx, ty)) {             // 못 가는 칸을 누르면 가장 가까운 갈 수 있는 칸으로
      let best = null, bd = 1e9;
      const m = curMap();
      for (let y = m.y0; y < m.y0 + m.rows.length; y++) for (let x = m.x0; x < m.x0 + m.rows[0].length; x++) {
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
  let stepT = 0;
  function update(dt) {
    const [gx, gy] = camGoal(), k = camSnap ? 1 : Math.min(1, dt * 5);
    camX += (gx - camX) * k; camY += (gy - camY) * k; camSnap = false;
    moveFolk(dt);
    tickClock(dt); tickSleep(); tickBrawl(dt); tickClaim();
    tickTask();
    tickRaid(dt); tickHome(dt); tickFish(); tickHunger(dt); tickThirst(dt); tickWary(dt);
    const wasWalking = me.walk;
    me.walk = false;
    if (fx.busy && performance.now() - fx.busy.t > fx.busy.dur) fx.busy = null;
    const ak = actKind();   // 행동 버튼 모양 (말 걸기·공격·따기·마시기·낚시·잠자기)
    if (ak !== fx.actKind) { fx.actKind = ak; if (onAct) onAct(ak); }
    if (!canMove() && mode !== 'approach') { setNear(null); return; }
    if (fx.swing || fx.busy || fx.sleep) return;   // 칼을 휘두르거나, 따거나 마시거나, 자는 동안은 멈춤
    const dist = SPEED * dt;
    if (canMove() && me.hold) {
      // 조이스틱·화살표: 어느 방향으로든 움직이고, 막히면 막히지 않은 쪽(가로 또는 세로)으로 미끄러진다
      me.path = [];
      const [vx, vy] = me.hold, mag = Math.min(1, Math.hypot(vx, vy)), len = Math.hypot(vx, vy);
      const ux = vx / len, uy = vy / len, s = dist * mag;
      me.dir = Math.abs(ux) >= Math.abs(uy) ? (ux > 0 ? 'right' : 'left') : (uy > 0 ? 'down' : 'up');
      // 발밑(가로 6점 × 세로 4점) 네 귀퉁이가 모두 갈 수 있는 칸인지
      const free = (x, y) => [[3, 10], [12, 10], [3, 14], [12, 14]].every(([fx, fy]) => !blocked(Math.floor((x + fx) / T), Math.floor((y + fy) / T)));
      const ox = me.x, oy = me.y, stuck = !free(me.x, me.y);   // 이미 막힌 곳에 걸쳐 있으면 빠져나올 수 있게
      if (stuck || free(me.x + ux * s, me.y)) me.x += ux * s;
      if (stuck || free(me.x, me.y + uy * s)) me.y += uy * s;
      me.walk = me.x !== ox || me.y !== oy;
    } else if (me.path.length) {
      if (stepTo(me.path[0][0], me.path[0][1], dist)) me.path.shift();
      me.walk = true;
    }
    // 발소리: 걷는 동안 0.28초마다 '톡'
    if (me.walk) { stepT -= dt; if (stepT <= 0) { stepT = 0.28; if (window.Sound) window.Sound.play('step'); } } else if (!wasWalking) stepT = 0;
    // 가까이 온 상대 알리기. 지도를 눌러 상대에게 간 거라면 도착하면 바로 말을 건다
    setNear(findNear());
    if (me.autoTalk && !me.path.length) { if (near && (near === me.autoTalk)) talk(); me.autoTalk = null; }
    if (mode === 'approach' && !me.path.length) {
      me.dir = target.face; mode = 'talk';
      if (window.Sound) window.Sound.play('talk');
      const cb = target.cb; setTimeout(cb, 200);
    }
  }
  function drawMe() {
    if (hidden('me') || has('fled')) return;
    const sit = has('captured');
    const now = performance.now();
    if (fx.faint) {   // 목숨을 다 잃음: 쓰러진 뒤(0.9초) 그 자리에 내 무덤이 솟는다
      const k = (now - fx.faint) / 900;
      if (k < 1.6) chara(me.x, me.y, { look: ME, dir: me.dir, faint: Math.min(1, k) });
      if (k > 1.2) { const x = me.x, y = me.y, up = Math.round(Math.min(1, (k - 1.2) / 0.5) * 8); add(y + 13, () => { R(x + 3, y + 11, 10, 3, '#6b4a2b'); R(x + 4, y + 10, 8, 1, '#7d5a36'); R(x + 7, y + 12 - up, 2, up, '#8b5a2b'); if (up > 5) R(x + 5, y + 14 - up, 6, 2, '#8b5a2b'); }); }
      return;
    }
    if (fx.meHit && now - fx.meHit < 450 && tick(60) % 2) return;   // 습격당하면 깜빡
    // 칼 베기: 몸도 베는 쪽으로 살짝 나간다
    const sw = fx.swing && canMove(), q = sw ? Math.min(1, (now - fx.swing) / (fx.swingLen || STAB_LEN)) : 0, [ux, uy] = DIRS[me.dir];
    const lunge = sw ? swingLunge(q) : 0, px = me.x + ux * lunge, py = me.y + uy * lunge;
    const crouch = !!(fx.busy && canMove());   // 따기·마시기: 그쪽을 보고 몸을 숙였다 폈다 (다침 그림으로 앉히면 넘어지는 것처럼 보였다)
    // 😴 집에 들어가 자기: 문으로 걸어 들어가 사라졌다가(문 위에 Zz), 아침에 문에서 나온다
    if (fx.sleep) {
      const k = (now - fx.sleep.t) / SLEEP_LEN, dx = DOOR[0] * T, dy = DOOR[1] * T;
      if (k < 0.1) { const e = k / 0.1; chara(me.x + (dx - me.x) * e, me.y + (dy - me.y) * e, { look: ME, dir: 'up', walk: true }); return; }
      if (k < 0.86) return;
      chara(dx, dy, { look: ME, dir: 'down', walk: false }); return;
    }
    if (crouch && fx.busy.kind === 'drink') drinkFx(fx.busy, now);
    const ts = taskNow();
    chara(px, py + (crouch ? 1 + (tick(180) % 2) : 0), { look: sw && bare() ? Object.assign({}, ME, { weapon: 'spear' }) : ME, paper: !!(ts && ts.carry), dir: sit ? 'down' : me.dir, walk: me.walk && !crouch, sit, rope: sit, slash: sw ? q : null, move: fx.move, spd: 4,
      spear: !sw && (has('lookout') || has('watch')), torch: has('lookout') && !has('leviathan'), hurt: (scene.gauge || 0) >= 70 });
  }
  // 💧 물 마시기: 바라보는 물 칸에 물결이 퍼지고, 두 손으로 떠 올린 물방울이 튄다
  function drinkFx(b, now) {
    const k = Math.min(1, (now - b.t) / b.dur), wx = b.gx * T + 8, wy = b.gy * T + 9;
    add(-1e4 + 1, () => {
      ctx.strokeStyle = '#e7f5ff'; ctx.lineWidth = 1;
      [0, 0.35].forEach(d => { const q = (k + d) % 1; ctx.globalAlpha = 0.8 * (1 - q); ctx.beginPath(); ctx.ellipse(wx, wy, 2 + q * 6, 1 + q * 3, 0, 0, Math.PI * 2); ctx.stroke(); });
      ctx.globalAlpha = 1;
    });
    const hx = me.x + 8 + DIRS[me.dir][0] * 5, hy = me.y + 8;
    add(me.y + 20, () => { for (let i = 0; i < 3; i++) { const q = (k * 2 + i / 3) % 1; P(Math.round(hx + (i - 1) * 2), Math.round(hy - q * 4), q < 0.7 ? '#a5d8ff' : '#e7f5ff'); } });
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

  // ---------- 리바이어던 (계약 뒤 화면 위쪽에 반투명하게 떠서 섬을 내려다본다) ----------
  let giantImg = null;
  // 1651년 『리바이어던』 초판 표지 그림(아브라함 보스)을 따라: 언덕 뒤로 솟은 거대한 왕, 왕관과 긴 머리·콧수염·짧은 턱수염,
  // 몸은 왕(머리) 쪽을 바라보는 작은 사람들(뒷모습)로 이루어져 있고, 오른손(보는 쪽 왼쪽)에 칼, 왼손(보는 쪽 오른쪽)에 주교 지팡이.
  // 발아래에는 언덕과 마을·교회. 옛 판화처럼 갈색 잉크 색 (120×76)
  function giant() {
    if (giantImg) return giantImg;
    const w = 120, h = 76, TOP = 5, c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2 + TOP;   // TOP: 왕관 십자가가 잘리지 않게 위 여백
    const g = c.getContext('2d');
    const r = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(Math.round(x) + 1, Math.round(y) + 1 + TOP, ww, hh); };
    const INK = '#2e2218', DARK = '#5a4330', MID = '#8a6a48', LIGHT = '#c9ab7f', PAPER = '#ead7b0', SKIN = '#e8c9a0', SKIN2 = '#c9a27a';
    const cx = 60;
    // --- 몸과 팔의 모양 (작은 사람들로 채울 곳) ---
    const mask = new Set(), add = (x, y) => mask.add(Math.round(x) + ',' + Math.round(y));
    for (let y = 29; y < 66; y++) { const hw = 17 + Math.min(9, (y - 29) * 0.45); for (let x = -hw; x <= hw; x++) add(cx + x, y); }   // 몸통 (어깨 → 허리)
    const arm = (x0, y0, x1, y1, th) => { const n = 60; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, k = th * (1 - t * 0.35); for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) if (dx * dx + dy * dy <= k * k) add(x + dx, y + dy); } };
    arm(cx - 16, 34, cx - 32, 33, 5.5); arm(cx - 32, 33, cx - 41, 26, 4.5); arm(cx + 16, 34, cx + 32, 33, 5.5); arm(cx + 32, 33, cx + 41, 26, 4.5);   // 양팔: 옆으로 뻗었다가 팔꿈치에서 위로, 손이 어깨보다 높이
    // 작은 사람들: 밝은 바탕 위에 머리 2칸(뒷머리·모자) + 몸 2×2칸, 사이사이 틈. 모두 왕의 머리 쪽을 보고 있어 뒷모습만 보인다
    mask.forEach(k => { const [x, y] = k.split(',').map(Number); r(x, y, 1, 1, '#cbb48a'); });
    const coats = [DARK, MID, '#6b5139', '#7a6a58', '#4a3a2c', '#9a7a52'], heads = [INK, DARK, '#3b2a1c', '#6b4a2c'];
    for (let y = 29; y < 66; y += 3) for (let x = 0; x < w; x += 3) {
      const ox = x + [0, 1, 2, 1][((y - 29) / 3) % 4];   // 줄마다 조금씩 어긋나게 (빽빽한 군중)
      if (!mask.has(ox + ',' + y) || !mask.has((ox + 2) + ',' + (y + 2))) continue;
      const k = (ox * 13 + y * 7) % 97, coat = coats[k % coats.length];
      r(ox + 1, y, 1, 1, heads[k % heads.length]);   // 뒤통수
      if (k % 4 === 0) r(ox, y, 3, 1, INK);          // 챙 모자
      r(ox, y + 1, 3, 2, coat); r(ox + 2, y + 1, 1, 2, INK);   // 어깨와 등 (오른쪽 그늘)
    }
    // 어깨 위 망토 가장자리
    for (let x = -17; x <= 17; x++) r(cx + x, 29 + Math.abs(x) * 0.08, 1, 1, INK);
    // --- 칼 (오른손 = 보는 쪽 왼쪽): 손에서 위로 곧게, 칼날 끝이 하늘로 ---
    const sx = cx - 42;
    r(sx, -3, 3, 23, '#e9e4d8'); r(sx + 1, -3, 1, 23, '#ffffff'); r(sx + 2, -2, 1, 22, '#9d9483'); r(sx + 1, -4, 1, 1, '#e9e4d8');
    r(sx - 4, 19, 11, 2, '#b8862f'); r(sx - 4, 20, 11, 1, '#7a5520');   // 칼코등이
    r(sx, 21, 3, 4, SKIN); r(sx - 1, 22, 5, 3, SKIN); r(sx - 1, 24, 5, 1, SKIN2);   // 주먹
    // --- 주교 지팡이 (왼손 = 보는 쪽 오른쪽): 끝이 둥글게 말린 지팡이 ---
    const kx = cx + 42;
    r(kx, 6, 2, 58, '#7a5520'); r(kx + 1, 6, 1, 58, '#b8862f');
    [[0, 5], [1, 4], [2, 3], [3, 2], [5, 1], [7, 1], [9, 2], [10, 3], [10, 5], [9, 7], [7, 8], [5, 7], [5, 5], [7, 4]].forEach(([dx, dy]) => r(kx + dx - 1, dy - 1, 2, 2, '#b8862f'));
    r(kx - 1, 21, 5, 4, SKIN); r(kx - 1, 24, 5, 1, SKIN2);
    // --- 머리: 어깨까지 오는 긴 머리, 갸름한 얼굴 ---
    for (let y = 8; y < 33; y++) { const t = (y - 8) / 25, hw = 10 + t * 3; r(cx - hw, y, 4, 1, y % 3 ? DARK : INK); r(cx + hw - 3, y, 4, 1, y % 3 ? DARK : INK); }
    for (let dy = -10; dy <= 11; dy++) { const hw = Math.round(8.2 * Math.sqrt(1 - (dy / 11.5) ** 2)); r(cx - hw, 17 + dy, hw * 2 + 1, 1, SKIN); if (dy > -6) r(cx + hw - 2, 17 + dy, 2, 1, SKIN2); }
    for (let x = -9; x <= 9; x++) r(cx + x, 7 + Math.abs(x) * 0.12, 1, 2, DARK);   // 이마 위 머리카락
    // 눈썹·눈·코
    r(cx - 6, 13, 4, 1, INK); r(cx + 3, 13, 4, 1, INK);
    r(cx - 5, 15, 2, 1, INK); r(cx + 4, 15, 2, 1, INK);
    r(cx, 15, 1, 5, SKIN2); r(cx - 1, 20, 3, 1, SKIN2);
    // 위로 말린 콧수염, 짧고 뾰족한 턱수염
    r(cx - 5, 22, 4, 1, INK); r(cx + 2, 22, 4, 1, INK); r(cx - 6, 21, 1, 1, INK); r(cx + 6, 21, 1, 1, INK);
    r(cx - 1, 23, 3, 1, SKIN2);
    r(cx - 2, 25, 5, 2, DARK); r(cx - 1, 27, 3, 2, DARK); r(cx, 29, 1, 1, INK);
    // 판화처럼 얼굴 오른쪽에 빗금 그늘
    for (let i = 0; i < 6; i++) r(cx + 4 + (i % 2), 10 + i * 3, 1, 2, SKIN2);
    // --- 왕관: 띠 + 꽃잎 모양 장식 + 가운데 아치와 십자 ---
    r(cx - 10, 3, 21, 4, '#c9962e'); r(cx - 10, 3, 21, 1, '#f0cf6a'); r(cx - 10, 6, 21, 1, '#7a5520');
    [-10, -5, 0, 5, 10].forEach(dx => { r(cx + dx - 1, 0, 3, 3, '#c9962e'); r(cx + dx, -1, 1, 1, '#f0cf6a'); });
    r(cx, -4, 1, 4, '#c9962e'); r(cx - 1, -3, 3, 1, '#c9962e');
    r(cx - 1, 4, 3, 2, '#8c3b2e');
    // --- 발아래: 언덕, 마을의 지붕들, 첨탑이 있는 교회, 언덕 위 성 ---
    for (let x = 4; x < w - 4; x++) {
      const e = Math.abs(x - cx) / (cx - 4), hy = 58 + Math.round(3 * Math.sin(x / 9) + 2 * Math.sin(x / 4.3) + 14 * e ** 4);   // 양 끝으로 갈수록 낮아지는 둥근 언덕
      r(x, hy, 1, h - hy, x % 2 ? '#9c8a62' : '#a8956a'); r(x, hy, 1, 1, MID);
      if ((x * 7) % 11 === 0) r(x, hy + 3 + (x % 4), 1, 1, MID);   // 풀·밭 점
    }
    const house = (x, y, ww, hh) => { r(x, y, ww, hh, PAPER); r(x, y - 2, ww, 2, '#8c3b2e'); r(x + 1, y - 3, ww - 2, 1, '#8c3b2e'); r(x + 1, y + 1, 1, 1, INK); r(x, y + hh, ww, 1, DARK); };
    [[30, 66, 5, 3], [37, 67, 4, 3], [43, 65, 6, 4], [70, 66, 5, 3], [77, 65, 6, 4], [85, 67, 5, 3], [52, 69, 5, 3], [63, 70, 5, 3]].forEach(a => house(...a));
    r(57, 60, 6, 9, PAPER); r(57, 68, 6, 1, DARK); r(59, 52, 2, 8, PAPER); r(59, 49, 2, 3, '#8c3b2e'); r(60, 47, 1, 2, INK); r(59, 63, 2, 3, INK);   // 교회와 첨탑
    r(10, 59, 9, 6, LIGHT); [10, 13, 16].forEach(x => r(x, 57, 2, 2, LIGHT)); r(13, 61, 2, 3, INK);   // 왼쪽 언덕 위 성
    r(100, 60, 2, 5, LIGHT); r(99, 58, 4, 2, '#8c3b2e');   // 오른쪽 작은 탑
    // 바깥선
    const H2 = h + 2 + TOP, d = g.getImageData(0, 0, w + 2, H2), al = (x, y) => (x < 0 || y < 0 || x >= w + 2 || y >= H2) ? 0 : d.data[(y * (w + 2) + x) * 4 + 3];
    g.fillStyle = OUT;
    for (let y = 0; y < H2; y++) for (let x = 0; x < w + 2; x++) if (!al(x, y) && (al(x - 1, y) || al(x + 1, y) || al(x, y - 1) || al(x, y + 1))) g.fillRect(x, y, 1, 1);
    return (giantImg = c);
  }
  function drawGiant() {
    const q = alpha('leviathan'), rise = Math.round((1 - q) * 40);
    ctx.globalAlpha = Math.min(0.82, q * 1.5);   // 반투명: 섬 위 하늘에 떠 있는 느낌
    ctx.drawImage(giant(), Math.round(CW / 2 - 61), 2 + rise);
    ctx.globalAlpha = 1;
  }

  // ---------- 그리기 ----------
  // 화면 밖에 있는 것(점 px, py)을 화면 가장자리에서 가리키는 화살표
  function edgeArrow(px, py, color) {
    const m = 6;
    if (!(px < camX + m || px > camX + CW - m || py < camY + m || py > camY + VH - m)) return;
    const cx = camX + CW / 2, cy = camY + VH / 2, dx = px - cx, dy = py - cy;
    const sc = Math.min((CW / 2 - 9) / Math.max(1e-3, Math.abs(dx)), (VH / 2 - 9) / Math.max(1e-3, Math.abs(dy)));
    const bob = tick(300) % 2, ax = cx + dx * sc, ay = cy + dy * sc;
    const d = Math.abs(dx) / CW >= Math.abs(dy) / VH ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    const tri = (col, g) => { for (let i = 0; i < 6; i++) {
      const w = 2 * i + 1 + g * 2;
      if (d === 'left') R(ax - 3 + i - g - bob, ay - i - g, 1 + (g ? 2 : 0), w, col);
      if (d === 'right') R(ax + 2 - i - g + bob, ay - i - g, 1 + (g ? 2 : 0), w, col);
      if (d === 'up') R(ax - i - g, ay - 3 + i - g - bob, w, 1 + (g ? 2 : 0), col);
      if (d === 'down') R(ax - i - g, ay + 2 - i - g + bob, w, 1 + (g ? 2 : 0), col);
    } };
    tri(OUT, 1); tri(color, 0);
  }
  // 미니맵: 오른쪽 위. 섬 한 칸 = 1점. 나(흰 점, 깜빡), ❗ 인물(노랑), 내 오두막(빨강), 습격자(빨강 깜빡), 지금 보이는 곳(테두리)
  const MINI = {};
  function miniBase(map) {
    if (MINI[scene.island]) return MINI[scene.island];
    const w = map.rows[0].length, h = map.rows.length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), col = { w: '#2f6fbf', s: '#e6cf8f', g: '#6fae4f', T: '#2a6a36', p: '#c4935a', r: '#8a93a0', o: '#c9d36a', k: '#8b5a2b', b: '#b8326a', c: '#a7794a' };
    map.rows.forEach((r, y) => [...r].forEach((ch, x) => { g.fillStyle = col[ch] || '#6fae4f'; g.fillRect(x, y, 1, 1); }));
    (HOUSES[scene.island] || []).forEach(hs => { g.fillStyle = '#4a4f63'; g.fillRect(hs.x - map.x0, hs.y - map.y0, 3, 3); });
    g.fillStyle = '#c0392b'; g.fillRect(1 - map.x0, 1 - map.y0, 3, 3);   // 내 오두막
    return (MINI[scene.island] = c);
  }
  function drawMinimap(map) {
    // 섬이 넓어져도 미니맵은 화면 오른쪽 위에 같은 크기(가로 약 52점)로 줄여 그린다 (MZ: 1칸 = MZ점)
    const img = miniBase(map), MZ = Math.min(1, 52 / img.width), w = Math.round(img.width * MZ), h = Math.round(img.height * MZ), x = CW - w - 4, y = 4;
    ctx.globalAlpha = 0.85; R(x - 2, y - 2, w + 4, h + 4, OUT); ctx.globalAlpha = 1;
    ctx.drawImage(img, x, y, w, h);
    const dot = (tx, ty, c, sz = 2) => R(x + Math.round((tx - map.x0) * MZ) - (sz >> 1), y + Math.round((ty - map.y0) * MZ) - (sz >> 1), sz, sz, c);
    // 지금 화면에 보이는 곳
    ctx.globalAlpha = 0.6; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.strokeRect(x + Math.round((camX / T - map.x0) * MZ) + 0.5, y + Math.round((camY / T - map.y0) * MZ) + 0.5, Math.round(CW / T * MZ), Math.round(VH / T * MZ));
    ctx.globalAlpha = 1;
    if (target && mode === 'explore') { const [nx, ny] = npcAt(); if (tick(300) % 2) dot(nx + 0.5, ny + 0.5, '#ffd43b', 3); }
    if (fx.raider && tick(150) % 2) dot(fx.raider.x / T + 0.5, fx.raider.y / T + 0.5, '#ff4d4d', 3);
    if (fx.homeThief && tick(150) % 2) dot(fx.homeThief.x / T + 0.5, fx.homeThief.y / T + 0.5, '#ff4d4d', 3);
    dot(me.x / T + 0.5, me.y / T + 0.5, tick(400) % 2 ? '#ffffff' : '#74c0fc', 3);
    // 배부름 막대 (계약 전에만): 고기 그림 + 막대. 남은 배부름이 줄어들고, 30% 아래면 빨갛게 깜빡 (먹으면 가득)
    if (hungerData() && !lawful()) {
      const by = y + h + 5, bw = w - 9, q = Math.max(0, 1 - (fx.hunger || 0)), red = q < 0.3;
      R(x - 2, by - 2, w + 4, 9, OUT);
      R(x, by + 1, 4, 3, '#c0603a'); R(x + 1, by, 2, 1, '#e07a4a'); R(x + 4, by + 2, 2, 1, '#f5f5f5');   // 고기
      R(x + 8, by, bw, 5, '#3a3448');
      R(x + 8, by, Math.round(bw * q), 5, red && tick(250) % 2 ? '#ff6b6b' : red ? '#e03131' : '#f59f00');
    }
    // 물 막대: 물방울 그림 + 막대 (파랑). 남은 물이 줄어들고, 30% 아래면 빨갛게 깜빡 (마시면 가득)
    if (thirstData() && !lawful()) {
      const by = y + h + 5 + (hungerData() ? 10 : 0), bw = w - 9, q = Math.max(0, 1 - (fx.thirst || 0)), red = q < 0.3;
      R(x - 2, by - 2, w + 4, 9, OUT);
      R(x + 1, by, 2, 1, '#74c0fc'); R(x, by + 1, 4, 3, '#339af0'); P(x + 1, by + 1, '#d0ebff');   // 물방울
      R(x + 8, by, bw, 5, '#3a3448');
      R(x + 8, by, Math.round(bw * q), 5, red && tick(250) % 2 ? '#ff6b6b' : red ? '#e03131' : '#339af0');
    }
    // 시계: 해(낮)·달(밤)과 남은 시간 막대 (미니맵 왼쪽 아래)
    if (dayData()) {
      const ph = dayPhase(), D = dayData(), cx = x - 12, cy = y + 2;
      R(cx - 2, cy - 2, 10, 10, OUT);
      if (ph.night) ['.##..', '##...', '##...', '##...', '.##..', '..###'].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') P(cx + i, cy + j - 1, '#ffe8a3'); }));   // 초승달
      else { R(cx + 1, cy + 1, 4, 4, '#ffd43b'); P(cx + 3, cy - 1, '#ffd43b'); P(cx + 3, cy + 6, '#ffd43b'); P(cx - 1, cy + 3, '#ffd43b'); P(cx + 6, cy + 3, '#ffd43b'); }
      const span = ph.night ? D.night : D.day, k = Math.max(0, Math.min(1, ph.left / span));
      R(cx - 2, cy + 9, 10, 4, OUT); R(cx - 1, cy + 10, Math.round(8 * k), 2, ph.night ? '#748ffc' : '#ffa94d');
    }
    fx.graves.forEach(g => dot(g.x + 0.5, g.y + 0.5, '#adb5bd'));
    if (fx.brawl && tick(150) % 2) dot(fx.brawl.v.x + 0.5, fx.brawl.v.y + 0.5, '#ff922b', 3);
    if (fx.claim && !lawful()) dot(fx.claim.post[0] + 0.5, fx.claim.post[1] + 0.5, '#e64980');
  }
  // 바람에 날리는 나뭇잎 (화면 안에서 비스듬히 흘러가며 살랑인다). 가끔 바람이 세게 분다
  const LEAVES = Array.from({ length: 9 }, (_, i) => ({ s: i * 97.3, c: ['#6fbf4a', '#9bd25f', '#f0bf4a', '#e8a04a'][i % 4] }));
  function drawLeaves() {
    const gust = 1 + 0.8 * Math.max(0, Math.sin(t / 4200)) ** 4, W = CW + 40, H = VH + 40;
    LEAVES.forEach((l, i) => {
      const k = t / 1000 * (8 + i % 3 * 3) * gust;
      const x = camX - 20 + (((l.s * 7 + k * 2.2) % W) + W) % W, y = camY - 20 + (((l.s * 3 + k * 0.9 + Math.sin(k / 3 + i) * 6) % H) + H) % H;
      const flip = Math.floor(t / 260 + i) % 2;
      ctx.globalAlpha = 0.85; R(x, y, flip ? 2 : 1, flip ? 1 : 2, l.c); ctx.globalAlpha = 1;
    });
  }
  // 얼굴 그림(초상화): 말하는 사람의 머리와 어깨를 크게 (4배). 대화창·결과·말풍선·사상가 설명에 쓴다
  // 사상가 얼굴: 가장 잘 알려진 초상화의 특징을 36×28 도트로 옮긴 것 (O 테두리, H/h/G 머리, S/s/d 피부, R 볼, E 눈, B 눈썹, M 수염, L 입, C/c 옷, W/w 깃)
  const THINKER_FACES = {
    // 존 마이클 라이트의 초상(1669년경): 넓은 이마, 어깨까지 오는 흰 머리, 가는 콧수염과 아랫입술 밑 작은 수염, 검은 옷에 넓은 흰 깃
    '홉스': { pal: {"H": "#e9e4da", "h": "#bdb4a8", "G": "#8f877c", "S": "#e4b28e", "s": "#c68c69", "d": "#9c6649", "R": "#d99478", "E": "#231c2b", "B": "#cfc8bc", "M": "#f6f2ea", "L": "#a65a48", "C": "#1e1b23", "c": "#38343f", "W": "#f8f9fa", "w": "#c4cad3"},
      rows: ['..............OOOOOOOO..............',
        '............OOSSSSSSSSOO............',
        '...........OSSSSSSSSSSSSO...........',
        '..........OhSSSSSSSSSSSShO..........',
        '.........OHhSSSSSSSSSSSShHO.........',
        '........OHHhSSSSSSSSSSSShHHO........',
        '........OHHhsSSSSSSSSSSshHHO........',
        '.......OHHHhSBBBSSSSBBBShHHHO.......',
        '.......OHHHhSsEESSSSEEsShHHHO.......',
        '.......OHHHhSSSSSssSSSSShHHHO.......',
        '.......OHHHhsSRSSssSSRSshHHHO.......',
        '......OHHHHhsSSSSssSSSSshHHHHO......',
        '......OHHHHhsSSSddddSSSshHHHHO......',
        '......OHHHHhHsSSMMMMSSsHhHHHHO......',
        '......OHHHHhHsSMSLLSMSsHhHHHHO......',
        '......OHHHHhHHsSSSSSSsHHhHHHHO......',
        '......OHHHhhHHsSSMMSSsHHhhHHHO......',
        '.....OHHHHhhHHOsSMMSsOHHhhHHHHO.....',
        '.....OHHHHhhHHHOsSSsOHHHhhHHHHO.....',
        '.....OHHHhhGHHHOssssOHHHGhhHHHO.....',
        '....OCHHHhhGHHOWWssWWOHHGhhHHHCO....',
        '...OCCCHHhhGHOWWWWWWWWOHGhhHHCCCO...',
        '..OCCCCCHhGHOWWWWWWWWWWOHGhHCCCCCO..',
        '.OCCcCCCCHGOwWWWWWWWWWWwOGHCCCCcCCO.',
        '.OCCcCCCCCOwWWWWWWWWWWWWwOCCCCCcCCO.',
        'OCCCcCCCCCOOwWWWWWWWWWWwOOCCCCCcCCCO',
        'OCCCcCCCCCCCOwwWWWWWWwwOCCCCCCCcCCCO',
        'OCCCcCCCCCCCCOOOOOOOOOOCCCCCCCCcCCCO'] },
    // 고드프리 넬러의 초상(1697): 길고 마른 얼굴, 긴 코, 무거운 눈꺼풀, 가운데 가르마의 긴 회갈색 머리, 수염 없음
    '로크': { pal: {"H": "#9a8a76", "h": "#776858", "G": "#564a3e", "S": "#e3ad89", "s": "#c28462", "d": "#9a6247", "R": "#cf8c72", "E": "#231c2b", "B": "#5e4c3c", "L": "#a35d4b", "C": "#2b2522", "c": "#463e39", "W": "#f4f2ee", "w": "#c4c6c9"},
      rows: ['..............OOOOOOOO..............',
        '............OOHHHHHHHHOO............',
        '...........OHHHHHhhHHHHHO...........',
        '..........OHHHHHhSShHHHHHO..........',
        '.........OHHHHHhSSSShHHHHHO.........',
        '.........OHHHHhSSSSSShHHHHO.........',
        '........OHHHHhSSSSSSSShHHHHO........',
        '........OHHHhSSSSSSSSSShHHHO........',
        '........OHHHhSBBBSSBBBShHHHO........',
        '........OHHHhSdEESSEEdShHHHO........',
        '........OHHHhSSSSssSSSShHHHO........',
        '........OHHHhsSSSssSSSshHHHO........',
        '........OHHHhdSSSssSSSdhHHHO........',
        '........OHHHhdsSSsssSsdhHHHO........',
        '........OHHHhHdSddddSdHhHHHO........',
        '........OHHHhHsSSSSSSsHhHHHO........',
        '........OHHHhHsSLLLLSsHhHHHO........',
        '........OHHHhHHsSSSSsHHhHHHO........',
        '........OHHHhGHOsSSsOHGhHHHO........',
        '.......OHHHHhGHHOssOHHGhHHHHO.......',
        '......OCHHHhGHHHOWWOHHHGhHHHCO......',
        '.....OCCHHHhGHHOWWWWOHHGhHHHCCO.....',
        '....OCCCCHHhGHOWWWWWWOHGhHHCCCCO....',
        '...OCCCCCCHhGOwWWWWWWwOGhHCCCCCCO...',
        '..OCCcCCCCCHhOwWWWWWWwOhHCCCCCcCCO..',
        '.OCCCcCCCCCCOOwWWWWWWwOOCCCCCCcCCCO.',
        'OCCCCcCCCCCCCCOwWWWWwOCCCCCCCCcCCCCO',
        'OCCCCcCCCCCCCCCOOOOOOCCCCCCCCCcCCCCO'] },
    // 모리스 캉탱 드 라 투르의 초상(1753): 분 바른 회색 가발과 옆머리 말이, 엷은 미소, 갈색 웃옷과 흰 주름 장식 목깃
    '루소': { pal: {"H": "#dcd8d2", "h": "#ada79e", "G": "#857f77", "S": "#f0c6a2", "s": "#d09774", "d": "#ad7357", "R": "#e59a84", "E": "#2a1d24", "B": "#6c5444", "L": "#b8504a", "C": "#7a4a2c", "c": "#5c3620", "W": "#fafafa", "w": "#cfd3d8"},
      rows: ['..............OOOOOOOO..............',
        '............OOHHHHHHHHOO............',
        '...........OHHhHHHHHHhHHO...........',
        '..........OHHhHHHHHHHHhHHO..........',
        '..........OHHSSSSSSSSSSHHO..........',
        '.........OHHSSSSSSSSSSSSHHO.........',
        '.........OHSSSSSSSSSSSSSSHO.........',
        '........OHHSSBBBSSSSBBBSSHHO........',
        '.......OHHHSsEESSSSSSEEsSHHHO.......',
        '......OhhhhSSSSSSSSSSSSSShhhhO......',
        '......OHHHHSSSSSSssSSSSSSHHHHO......',
        '......OhhhhSRSSSSssSSSSRShhhhO......',
        '......OHHHHSRSSSsddsSSSRSHHHHO......',
        '.......OhhhSSSSSSSSSSSSSShhhO.......',
        '.......OHHHSSSLSSSSSSLSSSHHHO.......',
        '........OGOsSSSLLLLLLSSSsOGO........',
        '........OGGOsSSSSSSSSSSsOGGO........',
        '.........OGGOsSSSSSSSSsOGGO.........',
        '.........OGOOOssSSSSssOOOGO.........',
        '..........OOWWOOssssOOWWOO..........',
        '........OOCOwWWWWWWWWWWwOCOO........',
        '.....OOCCCCOwWWwWWWWwWWwOCCCCOO.....',
        '...OOCCcCCCOWWWWWwwWWWWWOCCCcCCOO...',
        '..OCCCcCCCCCOwWWWWWWWWwOCCCCCcCCCO..',
        '.OCCCCcCCCCCOWWwWWWWwWWOCCCCCcCCCCO.',
        '.OCCCCcCCCCCOwWWWWWWWWwOCCCCCcCCCCO.',
        'OCCCCCcCCCCCCOWWWWWWWWOCCCCCCcCCCCCO',
        'OCCCCCcCCCCCCOWWWWWWWWOCCCCCCcCCCCCO'] }
  };
  // 이름 → 모습. 없는 이름도 이름에 따라 정해진 마을 사람 얼굴이 나온다 (모든 말에 얼굴이 있게)
  const FACES = {
    '나': ME, '상황': ME, '낯선 사람': STR, '이웃': NB, '친구': VILL[1], '마을 사람들': VILL[0], '주권자의 관리': TAX, '주권자의 병사': SOL, '병사': SOL,
    '광장의 선동가': AGI, '낮에 왔던 낯선 사람': STR,
    '재판관': look('#d8d4cc', '#24212b', { beard: '#d8d4cc', collar: '#f8f9fa' }),
    '국민의 대표': look('#3a2a1a', '#2f3e66', { belt: '#d4a017', collar: '#e8f3ff' }),
    '울타리 친 사람': look('#6b3e22', '#8a5a2a', { hat: '#5a3a20' })
  };
  function faceLook(name) {
    name = (name || '나').replace(/^[^\w가-힣]+\s*/, '');   // 앞의 💡·❗ 같은 표시는 빼고
    if (name.startsWith('왜 그럴까')) name = (window.CARDS && window.CARDS[scene.island] || {}).thinker || '나';
    if (THINKER_FACES[name]) return { thinker: THINKER_FACES[name] };
    if (/^(조심|내 오두막|누군가의 습격|오두막 도둑|오두막을 노리는|어둠 속의 누군가|습격자)/.test(name)) return lastFoe;   // 지금 온 그 사람 얼굴
    if (FACES[name]) return FACES[name];
    const f = folk().find(v => talkOf(v).name === name);
    if (f) return f.look;
    if (name === '멧돼지') return 'boar';
    let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return VILL[h % VILL.length];
  }
  function portrait(name, cvs) {
    const lk = faceLook(name), g = cvs.getContext('2d'), Z = 4;
    cvs.width = 18 * Z; cvs.height = 14 * Z;
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, cvs.width, cvs.height);
    if (lk.thinker) {   // 사상가: 전용 36×28 초상 (2배로 그려 72×56에 딱 맞음)
      const t = lk.thinker, Y = 2;
      t.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.') continue; g.fillStyle = ch === 'O' ? OUT : t.pal[ch]; g.fillRect(x * Y, y * Y, Y, Y); } });
      return true;
    }
    if (lk.me && heroImg(lk)) { g.drawImage(heroImg(lk), 14, 128 + 23, 36, 28, 0, 0, 72, 56); return true; }   // 주인공: 앞모습 머리·어깨
    const ni = !lk.me && npcImg(lk);   // 주민·이야기 인물: LPC 그림의 앞모습 머리·어깨 (아이는 키가 작아 조금 아래)
    if (ni) { g.drawImage(ni, 14, 128 + 23 + (lk.kid ? 6 : 0), 36, 28, 0, 0, 72, 56); return true; }
    if (lk === 'boar') { g.drawImage(sprite('boar', BOAR, { B: '#5a3a28', E: '#111', S: '#d9a088', W: '#f5f5f5', K: '#2a1a10' }), 0, 0, 18, 10, 0, 8, 18 * Z * 0.9, 10 * Z * 0.9); return true; }
    const hair = lk.helmet ? '#9aa5b1' : lk.hair;
    const pal = { H: hair, h: lk.helmet ? '#d0d8e0' : shade(hair, 1.35), S: '#f2c29b', s: '#d99c74', E: '#2b1f33', C: lk.shirt, c: shade(lk.shirt), K: lk.belt || shade(lk.shirt, 0.55), P: '#3b3f5c', B: '#4a3020' };
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect((x + 1) * Z, (y + 1) * Z, w * Z, h * Z); };
    if (lk.long) { px(2, 3, 2, 9, OUT); px(12, 3, 2, 9, OUT); px(2.5, 3, 1.5, 8, hair); px(12, 3, 1.5, 8, hair); }   // 어깨까지 오는 긴 머리
    g.drawImage(sprite('face', HEAD.down.concat(BODYS.down['0'].slice(0, 3)), pal), 0, 0, 18, 14, 0, 0, 18 * Z, 14 * Z);
    if (lk.long) { px(3, 4, 1, 5, hair); px(12, 4, 1, 5, hair); }
    if (lk.style) hairStyle(px, lk, 'down', hair);
    if (lk.collar) { px(5, 9, 6, 1, lk.collar); px(6, 10, 4, 1, lk.collar); }
    if (lk.beard) { px(4, 8, 8, 1, lk.beard); px(5, 9, 6, 1, lk.beard); px(6, 10, 4, 1, lk.beard); px(5, 7, 1, 1, lk.beard); px(10, 7, 1, 1, lk.beard); }
    if (lk.hat) { px(2, 2, 12, 2, lk.hat); px(4, -1, 8, 3, lk.hat); px(4, 1, 8, 1, '#c9a227'); }
    if (lk.band) px(3, 3, 10, 1, lk.band);
    if (lk.bun) { px(6, -1, 4, 2, hair); }
    if (lk.helmet) { px(4, 4, 8, 1, '#6c7682'); px(7, 0, 2, 1, '#e03131'); }
    if (lk.crown) { px(4, 0, 8, 2, '#f5c518'); }
    return true;
  }
  const faceURL = name => { const c = document.createElement('canvas'); portrait(name, c); return c.toDataURL(); };
  function draw() {
    layer = []; lights = []; emotes = []; marks = []; glows = []; curA = 1;
    ctx.setTransform(SS, 0, 0, SS, 0, 0);
    const map = MAPS[scene.island] || MAPS.hobbes;
    const sh = fx.shake && performance.now() - fx.shake < 180 ? (tick(40) % 2 ? 2 : -2) : 0;   // 맞으면 화면이 흔들림
    const ox = -Math.round(camX) + sh, oy = -Math.round(camY);
    ctx.fillStyle = '#3d7fd6'; ctx.fillRect(0, 0, CW, VH);
    ctx.save(); ctx.translate(ox, oy);
    drawGround(map);
    drawTrees(map);
    buildHobbes();
    drawFolk();
    drawMe();
    drawFight();
    drawTask();
    let k = 0;
    if (act) {
      k = actK();
      const M = at(k, act.def.me), n0 = emotes.length;
      skipMe = !!act.done; act.def.draw(k, M); skipMe = false;
      if (act.done) emotes = emotes.filter((e, i) => i < n0 || Math.abs(e.x - M.x) > 1 || Math.abs(e.y - M.y) > 4);
    }
    layer.sort((a, b) => a.y - b.y).forEach(it => { ctx.globalAlpha = it.a; it.draw(); });
    ctx.globalAlpha = 1;
    drawLeaves();
    drawNight();
    lights.forEach(l => { ctx.globalAlpha = l.a; l.draw(); });
    ctx.globalAlpha = 1;
    // 찾아갈 사람 ❗, 대화 중인 사람 …
    if (target && !act) {
      const [nx, ny] = npcAt();
      if (mode === 'explore' && targetAsleep()) emo(nx * T, ny * T, 'z');
      else if (mode === 'explore' || mode === 'approach') emo(nx * T, ny * T - (tick(250) % 2), '!');
      else if (mode === 'talk') emo(nx * T, ny * T, '...');
      // ❗ 인물이 화면 밖에 있으면 화면 가장자리에 그쪽을 가리키는 노란 화살표
      if (mode === 'explore' && !targetAsleep()) edgeArrow((nx + 0.5) * T, (ny + 0.5) * T, '#ffd43b');
    }
    // 오두막 도둑이 화면 밖에 있으면 빨간 화살표
    if (fx.homeThief && mode === 'explore' && fx.homeThief.phase !== 'flee') edgeArrow(fx.homeThief.x + 8, fx.homeThief.y + 8, '#ff4d4d');
    emotes.forEach(drawEmote);
    drawPop();
    marks.forEach(m => { if (!emotes.some(e => Math.abs(e.x - m.x) < 6 && Math.abs(e.y - m.y) < 8)) drawMark(m); });
    ctx.restore();
    if (has('leviathan')) drawGiant();
    if (!act && (mode === 'free' || mode === 'explore') || mode === 'approach') drawMinimap(map);   // 대화창으로 멈춘 동안에도 미니맵·배고픔·목마름 막대는 보이게
    drawSleep();
    if (scene.gauge >= 60) { ctx.fillStyle = `rgba(170,20,30,${Math.min(0.26, (scene.gauge - 60) / 40 * 0.26)})`; ctx.fillRect(0, 0, CW, VH); }
    if (act && k >= 1 && act.cb) {
      const cb = act.cb; act.cb = null;
      const e = act.def.end || act.def.me[act.def.me.length - 1].slice(1, 3);
      me.x = e[0] * T; me.y = e[1] * T; me.dir = at(1, act.def.me).dir;
      act.done = true; mode = 'free';   // 동작이 끝나면 다시 자유롭게 걸을 수 있다 (동작의 마지막 장면은 그대로 두고 나만 움직임)
      setTimeout(cb, 250);
    }
  }
  // 🌗 낮·노을·밤: 낮에는 맑게, 해 질 녘엔 주황빛, 밤에는 어둡게 (나·불·횃불 둘레만 밝다)
  // 섬에 낮·밤이 없으면(FIGHT.day 없음) 예전처럼 늘 저녁 빛
  let nightCv = null;
  function drawNight() {
    const lev = has('leviathan');
    if (!dayData()) {
      ctx.fillStyle = lev ? 'rgba(255,150,90,0.10)' : 'rgba(18,24,78,0.32)';
      ctx.fillRect(camX - 1, camY - 1, CW + 2, VH + 2);
      return;
    }
    const ph = dayPhase(), D = dayData(), walking = canMove() || mode === 'approach' || !!fx.sleep;
    // 대화·선택 장면에서는 덜 어둡게 (장면이 보이도록). 계약 뒤 밤은 횃불이 있어 덜 어둡다
    const dark = ph.dark * (walking ? 1 : 0.55) * (lev ? 0.6 : 1) * (D.dark || 0.8);
    ctx.fillStyle = `rgba(255,236,200,${0.06 * (1 - ph.dark)})`; ctx.fillRect(camX - 1, camY - 1, CW + 2, VH + 2);   // 한낮의 따뜻한 햇빛
    if (ph.dusk) { ctx.fillStyle = `rgba(255,110,40,${0.2 * ph.dusk})`; ctx.fillRect(camX - 1, camY - 1, CW + 2, VH + 2); }
    if (dark < 0.01) return;
    if (!nightCv) nightCv = document.createElement('canvas');
    if (nightCv.width !== CW || nightCv.height !== VH) { nightCv.width = CW; nightCv.height = VH; }
    const g = nightCv.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, CW, VH);
    g.fillStyle = `rgba(6,8,32,${dark})`; g.fillRect(0, 0, CW, VH);
    g.globalCompositeOperation = 'destination-out';
    const holes = glows.slice();
    if (!hidden('me')) holes.push([me.x + 8, me.y + 8, 34 + Math.sin(t / 180) * 1.5]);   // 내 둘레는 늘 조금 보인다
    if (target && mode === 'explore') { const [nx, ny] = npcAt(); holes.push([nx * T + 8, ny * T + 8, 22]); }
    if (scene.island === 'hobbes') { holes.push([2 * T + 8, 2 * T + 10, 14]); (HOUSES[scene.island] || []).forEach(h => holes.push([h.x * T + 24, h.y * T + 36, 12])); }   // 오두막 창 불빛
    holes.forEach(([x, y, r]) => {
      const cx = x - camX, cy = y - camY;
      if (cx < -r || cy < -r || cx > CW + r || cy > VH + r) return;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    });
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(nightCv, camX, camY);
    ctx.imageSmoothingEnabled = false;
    // 밤하늘 반딧불이 (계약 전에는 드물게)
    if (ph.dark > 0.5) for (let i = 0; i < 6; i++) {
      const k = t / 1000 + i * 3.1, x = camX + ((i * 97 + k * 9) % CW + CW) % CW, y = camY + VH * (0.2 + 0.6 * ((Math.sin(k * 0.7 + i) + 1) / 2));
      if (Math.sin(k * 2 + i) > 0.3) { ctx.globalAlpha = 0.8 * ph.dark; R(x, y, 1, 1, '#e9f99d'); ctx.globalAlpha = 1; }
    }
  }
  // 잠: 밤에 문으로 들어감 → 어두운 방(달빛·화덕 불빛)에서 잠 → 해가 떠 방이 차츰 밝아짐 → 환한 방에서 일어나 앉음 → 밝은 빛과 함께 문 앞 아침으로 나옴
  function drawSleep() {
    if (!fx.sleep) return;
    const now = performance.now(), k = (now - fx.sleep.t) / SLEEP_LEN, up = (a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
    if (k >= 0.1 && k < 0.86) {
      drawRoom(up(0.46, 0.62), now);
      const dark = 1 - up(0.13, 0.2);   // 들어갈 때는 까만 밤에서
      if (dark > 0) { ctx.fillStyle = `rgba(6,8,24,${dark})`; ctx.fillRect(0, 0, CW, VH); }
    } else if (k < 0.1) { ctx.fillStyle = `rgba(6,8,24,${up(0.05, 0.1)})`; ctx.fillRect(0, 0, CW, VH); }
    const light = k < 0.86 ? up(0.8, 0.86) : 1 - up(0.88, 1);   // 나올 때는 환한 아침 빛으로
    if (light > 0) { ctx.fillStyle = `rgba(255,246,214,${light})`; ctx.fillRect(0, 0, CW, VH); }
  }
  // 오두막 안 (화면 가운데, 게임 칸 기준 96×64, 1.5배로 크게): 나무 벽·바닥, 창, 화덕, 침대. day: 0 = 한밤, 1 = 환한 아침
  function drawRoom(day, now) {
    const morning = day > 0.5, mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * day)).join(',');
    ctx.fillStyle = `rgb(${mix([8, 10, 30], [255, 226, 160])})`; ctx.fillRect(0, 0, CW, VH);   // 방 둘레: 밤은 남색, 아침은 햇살 색
    const w = 96, h = 64, Z = 1.5, x = 0, y = 0;
    ctx.save(); ctx.translate(Math.round(CW / 2 - w * Z / 2), Math.round(VH / 2 - h * Z / 2) + 6); ctx.scale(Z, Z);
    R(x - 3, y - 3, w + 6, h + 6, OUT);
    for (let j = 0; j < 30; j += 6) R(x, y + j, w, 6, j % 12 ? '#7a5236' : '#6b4a2b');            // 통나무 벽
    for (let i = 0; i < w; i += 12) R(x + i, y + 30, 12, h - 30, (i / 12) % 2 ? '#9a6b42' : '#8b5f3a'); // 마루
    R(x, y + 30, w, 1, '#4a3020');
    // 창: 밤엔 별과 달, 아침엔 하늘과 햇빛
    const wx = x + 12, wy = y + 6;
    R(wx - 2, wy - 2, 24, 18, '#4a3020'); R(wx, wy, 20, 14, `rgb(${mix([20, 27, 66], [159, 211, 255])})`);
    if (morning) R(wx + 13, wy + 8 - Math.round(6 * day), 5, 5, '#ffe066');   // 해가 떠오른다
    else { R(wx + 13, wy + 2, 4, 4, '#ffe8a3'); [[3, 3], [7, 8], [10, 2]].forEach(([a, b2]) => P(wx + a, wy + b2, '#ffffff')); }
    R(wx + 9, wy, 2, 14, '#4a3020'); R(wx, wy + 6, 20, 2, '#4a3020');
    // 화덕: 밤엔 불씨가 깜빡
    const fx0 = x + w - 22, fy0 = y + 14;
    R(fx0, fy0, 16, 16, '#6c6f7a'); R(fx0 + 3, fy0 + 6, 10, 10, '#2b2b33');
    if (!morning) { const f = tick(160) % 2; R(fx0 + 5, fy0 + 11 - f, 6, 4 + f, '#f08c00'); R(fx0 + 6, fy0 + 12, 4, 3, '#ffd43b'); }
    // 침대 (왼쪽 아래): 나무틀·베개·이불
    const bx = x + 34, by = y + 38;
    R(bx - 1, by - 1, 38, 18, OUT); R(bx, by, 36, 16, '#5a3a20'); R(bx + 2, by + 2, 9, 7, '#f1efea');
    // 나: 밤엔 누워 자고(쓰러진 마지막 칸 = 누운 모습), 아침엔 일어나 앉음
    if (!morning) {
      drawChara(bx + 4, by - 9, { look: ME, dir: 'down', faint: 1 });
      R(bx + 12, by + 4, 23, 11, '#3f7cac'); R(bx + 12, by + 4, 23, 2, '#5c95c4');   // 이불 덮음
      const zz = [[bx + 6, by - 8], [bx + 12, by - 16], [bx + 18, by - 24]];
      zz.forEach(([zx, zy], i) => { if (tick(380) % 4 > i) GLYPH.z.forEach((row, j) => [...row].forEach((c, q) => { if (c === '#') P(zx + q, zy + j, '#bac8ff'); })); });
    } else {
      R(bx + 12, by + 8, 23, 7, '#3f7cac');
      drawChara(bx + 10, by - 6, { look: ME, dir: 'down', sit: true });
    }
    // 빛: 밤에는 방 전체가 어둡고 화덕 둘레와 창 아래만 희미하게 보인다. 아침에는 창에서 햇살이 비스듬히 들어온다
    if (day < 1) {
      ctx.fillStyle = `rgba(8,12,44,${0.68 * (1 - day)})`; ctx.fillRect(x, y, w, h);
      const glow2 = (cx, cy, r, c, a) => { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${c},${a * (1 - day)})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
      glow2(fx0 + 8, fy0 + 12, 30 + Math.sin(now / 160) * 1.5, '255,150,50', 0.55);
      glow2(wx + 10, wy + 7, 22, '150,180,255', 0.3);
    }
    if (day > 0) {
      ctx.fillStyle = `rgba(255,244,190,${0.42 * day})`;
      ctx.beginPath(); ctx.moveTo(wx, wy + 14); ctx.lineTo(wx + 20, wy + 14); ctx.lineTo(wx + 52, y + h); ctx.lineTo(wx + 14, y + h); ctx.fill();
      ctx.fillStyle = `rgba(255,236,170,${0.16 * day})`; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }
  let sceneEl = null;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, ((now || 0) - lastT) / 1000);
    lastT = now || 0; t = now || 0;
    if (ctx) { if (!frozen) update(dt); draw(); }
    sceneEl = sceneEl || document.getElementById('screen-card');
    if (sceneEl) sceneEl.classList.toggle('sleeping', !!fx.sleep);   // 자는 장면 위에 조이스틱·행동 버튼을 숨김 (css)
    requestAnimationFrame(loop);
  }

  return {
    // 이 방식으로 그린 섬인지
    has(island) { return !!MAPS[island]; },
    mount(canvas) {
      canvas.width = W * SS; canvas.height = VH * SS;
      ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      // 화면에 보이는 모양이 그림보다 옆으로 넓으면 그림판을 늘린다 (가로 화면 전체 화면 게임)
      const fit = () => {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const want = Math.max(W, Math.min(W * 4, Math.round(VH * r.width / r.height)));
        if (want * SS === canvas.width) return;
        CW = want; canvas.width = want * SS; camSnap = true;
        ctx.imageSmoothingEnabled = false;
      };
      if (window.ResizeObserver) new ResizeObserver(fit).observe(canvas);
      // 지도를 누르면 그곳으로 걸어감. 사람을 누르면 그 앞까지 가서 말을 건다
      canvas.addEventListener('pointerdown', e => {
        if (!canMove()) return;
        const r = canvas.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width * CW + camX, py = (e.clientY - r.top) / r.height * VH + camY;
        me.hold = null; me.autoTalk = null;
        if (fx.task) {   // 직접 하는 일: 할 곳을 누르면 그 앞까지 가고, 이미 가까우면 바로 한다
          const s = taskNow(); if (s && Math.hypot(px - (s.at[0] + 0.5) * T, py - (s.at[1] + 0.5) * T) < 1.3 * T && taskNear()) { taskStep(); return; }
          me.path = findPath(Math.floor(px / T), Math.floor(py / T)); return;
        }
        const v = folk().find(f => Math.hypot(px - (f.x + 0.5) * T, py - (f.y + 0.5) * T) < T);
        if (mode === 'explore' && target && Math.hypot(px - (npcAt()[0] + 0.5) * T, py - (npcAt()[1] + 0.5) * T) < 1.6 * T) {
          me.path = findPath(Math.round(target.stand[0]), Math.round(target.stand[1])); me.autoTalk = 'target';
        } else if (v) {   // 주민 옆 칸 중 나와 가까운 곳으로
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [Math.round(v.x) + dx, Math.round(v.y) + dy]).filter(([x, y]) => !blocked(x, y));
          opts.sort((a, b) => Math.hypot(a[0] * T - me.x, a[1] * T - me.y) - Math.hypot(b[0] * T - me.x, b[1] * T - me.y));
          if (opts.length) { me.path = findPath(opts[0][0], opts[0][1]); me.autoTalk = v; }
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
        scene = Object.assign({}, scene, { island: next.island }); resetFight();
        const s = SPAWN[next.island] || [5, 5];
        me.x = s[0] * T; me.y = s[1] * T; me.dir = 'up'; me.path = []; camSnap = true;
      } else {
        keys.forEach(k => { if (!scene.flags.includes(k) && !scene.show.includes(k) && !born[k]) born[k] = now; });
        if (mode === 'act' && next.gauge !== undefined && next.gauge !== scene.gauge) pop = { t: now, d: next.gauge - scene.gauge };
      }
      Object.keys(born).forEach(k => { if (!keys.includes(k)) delete born[k]; });
      scene = Object.assign({}, scene, next);
    },
    // 카드의 인물을 찾아가게 한다. 도착하면 cb
    explore(cardId, cb) {
      fx.faint = 0;
      const s = SPOTS[cardId];
      if (!s) { mode = 'talk'; target = null; cb(); return; }
      target = Object.assign({ cb }, s);
      me.path = []; me.hold = null; me.autoTalk = null;
      knockOff = 0;
      mode = 'explore';
    },
    // 오늘 만날 ❗ 인물이 없을 때: 자유롭게 걸어 다니고 시간도 흐른다 (다음 날 아침에 앱이 다시 explore 를 부름)
    wait() { fx.faint = 0; target = null; me.path = []; me.hold = null; me.autoTalk = null; knockOff = 0; mode = 'explore'; },
    waiting() { return mode === 'explore' && !target && !fx.task; },
    // ✋ 직접 하는 일을 시작한다. o: { id, steps, on(i, step), hint(), cb() }
    task(o) { fx.faint = 0; fx.raider = null; fx.homeThief = null; target = null; me.path = []; me.hold = null; me.autoTalk = null; act = null; fx.task = Object.assign({ i: 0, t: performance.now() }, o); mode = 'explore'; },
    exploring() { return canMove(); },
    // 💬 말 걸기 (가까이 있는 사람에게). 말을 걸었으면 true
    talk() { return talk(); },
    // ❗ 이야기 인물 바로 옆인지 (X 키로 말 걸기)
    nearTarget() { return near === 'target'; },
    // ⚔️ 칼 휘두르기 (가까이 있는 동물·주민에게). 휘둘렀으면 true
    fight() { return fight(); },
    // 행동 버튼 하나: 상황에 맞게 말 걸기·잠자기·공격·따기·마시기·낚시 (했으면 true)
    action() { return action(); },
    // 지금 행동 버튼이 할 일이 바뀔 때: fn('talk'|'sleep'|'fight'|'pick'|'herb'|'drink'|'fish'|'wait'|null)
    onAct(fn) { onAct = fn; },
    // 낮·밤이 바뀔 때: fn({ kind: 'dusk'|'night'|'dawn', n: 며칠째, lawful, claim: 연못을 차지한 사람 이름 })
    onClock(fn) { onClock = fn; },
    // 선택 결과로 배고픔 막대를 채운다 (예: 먹을 것을 나눠 줌 → 내 몫이 줄어 배가 고파짐)
    addHunger(x) { if (!x || lawful()) return; fx.hunger = Math.min(0.95, (fx.hunger || 0) + x); if (fx.hunger > 0.7) fx.hungerWarned = false; },
    day() { return dayPhase().n; },
    // 며칠째 아침으로 맞춘다 (다시 들어오거나 '이 장면부터 다시 하기' 뒤 시계가 1일째로 돌아가지 않게, 미션 날짜에 맞춤)
    setDay(n) {
      const D = dayData();
      if (!D || dayPhase().n >= n) return;
      fx.clock = (n - 1) * (D.day + D.night) + (D.start || 0); fx.phaseKey = ''; fx.duskN = n - 1; fx.holdN = 0;
      startClaim(n);
    },
    // 해 질 녘에 멈출지 물어볼 함수: fn() → true 면 아직 해가 지지 않는다
    holdDusk(fn) { holdDusk = fn; },
    // 연못을 차지한 사람을 만났을 때 fn()
    onClaim(fn) { onClaim = fn; },
    claimOn() { return !!fx.claim; },
    // 낮이 sec 초보다 많이 남았으면 sec 초만 남긴다 (그날 할 일을 다 했을 때: 곧 노을 → 밤)
    toDusk(sec) { const D = dayData(), ph = dayPhase(); if (D && !ph.night && ph.left > sec) { fx.clock += ph.left - sec; fx.calmUntil = Math.max(fx.calmUntil || 0, performance.now() + sec * 1000); } },   // 그동안 새 싸움이 끼어들지 않는다
    // 시험용: 다음 날 아침으로 (멈춤도 건너뜀)
    nextDay() { const D = dayData(); if (D) fx.clock = dayPhase().n * (D.day + D.night) + 1; },
    // 시험용: 시계를 앞으로 돌림 (초)
    skipClock(sec) { fx.clock += sec; },
    // 그날 낮을 sec 초 줄인다 (해 질 녘 직전까지만). 실제로 줄인 초를 돌려준다
    spendDay(sec) { const p = dayPhase(); if (!dayData() || p.night) return 0; const s = Math.max(0, Math.min(sec, p.left - 14)); fx.clock += s; return s; },
    // 지금 밤인지 (❗ 인물이 잠들었는지)
    asleep() { return targetAsleep(); },
    // 목숨을 모두 잃었을 때: 지도 위에서 주인공이 쓰러진다 (움직임·시간이 멈춤. 다시 하면 explore 가 풀어 줌)
    faint() { fx.faint = performance.now(); mode = 'faint'; me.hold = null; me.path = []; fx.swing = 0; fx.busy = null; fx.sleep = null; fx.raider = null; fx.homeThief = null; if (fx.brawl) endBrawl(); setNear(null); if (window.Sound && window.Sound.heartbeat) window.Sound.heartbeat(false); },
    // 시험용: 내 캐릭터를 칸 (x, y) 로 옮김
    warp(x, y, dir) { me.x = x * T; me.y = y * T; me.path = []; if (dir) me.dir = dir; },
    // 이 섬에서 ⚔️를 쓸 수 있는지 (data/cards.js 의 FIGHT 가 있는 섬)
    canFight(island) { return !!(window.FIGHT && window.FIGHT[island] && MAPS[island]); },
    // 사냥·싸움 결과를 앱에 알림: fn({ kind: 'hunt'|'rob'|'empty'|'revenge'|'guarded', what, name }) → { ok, d(게이지 변화) }
    onFight(fn) { onFight = fn; },
    // 말 걸 수 있는 사람이 생기거나 없어질 때 알림: fn({ kind: 'target' | 'folk', name }) 또는 fn(null)
    onNear(fn) { onNear = fn; },
    // 주민이 한마디 할 때: fn(이름, 말)
    onSay(fn) { onSay = fn; },
    // 방향키 (누르고 있는 동안 이동)
    // 조이스틱·화살표: (x, y) 방향으로 움직임. 크기 1이 가장 빠름. (0, 0)이면 멈춤
    stick(x, y) {
      if (Math.hypot(x, y) < 0.2) { me.hold = null; return; }
      if (canMove()) { me.hold = [x, y]; me.path = []; me.autoTalk = null; }
    },
    // here: 내가 서 있는 자리에서 그대로 (직접 하는 일을 마친 뒤의 짧은 마무리 장면)
    play(name, cb, here) {
      let def = ACTS[here && ACTS[name + '-done'] ? name + '-done' : name];
      if (def && here) def = Object.assign({}, def, { me: [[0, me.x / T, me.y / T, me.dir]], end: null }, ACTS[name + '-done'] ? {} : { dur: def.dur * 0.72 });   // 직접 했으니 보는 장면은 짧게
      mode = 'act';
      if (!def || !ctx) { act = null; cb(); return; }
      act = { def, start: performance.now(), cb };
    },
    portrait, faceURL,
    // 대화창이 떠 있는 동안 세상 멈추기 (true/false). 멈춘 동안의 시간만큼 주민·습격자의 동작 시각을 뒤로 미뤄, 풀리자마자 한꺼번에 덤비지 않게
    freeze(on) {
      if (on === frozen) return;
      frozen = on; me.hold = null; me.path = [];
      if (on) { fx.frozeAt = performance.now(); return; }
      fx.unfrozeAt = performance.now();
      const d = performance.now() - (fx.frozeAt || performance.now());
      const push = o => { if (o && typeof o.t === 'number') o.t += d; };
      [fx.raider, fx.homeThief, fx.brawl, fx.claim].forEach(push);
      [...folk(), ...allAnimals()].forEach(v => { push(v.fight); if (v.fight && v.fight.guard) v.fight.guard += d; if (v.scare) v.scare += d; });
      ['raidAt', 'waryAt', 'homeAt', 'calmUntil', 'faint'].forEach(k => { if (fx[k]) fx[k] += d; });
    },
    frozen: () => frozen,
    // 내 캐릭터 모습 바꾸기: sex(m 남/f 여), style(short/long/bob/tail), shirt(옷 색)
    setMe(o) { if (o.sex) ME.sex = o.sex; if (o.style) ME.style = o.style; if (o.shirt) ME.shirt = o.shirt; ME.weapon = WEAPON_MOVES[o.weapon] ? o.weapon : 'sword'; weaponImg('spear'); if (ME.weapon !== 'sword') weaponImg(ME.weapon); },
    preloadHero, heroStyle,
    set onArt(f) { onArt = f; },   // 주인공 그림(LPC)이 새로 도착하면 부를 함수
    // 고르기 화면 미리보기: 서 있는 내 캐릭터를 cvs에 크게 그림
    preview(cvs, o = {}) {
      // 귀여운 2등신 주인공: 64점 칸에서 몸이 있는 36×40점만 (가로 36점 기준 배율). 그림이 아직 없으면 false (도착하면 onArt로 다시 그림)
      const im = heroImg({ me: 1, sex: o.sex || ME.sex, style: o.style || ME.style, shirt: o.shirt || ME.shirt });
      if (!im) return false;
      if (o.weapon) {   // 무기를 든 모습: 공격 첫 칸(무기를 쥐고 선 자세). 40×34 게임 칸을 캔버스 너비에 맞춘다
        // 긴 무기(창)는 화면 칸을 넓혀(VW) 창끝까지 다 보이게, 옆을 볼 때는 창끝 쪽에 자리를 더 둔다(sh)
        const VW = HOLD_VIEW[o.weapon] || 40, d = o.dir || 'down', sh = d === 'left' ? (VW - 40) / 2 : d === 'right' ? -(VW - 40) / 2 : 0;
        const g = cvs.getContext('2d'), Z = cvs.width / VW; cvs.height = Math.round(cvs.width / 40 * 34);
        g.imageSmoothingEnabled = false; g.clearRect(0, 0, cvs.width, cvs.height);
        g.setTransform(Z, 0, 0, Z, 0, 0);
        const [hm, hq] = holdPose(o.weapon, d);
        const ok = drawAttack(g, im, o.weapon, o.move ?? hm, o.q ?? hq, d, 12 + (VW - 40) / 2 + sh, 14 + (VW - 40) * 0.6);
        g.setTransform(1, 0, 0, 1, 0, 0); return ok;
      }
      const g = cvs.getContext('2d'), Z = cvs.width / 36; cvs.height = Math.round(Z * 40);
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, cvs.width, cvs.height);
      g.drawImage(im, 14, HERO_ROW[o.dir || 'down'] * 64 + 23, 36, 40, 0, 0, cvs.width, cvs.height);
      return true;
    },
    // 시험용: 지금 무기로 dir 쪽 맞는 거리(점) [그림에 맞춘 거리, data 의 reach]
    // 곧 오두막 도둑이 오게 한다 (sec 초 안에). 그날 남은 할 일이 '쫓아내기'뿐일 때 앱이 부른다 (선생님: "곧 도둑이 오게"). 아침 평화·사건 쉼(calm)은 tickHome 이 그대로 지킨다
    hurryHome(sec) { if (lawful() || fx.homeThief || !homeData()) return; const t = performance.now() + sec * 1000; fx.homeSoon = true; if (!fx.homeAt || fx.homeAt > t) fx.homeAt = t; },
    // 시험용: sec 초 동안 주민이 제자리에 선다 (싸움·밀려남은 그대로)
    debugStill(sec) { fx.stillUntil = performance.now() + sec * 1000; },
    // 시험용: 다음에 올 습격자 n명의 그림 이름
    debugFoes(n) { return [...Array(n)].map(() => (lastFoe = newFoe()).lpc); },
    debugReach(dir) { return [hitReach(dir || me.dir), weaponReach()[0] * T]; },
    debugMap() { const m = curMap(); return { x0: m.x0, y0: m.y0, rows: m.rows, houses: HOUSES[scene.island] || [], folk: folk().map(v => [v.id, v.at]), animals: allAnimals().map(a => [a.kind, a.at]) }; },
    debug() { return { task: fx.task && [fx.task.id, fx.task.i, taskNow() && taskNow().at], weapon: wpn(), x: me.x / T, y: me.y / T, mode, path: me.path.length, camX, camY, CW, near: near === 'target' ? 'target' : near && near.id, raid: fx.raider && fx.raider.phase, rabbits: animals().filter(a => a.kind === 'rabbit').map(a => [+a.x.toFixed(2), +a.y.toFixed(2)]), boars: animals().filter(a => a.kind === 'boar').map(a => [+a.x.toFixed(2), +a.y.toFixed(2), a.hp, a.fight && a.fight.phase, !!a.gone]), home: fx.homeThief && fx.homeThief.phase, hx: fx.homeThief && fx.homeThief.x / T, hy: fx.homeThief && fx.homeThief.y / T, fights: folk().filter(v => v.fight).map(v => v.id + ':' + v.hp + ':' + v.fight.phase), rx: fx.raider && fx.raider.x / T, ry: fx.raider && fx.raider.y / T, hunger: fx.hunger, thirst: fx.thirst, clock: fx.clock, day: dayPhase(), act: fx.actKind, brawl: fx.brawl && [fx.brawl.a.id, fx.brawl.v.id, fx.brawl.phase, fx.brawl.how, fx.brawl.h && fx.brawl.h.id], dead: (FOLK[scene.island] || []).filter(v => v.dead).map(v => v.id), claim: fx.claim && [fx.claim.v.id, fx.claim.post, Math.round(fx.claim.v.x), Math.round(fx.claim.v.y)], sleep: !!fx.sleep, stab: fx.stab, scarce: scarce(), deadly: fx.raider && fx.raider.deadly ? fx.raider.hp : null, foe: ((fx.raider || fx.homeThief || {}).look || {}).lpc, graves: fx.graves.length, dir: me.dir, tgt: target && !act ? npcAt() : null, folk: folk().map(v => [v.id, +v.x.toFixed(1), +v.y.toFixed(1)]) }; },
    stop() { mode = 'idle'; target = null; act = null; fx.task = null; me.hold = null; me.path = []; me.autoTalk = null; fx.raider = null; fx.homeThief = null; fx.swing = 0; fx.sleep = null; fx.busy = null; fx.phaseKey = ''; if (fx.brawl) endBrawl(); setNear(null); if (window.Sound && window.Sound.ambient) { window.Sound.ambient(null); window.Sound.heartbeat(false); } }
  };
})();
