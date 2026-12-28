// 💧 2일째 연못을 막아선 사람: 연못에 정말 서 있는지, 건너편까지 쫓아오는지, 쓰러지면 그날 아침부터인지 (선생님: "연못을 지키는 사람이 없었어")
const { open, startHobbes, shot, checker } = require('./lib');
const { jump } = require('./free-lib');
const met = p => p.evaluate(() => /✅ ❗ ?연못/.test(document.getElementById('seek').textContent));
const claim = p => p.evaluate(() => { const d = RPG.debug(); if (!d.claim) return null; const f = d.folk.find(v => v[0] === d.claim[0]); return { id: d.claim[0], post: d.claim[1], x: f[1], y: f[2] }; });
const far = c => Math.hypot(c.x - c.post[0], c.y - c.post[1]);
(async () => {
  const { b, p, errs } = await open('iPhone 13'); const c = checker('연못을 막아선 사람');
  await p.addInitScript(() => setInterval(() => { if (!window.FIGHT) return; const H = FIGHT.hobbes; H.brawl.first = 999; H.wary.first = 999; H.home.first = 999; }, 50));
  // 대화창(어제를 돌아보며 등)은 바로 닫는다 (떠 있으면 세상이 멈춰 아무도 걷지 못함)
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 700));
  await startHobbes(p);
  // ① 집 앞에서든, 그 사람 바로 옆에서든 아침을 맞으면 벌써 연못에 서 있다
  await p.evaluate(() => { RPG.warp(2, 5, 'down'); RPG.nextDay(); }); await p.waitForTimeout(1200);
  let k = await claim(p);
  c.ok(k && far(k) < 0.3 && !(await met(p)), `2일째 아침: 벌써 연못에 서 있고, 아직 만난 것이 아님 (${k && k.id})`);
  await startHobbes(p);
  const w = await p.evaluate(() => RPG.debug().folk.find(v => v[0] === 'woodcutter'));
  await p.evaluate(([, x, y]) => { RPG.warp(x + 1, y, 'left'); RPG.nextDay(); }, w); await p.waitForTimeout(1200);
  k = await claim(p);
  c.ok(far(k) < 0.3 && !(await met(p)), '그 사람 집 옆에서 아침을 맞아도 연못에 서 있고, 만난 것으로 세지 않음');
  // ② 건너편 물가에서 마시려 해도 까닭을 알려 주고, 길을 찾아 쫓아온다
  await p.waitForTimeout(3500);
  await p.evaluate(() => { window.__said = new Set(); setInterval(() => { const s = document.getElementById('say'); if (!s.classList.contains('hidden')) window.__said.add(s.textContent); }, 60); RPG.warp(-11, -9, 'down'); });
  const th0 = await p.evaluate(() => RPG.debug().thirst); let near = 99;
  for (let i = 0; i < 40 && near > 1.7; i++) { if (await p.evaluate(() => /마시/.test(document.getElementById('act-label').textContent))) await p.keyboard.press('x'); await p.waitForTimeout(350); const d = await p.evaluate(() => RPG.debug()); k = await claim(p); if (!k) break; near = Math.hypot(k.x - d.x, k.y - d.y); }
  const said = await p.evaluate(() => [...window.__said].join(' / '));
  c.ok(near <= 1.7, `건너편까지 길을 찾아 쫓아옴 (${near.toFixed(1)}칸)`);
  c.ok(/이제 내 거야/.test(said) && !/꿀꺽/.test(said), '그동안 물은 못 마시고, 까닭을 알려 줌');
  await shot(p, 'pond');
  c.ok(await met(p), '마주치면 만난 것으로 셈');
  // ③ 2일째에 새로 고침해도 연못에 있다
  await jump(p, 1, 2); await p.waitForTimeout(600); k = await claim(p);
  c.ok(k, '새로 고침해도 연못을 차지한 사람이 있음');
  // ④ 2일째에 지도에서 쓰러지면 '오늘 아침부터 다시 하기' → 1일째가 아니라 2일째 아침
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(Storage.KEY)); s.snap = { index: 0, gauge: 40, flags: [], choices: [] }; localStorage.setItem(Storage.KEY, JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(1000);
  await p.evaluate(() => { const H = FIGHT.hobbes; H.hunger.delay = 0; H.hunger.every = 1; H.hunger.loss = 9; });
  await p.waitForSelector('#screen-over:not(.hidden)', { timeout: 15000 });
  const btn = await p.textContent('#btn-retry');
  await p.evaluate(() => { const H = FIGHT.hobbes; H.hunger.every = 90; H.hunger.loss = 0.5; }); await p.waitForTimeout(400); await p.click('#btn-retry'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ n: RPG.debug().day.n, night: RPG.debug().day.night, idx: JSON.parse(localStorage.getItem(Storage.KEY)).index }));
  c.ok(/아침부터/.test(btn) && r.n === 2 && !r.night && r.idx === 1, `지도에서 쓰러지면 오늘 아침부터 (${btn}, ${r.n}일째)`);
  c.end(errs, b);
})();
