// 시작 화면: 학번·이름 칸 → 캐릭터 고르기 → 섬 고르기까지 오류 없이 가는지
const { open, checker, URL } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('시작 화면');
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  const ask = await p.evaluate(() => CONFIG.askStudent !== false);
  console.log('  학번·이름 칸 켜짐(askStudent):', ask, ask ? '' : '← 학생에게 주기 전 true로!');
  c.ok(await p.isVisible('#input-id') === ask, '학번 칸 보임/숨김이 설정과 맞음');
  if (ask) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await p.waitForTimeout(600);
  c.ok(await p.isVisible('#btn-me-ok'), '캐릭터 확인 화면');
  await p.click('#btn-me-ok'); await p.waitForTimeout(300);
  c.ok(await p.isVisible('.island[data-id=hobbes]'), '섬 고르기 화면');
  c.end(errs, b);
})();
