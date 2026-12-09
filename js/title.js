// 타이틀 화면 그림: 밤바다에 떠 있는 세 섬 (Kenney 그림 팩 + 코드 그림)
(function () {
  const cv = document.getElementById('title-scene');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, OUT = '#1d1b2c';
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const town = new Image(); town.src = 'assets/kenney/tiny-town.png';
  const tile = (i, x, y) => { if (town.complete && town.naturalWidth) ctx.drawImage(town, (i % 12) * 16, Math.floor(i / 12) * 16, 16, 16, Math.round(x), Math.round(y), 16, 16); };
  const STARS = Array.from({ length: 26 }, (_, i) => [(i * 37) % W, (i * 23) % 40, i]);
  const SEA = 62;

  // 섬 하나: 모래 테두리 + 풀밭 타원
  function island(cx, cy, rw, rh) {
    for (let dy = -rh - 2; dy <= rh + 2; dy++) {
      const ws = Math.round(Math.sqrt(Math.max(0, 1 - (dy / (rh + 2)) ** 2)) * (rw + 3));
      R(cx - ws, cy + dy, ws * 2, 1, dy > rh - 1 ? '#c9a46a' : '#f2dfa8');
    }
    for (let dy = -rh; dy <= rh - 2; dy++) {
      const wg = Math.round(Math.sqrt(Math.max(0, 1 - (dy / rh) ** 2)) * rw);
      R(cx - wg, cy + dy, wg * 2, 1, dy < -rh + 2 ? '#8fd16a' : '#6fbe4f');
    }
  }

  function draw(t) {
    // 밤하늘
    for (let y = 0; y < SEA; y++) {
      const k = y / SEA;
      ctx.fillStyle = `rgb(${Math.round(16 + 40 * k)},${Math.round(20 + 34 * k)},${Math.round(48 + 60 * k)})`;
      ctx.fillRect(0, y, W, 1);
    }
    STARS.forEach(([x, y, i]) => R(x, y, 1, 1, (Math.floor(t / 500) + i) % 5 ? '#e8ecff' : '#5a6494'));
    for (let dy = -6; dy <= 6; dy++) { const w = Math.round(Math.sqrt(36 - dy * dy)) * 2; R(132 - w / 2, 12 + dy, w, 1, '#f6efc9'); }
    R(130, 9, 2, 2, '#e0d6a8'); R(134, 14, 3, 2, '#e0d6a8');
    // 바다와 물결, 달빛
    R(0, SEA, W, H - SEA, '#25447a');
    for (let y = SEA + 2; y < H; y += 5) for (let x = ((y * 7) % 13) - 13; x < W; x += 26) {
      const o = Math.round(Math.sin(t / 700 + y + x) * 2);
      R(x + o, y, 6, 1, '#3d66a8');
    }
    for (let y = SEA + 1; y < H; y += 3) R(128 + Math.sin(t / 400 + y) * 2, y, 8 - (y - SEA) / 8, 1, '#9fb6e0');
    // 세 섬 (조금씩 출렁)
    const bob = i => Math.round(Math.sin(t / 900 + i * 2) * 1);
    // 작은 배 (섬 사이를 오감)
    const bx = -10 + ((t / 60) % 180), by = 60 + Math.sin(t / 300) * 1.5;
    R(bx - 6, by, 13, 1, OUT); R(bx - 5, by + 1, 11, 2, '#8b5a2b'); R(bx - 4, by + 3, 9, 1, OUT);
    R(bx, by - 8, 1, 8, '#5a3a22'); R(bx + 1, by - 7, 5, 5, '#f3efe2'); R(bx + 1, by - 2, 4, 1, '#f3efe2');
    // 홉스 섬: 숲 속 오두막과 모닥불
    const b0 = bob(0), b1 = bob(1), b2 = bob(2);
    island(28, 72 + b0, 22, 9);
    tile(16, 6, 50 + b0); tile(28, 40, 52 + b0);
    tile(67, 21, 46 + b0); tile(85, 21, 62 + b0);
    R(43, 72 + b0, 7, 2, '#5a361f'); R(44, 71 + b0, 5, 1, '#6b4226');
    const f = Math.floor(t / 120) % 3, fc = ['#ffd166', '#f77f00', '#e03131'];
    R(45, 68 + b0 - f % 2, 3, 3, fc[f]); R(46, 66 + b0 - f % 2, 1, 2, fc[(f + 1) % 3]);
    // 로크 섬: 집과 울타리
    island(80, 80 + b1, 24, 9);
    tile(64, 64, 54 + b1); tile(66, 80, 54 + b1);
    tile(84, 64, 70 + b1); tile(85, 80, 70 + b1);
    tile(17, 52, 68 + b1); tile(17, 92, 68 + b1);
    // 루소 섬: 나무 그늘과 들판
    island(132, 72 + b2, 21, 9);
    tile(15, 114, 50 + b2); tile(16, 130, 48 + b2); tile(27, 144, 54 + b2); tile(5, 124, 62 + b2);
    [[120, 76], [140, 74], [146, 78]].forEach(([x, y]) => { R(x, y + b2, 1, 1, '#ffffff'); R(x + 1, y + b2 + 1, 1, 1, '#ffd166'); });
  }

  function loop(t) {
    if (!document.body.classList.contains('on-title')) { requestAnimationFrame(loop); return; }
    draw(t); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
