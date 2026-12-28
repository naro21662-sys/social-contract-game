// 주민을 계속 치면 쓰러지고 무덤이 생기는지 (도공: 털린 뒤 또 맞음 / 농부: 맞서 싸우다 목숨 0)
const { open, startHobbes, shot, sayText, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('주민 죽음');
  await startHobbes(p);
  for (const id of ['potter', 'farmer']) {
    let dead = false;
    for (let i = 0; i < 12 && !dead; i++) {
      const f = (await p.evaluate(() => RPG.debug())).folk.find(v => v[0] === id); if (!f) break;
      await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [f[1], f[2]]); await p.waitForTimeout(150);
      await p.keyboard.press('x'); await p.waitForTimeout(700);
      if ((await sayText(p)) !== '') { await p.keyboard.press('x'); await p.waitForTimeout(600); }
      dead = (await p.evaluate(() => RPG.debug())).dead.includes(id);
    }
    if (dead) await shot(p, 'kill-' + id);
    c.ok(dead, id + ' 쓰러짐');
  }
  c.end(errs, b);
})();
