// 🌇 그날 할 일(물·열매 3개·❗ 낯선 사람)을 모두 하면 남은 낮을 기다리지 않고 곧 해가 지는지 (약 1분)
const { open, startHobbes, checker } = require('./lib');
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
  await p.waitForTimeout(6000);
  t = await p.evaluate(() => document.getElementById('gauge-mission').textContent + ' ' + document.getElementById('seek').textContent)   /* 오늘 할 일은 화면 위 '지금 할 일' 띠(#seek)에 */;
  c.ok(/🎉/.test(t), '1일째 미션 성공 🎉');
  const left1 = await p.evaluate(() => RPG.debug().day.left);
  c.ok(left1 <= 13, `남은 낮이 ${left0.toFixed(0)}초 → ${left1.toFixed(0)}초로 줄어듦`);
  await p.waitForTimeout(20000);
  c.ok(await p.evaluate(() => RPG.debug().day.night), '20초 안에 밤이 됨');
  c.end(errs, b);
})();
