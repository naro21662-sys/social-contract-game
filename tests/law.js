// 🔒 자유 2: 계약 뒤 공격 잠김·세금(식량)·성벽 공사(짧아지는 낮)·처형 명령이 실제 행동으로 바뀌는지
const { open, startHobbes, shot, checker } = require('./lib');
const { jump, talk, pickAndRead, readAll, list, pouch, LAW } = require('./free-lib');
(async () => {
  const { b, p, errs } = await open(process.env.DEV || 'iPhone 13'); const c = checker('계약 뒤 할 수 있는 일');
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 700));
  await startHobbes(p);
  // 주머니에 자리가 모자라면 실제로 담긴 수만 말한다
  for (const [had, re] of [[4, /곡식 1개/], [5, /이미 가득/]]) {
    await jump(p, 8, 6, LAW, had);
    const said = await p.waitForFunction(() => { const t = document.getElementById('say').textContent; return /곡식/.test(t) && t; }, null, { timeout: 9000 }).then(h => h.jsonValue(), () => '');
    c.ok(re.test(said) && await pouch(p) === 5, `주머니 ${had}개일 때 곡식 (${said.slice(0, 40)})`);
  }
  // 계약 뒤: 거둔 곡식이 주머니에, 공격 버튼은 잠김
  await jump(p, 8, 6, LAW); await p.waitForTimeout(3000);
  const p0 = await pouch(p);
  c.ok(p0 === 3, `밭에서 거둔 곡식이 식량 주머니에 (${p0}개)`);
  c.ok(await p.evaluate(() => document.getElementById('btn-fight').classList.contains('locked') && /잠김/.test(document.getElementById('act-label').textContent)), '공격 버튼이 🔒 잠김으로 보임');
  await p.waitForTimeout(5000);
  await p.keyboard.press('x'); await p.waitForTimeout(400);
  c.ok(/자유를 내려놓았어요|주권자의 법/.test(await p.textContent('#say')) && !(await p.evaluate(() => RPG.frozen())), '눌러도 휘두르지 않고 까닭을 알려 줌 (세상은 멈추지 않음)');
  await shot(p, 'free-locked');
  // 세금: 식량 주머니에서 2개
  await talk(p, 'h9');
  const t9 = await pickAndRead(p, 'right');
  c.ok(/식량 2개를 세금으로/.test(t9) && /성벽이 올라갔어요/.test(t9) && await pouch(p) === p0 - 2, `세금: ${t9.trim()} (주머니 ${p0} → ${await pouch(p)})`);
  await shot(p, 'free-tax');
  // 성벽 공사: 그날 낮이 줄어듦
  await jump(p, 10, 7, [...LAW, 'wall1']); await talk(p, 'h11');
  const l0 = await p.evaluate(() => RPG.debug().day.left);
  const t11 = await pickAndRead(p, 'right'), l1 = await p.evaluate(() => RPG.debug().day.left);
  c.ok(/낮이 짧아졌어요/.test(t11) && l0 - l1 > 20, `성벽 공사: 남은 낮 ${l0.toFixed(0)}초 → ${l1.toFixed(0)}초`);
  // 처형 명령에 순순히 따르면 실패, 홉스가 까닭을 알려 줌
  await jump(p, 11, 7, [...LAW, 'wall1', 'wall2']); await talk(p, 'h12');
  c.ok(!(await list(p)).join().includes('목숨'), '처형 명령 전에는 내 목숨 지키기를 미리 보이지 않음');
  await pickAndRead(p, 'left'); await readAll(p);
  await p.waitForSelector('#screen-over:not(.hidden)', { timeout: 8000 });
  c.ok(/목숨까지 내놓았어요/.test(await p.textContent('#over-title')) && /생명을 지킬 권리/.test(await p.textContent('#over-text')), '순순히 따르면 실패 + 홉스의 설명');
  await p.click('#btn-retry'); await p.waitForTimeout(1500); await talk(p, 'h12');
  const t12 = await pickAndRead(p, 'right');
  c.ok(/목숨을 지킬 권리는 그대로/.test(t12) && (await list(p)).join().includes('목숨'), `도망치면 목록에 내 목숨 지키기 (${t12.trim()})`);
  await readAll(p); await p.waitForTimeout(800);
  const tr = await p.textContent('.trade');
  c.ok(/내려놓은 자유: ⚔️ 공격·빼앗기, 🧺 식량 일부, ⏳ 시간 일부/.test(tr), `섬 결과: ${tr.slice(0, 80)}`);
  await p.locator('.trade').scrollIntoViewIfNeeded(); await shot(p, 'free-end');
  c.end(errs, b);
})();
