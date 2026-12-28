// 계약 뒤 6일째: 브랜치 시험 law.js 에서 다루지 않는 것
// 사냥은 되는지, 주민은 쳐도 다치지 않는지, 습격·도둑·배고픔이 없는지, 새로 고침해도 곡식을 또 받지 않는지, 주머니가 거의 찼을 때 글이 맞는지
const { open, startHobbes, checker } = require('./lib');
const { jump, pouch, LAW } = require('./free-lib');
(async () => {
  const { b, p, errs } = await open(process.env.DEV || 'iPad Pro 11 landscape'); const c = checker('계약 뒤 하루');
  await p.addInitScript(() => {
    window.__t = []; setInterval(() => { const s = document.getElementById('say'); if (!s || s.classList.contains('hidden')) return; const t = s.textContent; if (window.__t[window.__t.length - 1] !== t) window.__t.push(t); }, 150);
  });
  const said = () => p.evaluate(() => window.__t.join(' // ')), clear = () => p.evaluate(() => { window.__t = []; });
  const hearts = () => p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).gauge);
  await startHobbes(p); await jump(p, 8, 6, LAW); await p.waitForTimeout(3500);
  c.ok(await pouch(p) === 3, `곡식을 받음 (${await pouch(p)}개)`);
  await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(4500);
  c.ok(await pouch(p) === 3, `새로 고침해도 곡식을 또 받지 않음 (${await pouch(p)}개)`);
  // 사냥
  await clear(); let caught = false, lab = '';
  for (let i = 0; i < 25 && !caught; i++) {
    const r = await p.evaluate(() => RPG.debug().rabbits[0]); if (!r) break;
    await p.evaluate(([x, y]) => RPG.warp(x - 0.8, y, 'right'), r); await p.waitForTimeout(90);
    lab = await p.textContent('#act-label') || lab; await p.keyboard.press('x'); await p.waitForTimeout(500); caught = /토끼를 잡았/.test(await said());
  }
  c.ok(caught, `계약 뒤에도 토끼 사냥이 됨 (버튼: ${lab})`);
  // 주민 치기
  await clear(); const g0 = await hearts(); await p.evaluate(() => RPG.debugStill(15));
  for (let i = 0; i < 4; i++) { const f = await p.evaluate(() => RPG.debug().folk.find(v => v[0] === 'farmer')); await p.evaluate(([, x, y]) => RPG.warp(x - 1, y, 'right'), f); await p.waitForTimeout(150); if (i === 0) lab = await p.textContent('#act-label'); await p.keyboard.press('x'); await p.waitForTimeout(900); }
  const d = await p.evaluate(() => RPG.debug());
  c.ok(!d.dead.includes('farmer') && !d.fights.length, `주민을 네 번 쳐도 다치거나 싸움이 나지 않음 (버튼: ${lab}, 글: ${(await said()).slice(0, 45)})`);
  // 25초 동안 평화 (도둑·습격·배고픔 시각을 앞당겨 놓고)
  await clear(); await p.evaluate(() => { const H = FIGHT.hobbes; H.home.first = 1; H.wary.first = 0; H.wary.chance = 1; H.hunger.every = 5; H.thirst.every = 5; H.hunger.delay = H.thirst.delay = 0; RPG.warp(3, 5.5, 'down'); });
  let bad = ''; for (let i = 0; i < 25; i++) { await p.waitForTimeout(1000); const e = await p.evaluate(() => RPG.debug()); if (e.raid || e.home || e.fights.length || e.brawl) bad = JSON.stringify([e.raid, e.home, e.fights, e.brawl]); }
  c.ok(!bad && await hearts() === g0 && !/배가 고파|목이|위험해요/.test(await said()), `25초 동안 습격·도둑·배고픔 없음 ${bad}`);
  // 주머니에 4개 있을 때 곡식
  await jump(p, 8, 6, LAW); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(Storage.KEY)); s.natlog.pouch = 4; s.natlog.harvested = false; localStorage.setItem(Storage.KEY, JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(3500);
  const n = await pouch(p), t = (await said()).match(/곡식 (\d)개/);
  c.ok(n === 5 && t && +t[1] === 1, `주머니 4 → ${n}: 글에는 "곡식 ${t && t[1]}개" (실제로 담은 것은 1개)`);
  // 가득 찼을 때 (5개)
  await jump(p, 8, 6, LAW); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(Storage.KEY)); s.natlog.pouch = 5; s.natlog.harvested = false; localStorage.setItem(Storage.KEY, JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(3500);
  const full = (await said()).split(' // ').find(x => /밭/.test(x)) || '';
  c.ok(await pouch(p) === 5 && /가득/.test(full) && !/곡식 \d개/.test(full), `주머니 5개일 때: ${full.slice(0, 70)}`);
  c.end(errs, b);
})();
