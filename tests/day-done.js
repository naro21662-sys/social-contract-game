// 🌇 그날 할 일(물·열매 3개·❗ 낯선 사람)을 모두 하면 남은 낮을 기다리지 않고 곧 해가 지는지 (약 1분)
const { open, startHobbes, shot, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open('iPad Pro 11'); const c = checker('할 일을 다 하면 곧 밤');
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 900));
  await startHobbes(p); await p.waitForSelector('#dpad:not(.hidden)'); await p.waitForTimeout(800);
  const quiet = () => p.waitForFunction(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') || s.classList.contains('toast'); }, null, { timeout: 10000 }).catch(() => {});
  // 연못에서 물 마시기
  const pond = await p.evaluate(() => { const d = RPG.debugMap(); for (let y = 0; y < d.rows.length; y++) for (let x = 0; x < d.rows[0].length; x++) if (d.rows[y][x] === 'w' && d.rows[y][x + 1] === 'g' && Math.abs(x + d.x0 + 5) < 6 && Math.abs(y + d.y0 + 4) < 5) return [x + d.x0 + 1, y + d.y0]; });
  await p.evaluate(([x, y]) => RPG.warp(x, y, 'left'), pond); await p.waitForTimeout(300);
  await p.keyboard.press('x'); await p.waitForTimeout(1500); await quiet();
  // 열매 덤불 3곳 (오른쪽에 덤불, 내가 설 칸은 풀밭)
  const bushes = await p.evaluate(() => { const d = RPG.debugMap(), out = []; for (let y = 0; y < d.rows.length; y++) for (let x = 1; x < d.rows[0].length; x++) if (d.rows[y][x] === 'b' && d.rows[y][x - 1] === 'g') out.push([x + d.x0 - 1, y + d.y0]); return out; });
  for (const [x, y] of bushes) {
    if (/열매 따기 3\/3|✅ 열매/.test(await p.evaluate(() => document.getElementById('gauge-mission').textContent + ' ' + document.getElementById('seek').textContent)   /* 오늘 할 일은 화면 위 '지금 할 일' 띠(#seek)에 */)) break;
    await quiet(); await p.evaluate(([x, y]) => RPG.warp(x, y, 'right'), [x, y]); await p.waitForTimeout(250);
    await p.keyboard.press('x'); await p.waitForTimeout(1200);
  }
  await quiet();
  let t = await p.evaluate(() => document.getElementById('gauge-mission').textContent + ' ' + document.getElementById('seek').textContent)   /* 오늘 할 일은 화면 위 '지금 할 일' 띠(#seek)에 */;
  c.ok(/✅ 연못 물/.test(t) && /✅ 열매/.test(t), '물 마시기·열매 3개 ✅');
  const left0 = (await p.evaluate(() => RPG.debug().day.left));
  // ❗ 낯선 사람 (오두막 문 앞)
  await p.waitForFunction(() => !RPG.waiting(), null, { timeout: 10000 }).catch(() => {});   // 할 일을 마치면 조금 뒤 ❗ 낯선 사람이 나타난다
  await p.evaluate(() => RPG.warp(2, 4.2, 'right')); await p.waitForTimeout(400);
  const box = await p.locator('#scene-rpg').boundingBox(), D = await p.evaluate(() => RPG.debug());
  await p.mouse.click(box.x + ((2.9) * 16 - D.camX) / D.CW * box.width, box.y + ((4.8) * 16 - D.camY) / 172 * box.height);
  await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 15000 }); await p.waitForTimeout(1200); await p.click('#card .choices [data-side="right"]');
  await p.waitForSelector('#btn-next:not(.hidden)'); while (!(await p.isHidden('#btn-next'))) { await p.click('#btn-next'); await p.waitForTimeout(250); }
  // 차례: 💭 오늘을 돌아보며(누르기) → 닫으면 남은 낮 5초 + 성공 알림 → 밤 (알림이 밤과 겹치지 않게)
  const log = await p.evaluate(() => new Promise(res => {
    const t0 = performance.now(), L = [];
    const iv = setInterval(() => {
      const s = document.getElementById('say'), d = RPG.debug().day;
      L.push({ t: (performance.now() - t0) / 1000, say: s.classList.contains('hidden') ? '' : s.textContent, left: d.left, night: d.night });
      if (d.night || performance.now() - t0 > 30000) { clearInterval(iv); res(L); }
    }, 100);
  }));
  const learn = log.filter(x => /오늘을 돌아보며/.test(x.say)), done = log.filter(x => /미션 성공/.test(x.say)), end = log[log.length - 1];
  t = await p.evaluate(() => document.getElementById('seek').textContent);
  c.ok(/🎉/.test(t), '1일째 미션 성공 🎉');
  c.ok(learn.length && learn.every(x => !x.night && x.left > 6), '오늘을 돌아보며는 해가 기울기 전에 읽음');
  c.ok(done.length && done[0].t > learn[learn.length - 1].t && done.every(x => !x.night), '성공 알림은 그 뒤에, 밤이 되기 전에 끝남');
  const wait = end.t - learn[learn.length - 1].t;
  c.ok(end.night && wait < 7.5, `남은 낮 ${left0.toFixed(0)}초를 기다리지 않고 ${wait.toFixed(1)}초 뒤 밤`);
  c.ok(!log.some(x => /해가 지고 있어요/.test(x.say)), '밤과 겹치는 해 질 녘 알림은 뜨지 않음');
  // 🌙 밤에는 폰에서도 '자면 바로 아침'이 보임 (작은 글씨 small 은 폰에서 숨겨지므로 큰 줄에)
  for (const [w, h] of [[390, 664], [834, 1194]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
    const see = await p.evaluate(() => document.querySelector('#seek .sk-main').innerText);
    c.ok(/자면 바로 아침/.test(see) && await p.isVisible('#seek .sk-main'), `밤 띠 (폭 ${w}): ${see.replace(/\n/g, ' / ')}`);
    await shot(p, 'night-' + w);
  }
  c.end(errs, b);
})();
