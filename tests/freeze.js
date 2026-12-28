// 대화창이 떠 있으면 세상이 멈추고, X로 닫으면 다시 움직이는지
const { open, startHobbes, sayText, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('대화창 멈춤');
  // 처음 보는 사건 안내(❗ 내 오두막이 위험해요)는 세상을 멈추는 대화창이다. 물 마시기 같은 일상 알림은 저절로 닫히는 말풍선(toast)
  await p.goto(require('./lib').URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  if (await p.isVisible('#input-id')) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await p.waitForTimeout(600);
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await p.waitForTimeout(300);
  await p.evaluate(() => { const H = FIGHT.hobbes; H.home.first = 2; H.wary.first = 999; H.brawl.first = 999; H.hunger.delay = 999; H.thirst.delay = 999; H.calm = 0; });
  await p.click('.island[data-id=hobbes]'); for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); /* 처음 안내는 여러 장 */ await p.waitForTimeout(800);
  for (let k = 0; k < 3 && /./.test(await sayText(p)) && !/오두막이 위험/.test(await p.textContent('#say')); k++) { await p.waitForTimeout(600); await p.keyboard.press('x'); await p.waitForTimeout(300); }
  let said = '';
  for (let i = 0; i < 40 && !/오두막/.test(said); i++) { await p.waitForTimeout(250); said = await p.evaluate(() => { const e = document.getElementById('say'); return e.classList.contains('hidden') ? '' : e.textContent; }); }
  c.ok(/오두막/.test(said), '처음 보는 사건 안내 대화창이 뜸');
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
