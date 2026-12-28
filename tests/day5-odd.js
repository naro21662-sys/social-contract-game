// 5일째 직접 하는 일을 하다가 엉뚱한 짓을 하면: 새로 고침, 지도로 나갔다 오기, 가만히 있기, 멀리 가기, 할 곳이 단추에 가려지는지 (약 1분). DEV='iPhone 13'
const { open, startHobbes, checker, shot } = require('./lib');
const { jump, talk } = require('./free-lib');
(async () => {
  const dev = process.env.DEV || 'iPhone 13', { b, p, errs } = await open(dev); const c = checker('5일째 엉뚱한 짓 ' + dev), wait = ms => p.waitForTimeout(ms);
  const task = () => p.evaluate(() => RPG.debug().task), seek = async () => (await p.textContent('#seek').catch(() => '')).trim();
  const doStep = async () => { const t = await task(); await p.evaluate(([x, y]) => RPG.warp(x, y + 0.4, 'up'), t[2]); await wait(150); await p.keyboard.press('x'); await wait(700); };
  const again = async () => { await wait(600); if (await p.isVisible('#input-id')) { await p.fill('#input-id', '99999'); await p.fill('#input-name', '시험'); } if (await p.isVisible('#btn-start')) await p.click('#btn-start'); await wait(900); };
  await startHobbes(p); await jump(p, 5, 5, ['hope']); await talk(p, 'h6'); await p.click('#card .choices [data-side="right"]'); await wait(500);
  // 할 곳이 화면에서 무엇에 가려지는지: 앞 차례를 마치고 선 자리에서
  const hid = [];
  for (let i = 0; i < 4; i++) {
    await wait(1200);
    const h = await p.evaluate(() => { const d = RPG.debug(), t = d.task[2], r = document.getElementById('scene-rpg').getBoundingClientRect(), x = r.x + ((t[0] + .5) * 16 - d.camX) / d.CW * r.width, y = r.y + ((t[1] + .5) * 16 - d.camY) / 172 * r.height; if (x < r.left || x > r.right || y < r.top || y > r.bottom) return '화면 밖'; return document.elementFromPoint(x, y).id; });
    if (h !== 'scene-rpg') hid.push(`lay${i}:${h}`);
    if (i === 2) {
      await p.reload(); await again(); const t = await task(); c.ok(t && t[1] === 2, `새로 고침해도 하던 차례(3번째)부터 이어짐 (지금 ${t})`);
      while ((await task())[1] < 2) await doStep();
    }
    if (i === 3) {
      await p.evaluate(() => RPG.warp(-9, -5, 'up')); await wait(400); await p.keyboard.press('x'); await wait(300); c.ok((await task())[1] === 3, '멀리서 단추를 눌러도 끝나지 않음 · 띠: ' + (await seek()).slice(0, 60));
      const say0 = await p.evaluate(() => { window.__h = ''; const s = document.getElementById('say'); new MutationObserver(() => { if (!s.classList.contains('hidden')) window.__h = s.textContent; }).observe(s, { attributes: true, childList: true, subtree: true }); });
      await wait(21000); c.ok(/화살표/.test(await p.evaluate(() => window.__h)), '20초 넘게 안 하면 다시 알려 줌: ' + await p.evaluate(() => window.__h));
      const back = await p.locator('button:has-text("지도")').first(); await back.click(); await wait(900); await shot(p, 'odd-map');
      const isl = p.locator('.island[data-id=hobbes]'); if (await isl.isVisible()) await isl.click(); await wait(1200);
      const t = await task(); c.ok(!!t && t[0] === 'lay', `지도로 나갔다 와도 하던 일이 있음 (지금 ${t})`);
      while ((await task()) && (await task())[2]) await doStep();
    } else await doStep();
  }
  await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 15000 }).catch(() => {}); c.ok(await p.isVisible('#btn-next'), '끝까지 하면 결과가 나옴');
  c.ok(!hid.length, '할 곳이 단추·띠에 가려지지 않음 ' + hid.join(', '));
  c.end(errs, b);
})();
