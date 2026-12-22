// 대화창이 떠 있으면 세상이 멈추고, X로 닫으면 다시 움직이는지
const { open, startHobbes, sayText, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('대화창 멈춤');
  await startHobbes(p);
  const pond = await p.evaluate(() => { const d = RPG.debugMap(); for (let y = 0; y < d.rows.length; y++) for (let x = 0; x < d.rows[0].length; x++) if (d.rows[y][x] === 'w' && d.rows[y][x + 1] === 'g' && Math.abs(x + d.x0 + 5) < 6 && Math.abs(y + d.y0 + 4) < 5) return [x + d.x0 + 1, y + d.y0]; });
  c.ok(!!pond, '연못 찾음');
  await p.evaluate(([x, y]) => RPG.warp(x, y, 'left'), pond); await p.waitForTimeout(300);
  await p.keyboard.press('x'); await p.waitForTimeout(1300);           // 물 마시기 → 대화창
  c.ok((await sayText(p)) !== '', '대화창 뜸');
  c.ok(await p.evaluate(() => RPG.frozen()), '세상 멈춤');
  const before = await p.evaluate(() => RPG.debug());
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(800); await p.keyboard.up('ArrowRight');
  const mid = await p.evaluate(() => RPG.debug());
  c.ok(Math.abs(mid.x - before.x) < 0.01 && mid.clock === before.clock, '멈춘 동안 안 움직이고 시계도 그대로');
  await p.keyboard.press('x'); await p.waitForTimeout(300);
  c.ok((await sayText(p)) === '' && !(await p.evaluate(() => RPG.frozen())), 'X로 닫힘');
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(500); await p.keyboard.up('ArrowRight');
  c.ok((await p.evaluate(() => RPG.debug())).x > mid.x + 0.2, '닫은 뒤 다시 움직임');
  c.end(errs, b);
})();
