// ✋ 5일째 계약을 직접 하기: 무기 내려놓기 → 도장 → 계약서 넘기기를 정말 걸어서 하고, 그 뒤로 빈손(사냥만 사냥용 창)인지 (화면 day5-*.png)
const { open, startHobbes, shot, checker } = require('./lib');
const { jump, talk, readAll } = require('./free-lib');
const D = p => p.evaluate(() => RPG.debug());
const flags = p => p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).flags);
// 손가락 대신 방향키로 할 곳까지 걸어가 단추를 누른다. 걸린 시간(초)을 돌려준다
async function walkTask(p, name, tag) {
  const t0 = Date.now(), held = new Set(), seen = [];
  const hold = async want => { for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) { if (want.includes(k) && !held.has(k)) { await p.keyboard.down(k); held.add(k); } if (!want.includes(k) && held.has(k)) { await p.keyboard.up(k); held.delete(k); } } };
  let last = -1;
  while (Date.now() - t0 < 40000) {
    const d = await D(p), t = d.task; if (!t || !t[2]) { await hold([]); if (!t) break; await p.waitForTimeout(80); continue; }
    if (t[1] !== last) { last = t[1]; seen.push((await p.textContent('#seek .sk-main')).trim()); if (tag) await shot(p, `day5-${tag}${t[1]}`); }
    const dx = t[2][0] - d.x, dy = t[2][1] - d.y;
    if (Math.hypot(dx, dy) < 1.2) { await hold([]); await p.keyboard.press('x'); await p.waitForTimeout(150); continue; }
    await hold([Math.abs(dx) > 0.3 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : '', Math.abs(dy) > 0.3 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : '']); await p.waitForTimeout(40);
  }
  return { sec: (Date.now() - t0) / 1000, seen };
}
(async () => {
  const c = checker('5일째 계약을 직접'), all = [];
  await Promise.all([
    (async () => {
      const { b, p, errs } = await open(process.env.DEV || 'iPad Pro 11 landscape'); await startHobbes(p);
      let act = 0; const t0 = Date.now();
      for (const [i, id, fl, what] of [[5, 'h6', ['hope'], '무기 내려놓기'], [6, 'h7', ['weapons-down'], '도장 찍기'], [7, 'h8', ['weapons-down', 'signed'], '계약서 넘기기']]) {
        await jump(p, i, 5, fl); await talk(p, id); await p.click('#card .choices [data-side="right"]'); await p.waitForTimeout(400);
        const r0 = await D(p); c.ok(r0.task && await p.isVisible('#dpad') && !(await p.isVisible('#card')), `${id}: 고르면 바로 결과가 아니라 직접 하러 감`);
        if (id === 'h7') {   // 하던 중에 새로 고침
          await p.reload(); await p.waitForTimeout(600); if (await p.isVisible('#input-id')) { await p.fill('#input-id', '99999'); await p.fill('#input-name', '시험'); } await p.click('#btn-start'); await p.waitForTimeout(900);
          c.ok(((await D(p)).task || [])[0] === 'stamp', 'h7: 새로 고침해도 하던 일로 돌아옴');
        }
        const r = await walkTask(p, id, id); act += r.sec;
        await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 15000 });
        c.ok(r.sec < 20, `${id}: ${what} (${r.sec.toFixed(1)}초, ${r.seen.length}단계)`);
        await readAll(p); const f = await flags(p); c.ok(f.includes({ h6: 'weapons-down', h7: 'signed', h8: 'leviathan' }[id]), `${id}: 다 하면 결과가 반영됨`);
      }
      console.log(`  직접 한 시간 합계 ${act.toFixed(0)}초`);
      // 그 뒤로 빈손, 사냥은 사냥용 창
      await jump(p, 6, 5, ['weapons-down']); await p.waitForTimeout(500);
      let d = await D(p); c.ok(d.weapon === 'spear' && /빈손/.test(await p.textContent('#act-label')), '무기를 내려놓은 뒤에는 빈손');
      errs.length && all.push(...errs); await b.close();
    })(),
    (async () => {   // '감시'를 고른 학생: 주권자가 선 뒤에 내려놓는다
      const { b, p, errs } = await open('iPhone 13'); await startHobbes(p); await jump(p, 7, 5, ['watch', 'signed']); await talk(p, 'h8');
      await p.click('#card .choices [data-side="right"]'); await p.waitForTimeout(400); await shot(p, 'day5-phone'); await walkTask(p, 'h8'); await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 15000 }); await readAll(p); await p.waitForTimeout(900);
      const t = (await D(p)).task; await walkTask(p, 'late'); await p.waitForTimeout(800);
      c.ok(t && t[0] === 'late' && (await flags(p)).includes('weapons-down') && !(await D(p)).task, "'감시'를 골랐어도 주권자가 선 뒤에 무기를 내려놓음");
      all.push(...errs); await b.close();
    })(),
  ]);
  c.end(all);
})();
