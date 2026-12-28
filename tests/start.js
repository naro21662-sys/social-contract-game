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
  // 홉스 섬 처음 안내는 4장으로 한 장씩 넘겨 본다 (선생님 제안): 1 한마디 → 2 목표 → 3·4 이렇게 해요
  await p.click('.island[data-id=hobbes]'); await p.waitForTimeout(600);
  const pg = async () => p.evaluate(() => ({ dots: document.getElementById('intro-dots').textContent, btn: document.getElementById('btn-intro').textContent, prev: !document.getElementById('btn-intro-prev').classList.contains('hidden'),
    text: !document.getElementById('intro-text').classList.contains('hidden'), goal: !document.getElementById('intro-stakes').closest('.intro-rule').classList.contains('hidden') }));
  let s1 = await pg();
  c.ok(s1.dots === '● ○ ○ ○' && s1.btn === '다음 ▶' && !s1.prev && s1.text && !s1.goal, '1장: 홉스 한마디만, 다음 ▶ (이전 없음)');
  await p.click('#btn-intro'); await p.waitForTimeout(200); s1 = await pg();
  c.ok(s1.dots === '○ ● ○ ○' && s1.prev && !s1.text && s1.goal, '2장: 목표·지킬 것, 이전 버튼');
  await p.click('#btn-intro-prev'); await p.waitForTimeout(200); s1 = await pg();
  c.ok(s1.dots === '● ○ ○ ○' && s1.text, '이전으로 1장에 돌아감');
  for (let k = 0; k < 3; k++) { await p.click('#btn-intro'); await p.waitForTimeout(200); }
  s1 = await pg();
  c.ok(s1.dots === '○ ○ ○ ●' && s1.btn === '시작하기', '4장: 시작하기');
  await p.click('#btn-intro'); await p.waitForTimeout(300);
  c.ok(!(await p.isVisible('#intro')), '시작하기를 누르면 안내가 닫힘');
  c.end(errs, b);
})();
