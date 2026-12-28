// 홉스 섬 카드 12장을 처음부터 끝까지 걸어 다니며 진행 (약 4분)
// 고르는 쪽: node full-run.js lrlrlrlrlrlr  (l=왼쪽, r=오른쪽, 기본값 그대로)
const { open, startHobbes, shot, doTasks, checker } = require('./lib');
const SIDES = process.argv[2] || 'lrlrlrlrlrlr';
// ❗ 인물이 서 있는 칸 (data/cards.js 카드 순서와 맞춰야 함)
const NPC = { h1: [2.4, 4], h2: [5, 3], h3: [7, 1.2], h4: [7, 4], h5: [2.3, 3.2], h6: [4.5, 6], h7: [5, 5], h8: [4.5, 6], h9: [8, 3], h10: [5, 4.6], h11: [6, 3], h12: [3, 5.2] };
const toEnd = async p => { await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 20000 }); while ((await p.textContent('#btn-next')).includes('계속')) { await p.click('#btn-next'); await p.waitForTimeout(150); } };
const nextPg = async p => {
  await p.click('#btn-next'); await p.waitForTimeout(300);
  if (await p.locator('#quote-pop').isVisible()) await p.click('#btn-quote-ok');
  await p.waitForTimeout(200);
  if (await p.locator('#chain').isVisible()) { const n = await p.evaluate(() => document.querySelectorAll('#chain-opts button').length); for (let i = 0; i < n; i++) await p.click(`#chain-opts button[data-i="${i}"]`); await p.click('#btn-chain'); }
};
(async () => {
  const { b, p, errs } = await open('iPhone 13'); const c = checker('카드 12장 끝까지');
  // 대화창은 자동으로 닫는다 (사람이 X 누르는 것 대신)
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 1200));
  await startHobbes(p);
  // H2=h2-betray 또는 h2-share: 2번째 카드 왼쪽의 결과(확률)를 정해 놓는다
  if (process.env.H2) await p.evaluate(a => { const l = CARDS.hobbes.cards[1].left; l.outcomes = l.outcomes.filter(o => o.act === a).map(o => Object.assign(o, { chance: 1 })); }, process.env.H2);
  const t0 = Date.now(); let done = 0, last = '', topRight = 0, retries = 0, badThen = false;
  for (let i = 0; i < 12; i++) {
    const id = 'h' + (i + 1);
    await p.waitForSelector('#dpad:not(.hidden), #card .choices:not(.hidden)'); await p.waitForTimeout(400);
    if (await p.evaluate(() => RPG.debug().task)) { console.log('  ', id, '전에 무기 내려놓기 (감시를 골랐던 길)'); await doTasks(p); await p.waitForTimeout(1500); }
    await p.locator('#scene-rpg').scrollIntoViewIfNeeded(); await p.waitForTimeout(700);
    // 📋 하루 목표 미션: 오늘 만날 ❗ 인물이 없으면(카드의 day 가 내일 이후) 다음 날 아침으로 넘긴다
    // 그날 생존 할 일(물·먹을 것)을 다 해야 ❗ 인물이 나타나므로, 시험에서는 할 일을 해낸 것으로 친다
    for (let k = 0; k < 4 && await p.evaluate(() => RPG.waiting()); k++) {
      if ((await p.evaluate(() => AppDebug.survivalLeft())).length) { console.log('  ', id, '오늘 할 일 해냄'); await p.evaluate(() => AppDebug.finishSurvival()); await p.waitForTimeout(3500); continue; }
      console.log('  ', id, '다음 날로 넘김'); await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(4500);
    }
    const box = await p.locator('#scene-rpg').boundingBox(), [nx, ny] = NPC[id];
    const clickNpc = async () => {
      await p.waitForFunction(() => document.getElementById('say').classList.contains('hidden'), null, { timeout: 8000 }).catch(() => {});
      const D = await p.evaluate(() => RPG.debug());
      await p.mouse.click(box.x + ((nx + 0.5) * 16 - D.camX) / D.CW * box.width, box.y + ((ny + 0.8) * 16 - D.camY) / 172 * box.height);
    };
    await clickNpc();
    try {
      await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 15000 }).catch(async () => {
        console.log('  ', id, '밤이라 아침까지 넘김'); await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(2500);
        // 밤이 넘어가며 뜬 알림을 누르느라 인물을 못 누를 수 있어 몇 번 다시 누른다 (사람도 다시 누른다)
        for (let k = 0; k < 4 && !(await p.isVisible('#card .choices')); k++) { await clickNpc(); await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 7000 }).catch(() => {}); }
        await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 1000 });
      });
    } catch (e) { await shot(p, 'full-stuck'); console.log('  멈춘 곳:', id, '(화면: tests/out/full-stuck.png)'); break; }
    await p.waitForTimeout(1200);
    if ((await p.getAttribute('#btn-left', 'data-side')) === 'right') topRight++;   // 🔀 사상가다운 선택(right)이 위에 온 횟수
    await p.click('#card .choices [data-side="' + (SIDES[i] === 'r' ? 'right' : 'left') + '"]');   // 버튼 순서가 섞이므로 고르는 쪽(data-side)으로 누른다
    await p.waitForTimeout(300); await doTasks(p);   // 5일째 계약은 직접 해야 결과가 나온다
    await toEnd(p); await p.waitForTimeout(300);
    last = await p.textContent('#btn-next'); done = i + 1;
    console.log('  ', id, '완료');
    if (last.includes('실패')) {   // 목숨이 0: 실패 창에서 '이 장면부터 다시 하기'를 눌러 같은 카드를 다시 한다 (학생처럼)
      if (/그 뒤/.test(await p.textContent('#card-speaker'))) badThen = true;
      await nextPg(p); await p.waitForSelector('#screen-over:not(.hidden)', { timeout: 10000 });
      if (++retries > 4) break;
      console.log('  ', id, '목숨이 0 → 다시 하기'); await p.waitForTimeout(500); await p.click('#btn-retry'); await p.waitForTimeout(1500); i--; continue;
    }
    await nextPg(p);
    if (!last.includes('닫기')) break;
  }
  await p.waitForTimeout(500); await shot(p, 'full-end');
  console.log('  걸린 시간(초):', Math.round((Date.now() - t0) / 1000));
  c.ok(topRight > 0 && topRight < done + retries, `선택지 순서가 섞임 (사상가다운 선택이 위에 ${topRight}번, 아래에 ${done + retries - topRight}번)`);
  c.ok(done === 12, `카드 ${done}/12장 진행`);
  c.ok(/결과/.test(last), '마지막에 "섬 결과 보기"가 나옴');
  if (process.env.WRONG) c.ok(retries > 0 && !badThen, `목숨이 0이 되어도 다시 하기로 끝까지 감 (${retries}번), 실패했는데 주권자가 섰다고 하지 않음`);
  c.end(errs, b);
})();
