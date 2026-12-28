// 📋 하루 목표 미션: 날마다 미션 줄이 바뀌고, ❗ 인물을 만나기 전에는 해가 지지 않는지 (약 1분)
const { open, startHobbes, shot, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open('iPhone 13'); const c = checker('하루 목표 미션');
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 1200));
  await startHobbes(p);
  await p.waitForSelector('#dpad:not(.hidden)'); await p.waitForTimeout(800);
  const ms = () => p.evaluate(() => document.getElementById('gauge-mission').textContent + ' ' + document.getElementById('seek').textContent)   /* 오늘 할 일은 화면 위 '지금 할 일' 띠(#seek)에 */;

  // 1일째: 미션 줄에 ❗ 낯선 사람 만나기가 들어 있다
  let t = await ms();
  c.ok(/1일째/.test(t) && /연못 물/.test(t), '1일째 미션 줄에 오늘 할 일이 있음');
  await shot(p, 'days-1');

  // 생존 할 일(물·열매)을 하기 전에는 ❗ 낯선 사람이 오지 않고, 온다고 미리 알리지도 않는다
  c.ok(await p.evaluate(() => RPG.waiting()) && !/낯선 사람|찾아와요|🔒/.test(await ms()) && /자기보존/.test(await ms()), '할 일을 하기 전: ❗ 인물 없음, 미리 알리지 않음, 목표는 자기보존');
  await p.evaluate(() => RPG.warp(9, 9, 'down')); await p.waitForTimeout(300);
  const pos0 = await p.evaluate(() => RPG.debug());
  await p.evaluate(() => AppDebug.finishSurvival()); await p.waitForTimeout(300);
  const mid = await p.textContent('#seek');
  c.ok(!/다 만났어요|낯선|누군가|찾아/.test(mid) && /둘러봐요/.test(mid), '할 일을 막 마친 잠깐: "다 만났어요"도 예고도 없음');
  await p.waitForTimeout(3200);
  const pos1 = await p.evaluate(() => RPG.debug());
  c.ok(Math.hypot(pos1.x - pos0.x, pos1.y - pos0.y) < 0.5, `할 일을 마쳐도 순간이동하지 않음 (${pos0.x.toFixed(1)},${pos0.y.toFixed(1)} → ${pos1.x.toFixed(1)},${pos1.y.toFixed(1)})`);
  c.ok(!(await p.evaluate(() => RPG.waiting())) && /낯선 사람/.test(await ms()), '할 일을 마치면 ❗ 낯선 사람이 나타남');

  // 해 질 녘 직전까지 시간을 넘겨도, ❗를 아직 안 만났으면 해가 지지 않는다
  await p.evaluate(() => RPG.skipClock(RPG.debug().day.left - 13)); await p.waitForTimeout(4000);
  let d = await p.evaluate(() => RPG.debug().day);
  c.ok(!d.night && d.left > 9, `❗를 못 만났으면 해가 멈춤 (남은 낮 ${d.left.toFixed(1)}초)`);
  c.ok(!(await p.evaluate(() => RPG.frozen())), '해 질 녘·기다림 알림은 세상을 멈추지 않음 (저절로 닫히는 말풍선)');

  // 낯선 사람과 이야기하고 고르면 ✅
  const box = await p.locator('#scene-rpg').boundingBox();
  const D = await p.evaluate(() => RPG.debug());
  await p.mouse.click(box.x + ((2.4 + 0.5) * 16 - D.camX) / D.CW * box.width, box.y + ((4 + 0.8) * 16 - D.camY) / 172 * box.height);
  await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 15000 });
  await p.waitForTimeout(1200); await p.click('#card .choices [data-side="right"]');
  await p.waitForSelector('#btn-next:not(.hidden)'); while (!(await p.isHidden('#btn-next'))) { await p.click('#btn-next'); await p.waitForTimeout(250); }
  await p.waitForTimeout(1500);
  t = await ms();
  c.ok(/✅ ❗ ?낯선 사람/.test(t), '낯선 사람을 만나면 미션 줄에 ✅');
  c.ok(await p.evaluate(() => RPG.waiting()), '1일째에는 더 만날 ❗ 인물이 없음 (h2는 3일째)');
  // 이제 해가 진다 (그날 할 일을 다 해서 '미션 성공'·'오늘을 돌아보며' 대화창이 먼저 뜨고 닫히는 시간까지 기다림)
  await p.waitForTimeout(10000);
  d = await p.evaluate(() => RPG.debug().day);
  c.ok(d.night || d.left < 9, '❗를 만나면 다시 해가 짐');

  // 2일째: 연못을 막아선 사람 만나기, ❗ 카드 없음
  await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(5000);
  t = await ms();
  c.ok(/2일째/.test(t) && /연못/.test(t), '2일째 미션 줄에 연못을 막아선 사람 만나기');
  c.ok(await p.evaluate(() => RPG.waiting()), '2일째에는 ❗ 카드 인물이 없음');
  c.ok(/연못/.test(await p.textContent('#seek')), '위쪽 안내가 연못으로 가라고 함');
  // 연못 사람을 만나고 물을 마셔도 먹을 것 0/2가 남았으면, 띠는 '다 만났어요'가 아니라 먹을 것 구하기를 보여 준다
  await p.evaluate(() => { AppDebug.step('claim'); AppDebug.step('drink'); }); await p.waitForTimeout(500);
  const seek2 = await p.textContent('#seek');
  c.ok(/먹을 것/.test(seek2) && !/다 만났어요/.test(seek2), `할 일이 남으면 띠에 그 일 (${seek2.replace(/\s+/g, ' ').slice(0, 40)})`);
  await shot(p, 'days-2');

  // 3일째: 이웃(h2)이 ❗로 나타난다
  await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(5000);
  t = await ms();
  c.ok(/3일째/.test(t) && /이웃/.test(t), '3일째 미션 줄에 이웃·언덕 무리');
  c.ok(!(await p.evaluate(() => RPG.waiting())), '3일째에는 ❗ 이웃이 나타남');
  await shot(p, 'days-3');

  // 🍖 사냥·채집 한도는 하루마다 다시 채워지고, 새로 고침해도 그날 횟수는 그대로 (선생님 결정, QA N1·N5)
  const bushes = await p.evaluate(() => { const d = RPG.debugMap(), out = []; for (let y = 0; y < d.rows.length; y++) for (let x = 1; x < d.rows[0].length; x++) if (d.rows[y][x] === 'b' && d.rows[y][x - 1] === 'g') out.push([x + d.x0 - 1, y + d.y0]); return out; });
  for (const [x, y] of bushes) {
    if ((await p.evaluate(() => AppDebug.caps())).gathers >= 1) break;
    for (let k = 0; k < 3 && await p.evaluate(() => { const e = document.getElementById('say'); return !e.classList.contains('hidden') && !e.classList.contains('toast'); }); k++) await p.waitForTimeout(1300);
    await p.evaluate(([x, y]) => RPG.warp(x, y, 'right'), [x, y]); await p.waitForTimeout(250);
    await p.keyboard.press('x'); await p.waitForTimeout(1200);
  }
  const cap0 = await p.evaluate(() => AppDebug.caps());
  c.ok(cap0.day === 3 && cap0.gathers >= 1, `3일째 채집 횟수를 셈 (${cap0.gathers}번)`);
  await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(800);
  await p.click('#btn-start'); await p.waitForTimeout(800);
  if (await p.isVisible('.island[data-id=hobbes]')) { await p.click('.island[data-id=hobbes]'); await p.waitForTimeout(800); }
  if (await p.isVisible('#btn-intro')) { for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); /* 처음 안내는 여러 장 */ await p.waitForTimeout(800); }
  const cap1 = await p.evaluate(() => AppDebug.caps());
  c.ok(cap1.day === 3 && cap1.gathers === cap0.gathers, `새로 고침해도 그날 채집 횟수는 그대로 (${cap1.gathers}번)`);
  // 🛡️ 3일째: ❗ 인물(이웃·언덕 무리)을 다 만나고 '쫓아내기'만 남으면 곧(5~8초) 오두막 도둑이 온다 (선생님: "곧 도둑이 오게")
  // 마침 주민 싸움·습격이 벌어지고 있었으면 그것이 끝난 뒤에 온다: all 걸린 시간, after 다른 사건이 끝난 뒤 걸린 시간
  const thiefSoon = async () => {
    const t0 = Date.now(); let busy = t0;
    while (Date.now() - t0 < 45000) {
      const d = await p.evaluate(() => RPG.debug()), now = Date.now();
      if (d.home) return { ok: now - t0 < 10000 || now - busy < 3000, all: (now - t0) / 1000, after: (now - busy) / 1000 };
      if (d.brawl || d.raid) busy = now;
      await p.waitForTimeout(250);
    }
    return { ok: false, all: null, after: null };
  };
  await p.evaluate(() => { const H = FIGHT.hobbes; H.home.first = 999; H.home.every = [999, 999]; H.calm = 0.01; H.day.morningCalm = 0.01; });
  await p.evaluate(() => { AppDebug.step('meet:h2'); AppDebug.step('meet:h3'); });
  const s3 = await thiefSoon();
  c.ok(s3.ok && /쫓아내기/.test(await ms()), `3일째: 쫓아내기만 남으면 곧 도둑이 옴 (${s3.all}초, 다른 사건이 끝난 뒤 ${s3.after}초)`);
  for (let i = 0; i < 160 && (await p.evaluate(() => RPG.debug())).home; i++) await p.waitForTimeout(250);   // 그 도둑이 다 지나갈 때까지
  await p.evaluate(() => RPG.nextDay()); await p.waitForTimeout(5000);
  const cap2 = await p.evaluate(() => AppDebug.caps());
  c.ok(cap2.day === 4 && cap2.gathers === 0 && cap2.hunts === 0, '다음 날 아침에는 사냥·채집 한도가 다시 채워짐');
  // 🛡️ 4일째: 먹을 것을 모으고 ❗ 내 밭(h4)을 보고 나면 '쫓아내기'만 남는다 → 곧 도둑
  await p.evaluate(() => AppDebug.finishSurvival()); await p.waitForTimeout(3000);
  c.ok(!(await p.evaluate(() => RPG.debug())).home, '4일째: 할 일이 남아 있는 동안은 도둑을 앞당기지 않음');
  // 주민 싸움이 벌어지는 중에 '쫓아내기'만 남게 해서, 싸움이 길어져도 끝나는 대로 도둑이 오는지 본다
  for (let i = 0; i < 40 && !(await p.evaluate(() => RPG.debug())).brawl; i++) await p.waitForTimeout(250);
  await p.evaluate(() => AppDebug.step('meet:h4'));
  const s4 = await thiefSoon();
  c.ok(s4.ok, `4일째: 쫓아내기만 남으면 곧 도둑이 옴 (${s4.all}초, 다른 사건이 끝난 뒤 ${s4.after}초)`);
  c.end(errs, b);
})();
