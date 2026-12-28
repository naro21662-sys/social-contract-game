// ⚔️ 사람을 칠 때 뜨는 말풍선은 누를 필요 없이 저절로 사라지고, 세상도 멈추지 않는지 (화면 tests/out/toast.png)
const { open, startHobbes, shot, checker } = require('./lib');
(async () => {
  const { b, p, errs } = await open(); const c = checker('싸움 말풍선(누르지 않아도 됨)');
  await startHobbes(p);
  // 첫 안내 대화창(문 두드리는 소리 등)이 있으면 닫는다
  for (let k = 0; k < 3 && await p.evaluate(() => { const s = document.getElementById('say'); return !s.classList.contains('hidden') && !s.classList.contains('toast'); }); k++) { await p.keyboard.press('x'); await p.waitForTimeout(700); }
  const hit = async () => {
    const f = (await p.evaluate(() => RPG.debug())).folk.find(v => v[0] === 'potter');
    await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [f[1], f[2]]); await p.waitForTimeout(150);
    await p.keyboard.press('x'); await p.waitForTimeout(600);
  };
  await hit();
  const st = await p.evaluate(() => { const s = document.getElementById('say'); return { open: !s.classList.contains('hidden'), toast: s.classList.contains('toast'), text: s.textContent, frozen: RPG.frozen() }; });
  await shot(p, 'toast');
  c.ok(st.open && st.toast, `처음 맞은 사람의 말이 말풍선으로 뜸 ("${st.text.slice(0, 30)}…")`);
  c.ok(!st.frozen, '말풍선이 떠 있어도 세상이 멈추지 않음');
  // 누르지 않고 바로 다시 친다 (달아나는 사람을 따라가며 몇 번까지) → 빼앗음
  const read = () => p.evaluate(() => document.getElementById('say').textContent);
  for (let i = 0; i < 6 && !/빼앗/.test(await read()); i++) await hit();
  const st2 = await p.evaluate(() => { const s = document.getElementById('say'); return { toast: s.classList.contains('toast'), text: s.textContent, frozen: RPG.frozen() }; });
  console.log('  2번째:', st2.text.slice(0, 60)); c.ok(/빼앗/.test(st2.text) && st2.toast && !st2.frozen, '누르지 않고 바로 다시 쳐서 빼앗음 (결과도 말풍선)');
  await p.waitForTimeout(7500);
  c.ok(await p.evaluate(() => document.getElementById('say').classList.contains('hidden')), '몇 초 뒤 저절로 사라짐');
  c.end(errs, b);
})();
