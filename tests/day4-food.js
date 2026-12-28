// 먹을 것이 줄어든 날(기본 4일째)의 '먹을 것' 할 일에 몇 초 걸리는지만 짧게 잰다 (모의 플레이 전체는 약 15분이라 따로 뗌)
// 쓰는 법: node tests/day4-food.js [see|blind] [며칠째] [최대 초]   see = 마른 덤불을 알아보는 학생, blind = 못 알아보고 다 가 보는 학생
// 여러 판을 동시에 돌려도 된다. 화면이 초당 20장 아래로 느려지면 게임 시계도 느려지므로 fps 를 함께 적는다
const { open, startHobbes } = require('./lib');
const MODE = process.argv[2] || 'see', DAY = +(process.argv[3] || 4), CAP = +(process.argv[4] || 90);
(async () => {
  const { b, p, errs } = await open();
  const wait = ms => p.waitForTimeout(ms), D = () => p.evaluate(() => RPG.debug());
  const say = () => p.evaluate(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') || s.classList.contains('toast') ? '' : s.textContent; });
  const close = async () => { const t = await say(); if (!t) return false; await wait(700 + t.replace(/\s/g, '').length / 8 * 1000); await p.keyboard.press('x'); await wait(250); return true; };
  await startHobbes(p);
  for (let k = 0; k < 8 && (await D()).day.n < DAY; k++) { await p.evaluate(() => RPG.nextDay()); await wait(1200); for (let i = 0; i < 3 && await say(); i++) { await wait(550); await p.keyboard.press('x'); await wait(200); } }
  for (let i = 0; i < 12; i++) { await wait(400); if (await say()) { await wait(300); await p.keyboard.press('x'); } }   // 아침 글이 지나가게
  const day = (await D()).day.n, left0 = await p.evaluate(() => AppDebug.survivalLeft());
  // 열매 덤불과 마름 여부 (js/rpg.js hash01·withered 와 같은 셈)
  const bushes = await p.evaluate(() => {
    const m = RPG.debugMap(), s = RPG.debug().scarce || {}, out = [];
    const hash = key => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
    for (let y = 1; y < m.rows.length - 1; y++) for (let x = 1; x < m.rows[0].length - 1; x++) if (m.rows[y][x] === 'b')
      for (const [dx, dy, dir] of [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']]) if (m.rows[y + dy][x + dx] === 'g') { out.push({ x: x + dx + m.x0, y: y + dy + m.y0, dir, dead: hash((x + m.x0) + ',' + (y + m.y0)) < (s.wither || 0) }); break; }
    return out;
  });
  await p.evaluate(() => { window.__f = 0; const f = () => { window.__f++; requestAnimationFrame(f); }; f(); RPG.warp(2, 5.5, 'down'); });
  const T0 = Date.now(), sec = () => (Date.now() - T0) / 1000, food = () => p.evaluate(() => AppDebug.survivalLeft().includes('food'));
  async function goTo(x, y) {
    for (let k = 0; k < 14 && sec() < CAP; k++) {
      if (await close()) continue;
      const d = await D(); if (Math.hypot(d.x - x, d.y - y) < 0.7) return true;
      const box = await p.locator('#scene-rpg').boundingBox(), cl = (v, a, z) => Math.min(z - 8, Math.max(a + 8, v));
      await p.mouse.click(cl(box.x + ((x + 0.5) * 16 - d.camX) / d.CW * box.width, box.x, box.x + box.width), cl(box.y + ((y + 0.5) * 16 - d.camY) / 172 * box.height, box.y, box.y + box.height));
      for (let t = 0; t < 25; t++) { await wait(150); if (!(await D()).path || await say()) break; }
    }
    return false;
  }
  let picks = 0, wasted = 0; const todo = bushes.filter(o => MODE === 'blind' || !o.dead);
  while (sec() < CAP && await food() && todo.length) {
    const d = await D(); todo.sort((a, c) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(c.x - d.x, c.y - d.y));
    const o = todo.shift(); if (!(await goTo(o.x, o.y))) { wasted++; continue; }
    await p.evaluate(dir => { const e = RPG.debug(); RPG.warp(e.x, e.y, dir); }, o.dir); await wait(250);
    if (/열매/.test(await p.textContent('#act-label'))) { await p.keyboard.press('x'); await wait(1000); picks++; } else wasted++;
  }
  const s = sec(), ok = !(await food());
  console.log(JSON.stringify({ mode: MODE, day, left0, 초: Math.round(s), 끝냄: ok, 딴열매: picks, 헛걸음: wasted, 덤불: bushes.length, 산덤불: bushes.filter(o => !o.dead).length, fps: Math.round(await p.evaluate(() => window.__f) / s), 오류: errs.length }));
  await b.close();
})();
