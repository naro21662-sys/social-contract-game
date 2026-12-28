// 상황에 맞는 반응 (QA P4~P6): 연못을 막는 사람의 말, 쫓기는 중에는 못 잠, '먼저 덤볐어요'는 처음 한 번만 대화창
const { open, startHobbes, checker } = require('./lib');
const { jump } = require('./free-lib');
const D = p => p.evaluate(() => RPG.debug());
const say = p => p.evaluate(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') ? null : { t: s.textContent, toast: s.classList.contains('toast') }; });
const close = async p => { for (let i = 0; i < 6 && await p.evaluate(() => RPG.frozen()); i++) { await p.waitForTimeout(560); await p.keyboard.press('x'); await p.waitForTimeout(150); } };
const quiet = p => p.evaluate(() => { const H = FIGHT.hobbes; H.wary.first = H.brawl.first = H.home.first = 9999; H.hunger.delay = H.thirst.delay = 9999; });
(async () => {
  const c = checker('상황에 맞는 반응'), errsAll = [];
  await Promise.all([
    (async () => {   // P4
      const { b, p, errs } = await open(); await startHobbes(p); await jump(p, 1, 2); await quiet(p); await p.waitForTimeout(400);
      const talkTo = async () => { const d = await D(p); await p.evaluate(([x, y]) => RPG.warp(x + 1.1, y, 'left'), d.claim[1]); for (let i = 0; i < 8; i++) { await p.waitForTimeout(150); await close(p); if ((await D(p)).near === d.claim[0]) break; } await p.evaluate(() => RPG.talk()); await p.waitForTimeout(200); return (await say(p) || {}).t || ''; };
      let t = await talkTo(); c.ok(/둘 다 가질 수는 없잖아/.test(t), `연못을 막는 사람에게 말 걸기 (${t.slice(0, 40)})`);
      await close(p); await p.evaluate(() => { FIGHT.hobbes.day.raid.after = [99, 99]; RPG.warp(2, 6, 'down'); RPG.skipClock(RPG.debug().day.left + 1); }); await p.waitForTimeout(900); await close(p);
      t = await talkTo(); c.ok(/음냐/.test(t), `밤에는 잠꼬대 (${t.slice(0, 30)})`);
      errsAll.push(...errs); await b.close();
    })(),
    (async () => {   // P5
      const { b, p, errs } = await open(); await startHobbes(p); await jump(p, 3, 4); await quiet(p);
      await p.evaluate(() => { const H = FIGHT.hobbes; H.calm = 0.01; H.day.raid.after = [0.5, 0.6]; RPG.warp(2, 6, 'down'); RPG.skipClock(RPG.debug().day.left + 0.2); });
      let d; for (let i = 0; i < 120; i++) { await p.waitForTimeout(100); await close(p); d = await D(p); if (d.raid === 'come') break; }
      await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await p.waitForTimeout(80); await p.keyboard.press('x'); await p.waitForTimeout(200);
      const s = await say(p); d = await D(p);
      c.ok(d.raid && !d.sleep && s && s.toast && /잠들 수 없어요/.test(s.t), `습격자가 가까우면 못 자고 까닭을 알려 줌 (${d.raid}, ${s && s.t.slice(0, 30)})`);
      errsAll.push(...errs); await b.close();
    })(),
    (async () => {   // P6
      const { b, p, errs } = await open(); await startHobbes(p); await jump(p, 2, 3); await quiet(p);
      await p.evaluate(() => { const W = FIGHT.hobbes.wary; W.first = 0; W.gap = 0.1; W.chance = W.robbed = 1; RPG.debugStill(60); });
      const seen = []; let last = '';
      for (let i = 0; i < 220 && seen.length < 3; i++) {
        const d = await D(p), f = d.folk.find(v => v[0] === 'farmer');
        if (!d.fights.length) { await p.evaluate(([, x, y]) => RPG.warp(x - 5, y, 'right'), f); await p.waitForTimeout(80); }
        await p.evaluate(([, x, y]) => RPG.warp(x - 1, y, 'right'), f); await p.waitForTimeout(90);
        const s = await say(p); if (s && /덤볐어요/.test(s.t) && s.t !== last) seen.push(s); last = s ? s.t : ''; if (s && !s.toast) await close(p);
      }
      c.ok(seen.length >= 2 && !seen[0].toast && /아무 짓도/.test(seen[0].t), '처음 덤볐을 때는 대화창으로 까닭을 읽음');
      c.ok(seen.slice(1).length && seen.slice(1).every(s => s.toast && /또 덤볐어요/.test(s.t)), `그다음부터는 짧은 말풍선 (${seen.slice(1).map(s => s.t.slice(0, 20)).join(' / ')})`);
      errsAll.push(...errs); await b.close();
    })(),
  ]);
  c.end(errsAll);
})();
