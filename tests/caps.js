// 사냥·채집 한도가 하루마다 다시 채워지는지 (QA N1), 새로 고침해도 유지되는지 (QA N5)
// 시험에서만 채집 한도를 2로 낮춰 금방 한도에 닿게 한다 (게임 파일은 그대로)
const { open, sayText, checker, URL } = require('./lib');
const path = require('path');
const LOW = () => { FIGHT.hobbes.gather.max = 2; FIGHT.hobbes.mission.dusk = 0; /* 할 일을 마쳐도 곧바로 밤이 되지 않게 (시험 도중 밤이 되면 결과가 흔들림) */ FIGHT.hobbes.wary.first = 999; FIGHT.hobbes.brawl.first = 999; FIGHT.hobbes.home.first = 999; };
(async () => {
  const { b, p, errs } = await open(); const c = checker('사냥·채집 한도 하루마다');
  const close = async () => { for (let i = 0; i < 4; i++) { if (!(await sayText(p))) return; await p.waitForTimeout(550); await p.keyboard.press('x'); await p.waitForTimeout(250); } };
  // 섬에 들어가기 (fresh: 기록 지우고 처음부터 / 아니면 이어 하기)
  const enter = async fresh => {
    await p.goto(URL); if (fresh) { await p.evaluate(() => localStorage.clear()); await p.reload(); } await p.waitForTimeout(500);
    if (await p.isVisible('#input-id')) await p.fill('#input-id', '0');
    await p.click('#btn-start'); await p.waitForTimeout(600);
    if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
    await p.waitForTimeout(300); await p.evaluate(LOW);
    // 이어서 할 때는 섬 고르기 없이 바로 섬으로 들어갈 수 있다 (한도 수치는 그때그때 읽으므로 들어간 뒤 바꿔도 됨)
    if (await p.isVisible('.island[data-id=hobbes]')) await p.click('.island[data-id=hobbes]');
    await p.waitForTimeout(500); await p.evaluate(LOW); for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); await p.waitForTimeout(900); await close();
  };
  // 열매 덤불 옆 풀밭 칸들 (덤불을 바라보는 방향과 함께)
  const bushes = () => p.evaluate(() => { const d = RPG.debugMap(), out = []; for (let y = 1; y < d.rows.length - 1; y++) for (let x = 1; x < d.rows[0].length - 1; x++) if (d.rows[y][x] === 'b') for (const [dx, dy, dir] of [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']]) if (d.rows[y + dy][x + dx] === 'g') { out.push([x + dx + d.x0, y + dy + d.y0, dir]); break; } return out; });
  let used = 0;
  const pick = async () => {
    const all = await bushes();
    for (let k = 0; k < 15; k++) {   // 마른 덤불·이미 딴 덤불이면 다음 덤불로
      const s0 = all[used++ % all.length];
      await p.evaluate(s => RPG.warp(...s), s0); await p.waitForTimeout(250);
      if (!/열매/.test(await p.textContent('#act-label'))) continue;
      await p.keyboard.press('x'); await p.waitForTimeout(1000);
      // 다른 알림(소문·배고픔)이 끼어들 수 있으므로 열매 이야기가 나올 때까지 잠깐 기다린다
      let s = ''; for (let i = 0; i < 12 && !/열매/.test(s); i++) { s = await sayText(p); if (!/열매/.test(s)) await p.waitForTimeout(200); }
      await close(); return s;
    }
    return '(딸 덤불 없음)';
  };
  await enter(true);
  // 첫 카드 전에는 섬에 다시 들어오면 그날 기록을 모두 지우므로(app.js: state.index === 0), 첫 카드(h1)를 먼저 끝낸다
  await p.evaluate(() => AppDebug.finishSurvival());
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(600); await close(); }
  await p.locator('#scene-rpg').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  const box = await p.locator('#scene-rpg').boundingBox(), d0 = await p.evaluate(() => RPG.debug());
  await p.mouse.click(box.x + ((2.4 + 0.5) * 16 - d0.camX) / d0.CW * box.width, box.y + ((4 + 0.8) * 16 - d0.camY) / 172 * box.height);
  await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 15000 }); await p.waitForTimeout(1200);
  await p.click('#card .choices [data-side="right"]'); await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 20000 });
  for (let i = 0; i < 20; i++) { const t = await p.textContent('#btn-next').catch(() => ''); await p.click('#btn-next').catch(() => {}); await p.waitForTimeout(300); if (await p.locator('#quote-pop').isVisible()) await p.click('#btn-quote-ok'); if (/닫기|지도/.test(t)) break; }
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(600); await close(); }
  const r1 = await pick(), r2 = await pick(), r3 = await pick();
  console.log('  1일째:', [r1, r2, r3].map(s => s.slice(0, 22)).join(' / '));
  c.ok(/열매를 땄/.test(r1) && /열매를 땄/.test(r2), '한도(2번)까지는 열매를 딸 수 있음');
  c.ok(/충분히 모았/.test(r3), '한도를 넘으면 "충분히 모았어요"');
  // 새로 고침 → 이어 하기: 같은 날이면 한도가 그대로여야 함 (N5)
  await enter(false);
  const r4 = await pick();
  console.log('  새로 고침 뒤 같은 날:', r4.slice(0, 22));
  c.ok(/충분히 모았/.test(r4), '새로 고침해도 같은 날 한도가 다시 채워지지 않음');
  // 다음 날 아침 → 다시 딸 수 있어야 함 (N1)
  await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(4500); await close();
  const day = await p.evaluate(() => RPG.debug().day.n);
  const r5 = await pick();
  console.log(`  ${day}일째:`, r5.slice(0, 22));
  c.ok(day === 2 && /열매를 땄/.test(r5), '다음 날 아침에는 한도가 다시 채워져 열매를 딸 수 있음');
  await p.screenshot({ path: path.join(__dirname, '..', 'qa', 'ipad-16-caps-next-day.png') });
  c.end(errs, b);
})();
