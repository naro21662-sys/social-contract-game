// 💧 2일째 연못을 막아선 사람: 연못에 정말 서 있는지, 가는 길에 스친 것은 만남으로 세지 않는지 (선생님: "연못을 지키는 사람이 없었어")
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
  // ① 집 앞에서 아침을 맞음 (나무꾼이 보이지 않는 곳): 벌써 연못에 서 있다
  await p.evaluate(() => { RPG.warp(2, 5, 'down'); RPG.nextDay(); }); await p.waitForTimeout(1500);
  let k = await claim(p);
  c.ok(k && (far(k) < 0.3 || !(await met(p))), `2일째 아침: 연못을 차지한 사람이 있음 (${k && k.id}, 연못까지 ${k && far(k).toFixed(1)}칸)`);
  // ② 나무꾼 바로 옆에서 아침을 맞음: 걸어가는 동안 옆에 있어도 '만남'으로 세지 않는다
  await startHobbes(p);
  const w = await p.evaluate(() => RPG.debug().folk.find(v => v[0] === 'woodcutter'));
  await p.evaluate(([, x, y]) => { RPG.warp(x + 1, y, 'left'); RPG.nextDay(); }, w); await p.waitForTimeout(900);
  k = await claim(p); let walked = 0, early = false;
  for (let i = 0; i < 12 && far(k) > 3; i++) { walked++; await p.evaluate(([x, y]) => RPG.warp(x + 1, y, 'left'), [k.x, k.y]); await p.waitForTimeout(250); if (await met(p)) early = true; k = await claim(p); }
  c.ok(walked > 2 && !early, `연못으로 걸어가는 사람을 스쳐도 만남으로 세지 않음 (${walked}번 확인)`);
  for (let i = 0; i < 100 && far(k) > 0.2; i++) { await p.waitForTimeout(300); k = await claim(p); }
  c.ok(far(k) < 0.2, '그 사람이 연못에 도착해 섬');
  await p.evaluate(([x, y]) => RPG.warp(x + 1, y + 1, 'left'), k.post); await p.waitForTimeout(900);
  await shot(p, 'pond');
  c.ok(await met(p), '연못에서 마주치면 만난 것으로 셈');
  // ③ 2일째에 새로 고침해도 연못에 있다
  await jump(p, 1, 2); await p.waitForTimeout(600); k = await claim(p);
  c.ok(k, '새로 고침해도 연못을 차지한 사람이 있음');
  c.end(errs, b);
})();
