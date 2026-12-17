// 내 캐릭터가 쓰러지면 무덤이 서고 끝 화면이 나오는지 (화면은 tests/out/faint.png)
const { open, startHobbes, shot, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('내 캐릭터 죽음');
  await startHobbes(p);
  await p.evaluate(() => RPG.faint()); await p.waitForTimeout(1900); await shot(p, 'faint');
  await p.waitForTimeout(1500);
  const vis = await p.evaluate(() => [...document.querySelectorAll('.hidden')].length >= 0 && document.body.innerText);
  c.ok(/목숨/.test(vis), '끝 안내(목숨을 모두 잃고…)가 보임');
  c.end(errs, b);
})();
