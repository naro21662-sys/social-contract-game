// 밤에 오두막 문 앞에서 X → 집 안에서 자는 장면 → 아침에 나옴 (화면은 tests/out/sleep-*.png)
const { open, startHobbes, shot, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('오두막에서 잠');
  await startHobbes(p);
  // 밤까지 시간 넘기기 (낮 길이가 바뀌어도 되게: 남은 낮 시간 + 1초)
  await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1)); await p.waitForTimeout(1500);
  // 그사이 뜬 대화창(주민 싸움 알림 등)은 닫는다 (떠 있으면 세상이 멈춰 잠을 잘 수 없음)
  for (let k = 0; k < 3 && await p.evaluate(() => !document.getElementById('say').classList.contains('hidden')); k++) { await p.keyboard.press('x'); await p.waitForTimeout(700); }
  const day0 = await p.evaluate(() => RPG.debug().day.n);
  await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await p.waitForTimeout(400);
  console.log('  문 앞 행동:', await p.textContent('#act-label'));
  await p.keyboard.press('x');
  for (const [n, t] of [['a', 400], ['b', 1600], ['c', 1500], ['d', 1500], ['e', 1600]]) { await p.waitForTimeout(t); await shot(p, 'sleep-' + n); }
  await p.waitForTimeout(1500);
  const d = await p.evaluate(() => RPG.debug());
  c.ok(d.day.n > day0 && !d.day.night, `다음 날 아침이 됨 (${day0}일 → ${d.day.n}일)`);
  c.end(errs, b);
})();
