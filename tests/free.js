// 🕊 자유 1: 계약(5일째 h6) 전에는 숨고, h6 대화에서 '할 수 있는 일' 목록으로 처음 나타나는지 / h8 에서 따로 결정해도 결국 주권자가 서는지
const { open, startHobbes, shot, checker } = require('./lib');
const { jump, talk, pickAndRead, readAll, list } = require('./free-lib');
(async () => {
  const { b, p, errs } = await open(process.env.DEV || 'iPhone 13'); const c = checker('자유는 할 수 있는 일로');
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 700));
  await startHobbes(p);
  c.ok(!(await p.textContent('#intro-stakes')).includes('자유'), '처음 안내에 자유가 없음');
  c.ok(!(await p.isVisible('#gauge-row2')), '1일째: 자유 칸이 안 보임');
  c.ok(!(await p.textContent('#gauge-help')).includes('자유'), '1일째: ? 도움말에도 자유가 없음');
  await jump(p, 4, 5); await talk(p, 'h5');
  const t5 = await pickAndRead(p, 'right');
  c.ok(t5.includes('목숨') && !t5.includes('자유'), `h5 결과에 자유 이야기가 없음 (${t5.trim()})`);

  // 계약: 목록이 처음 나타남. 모두 할 수 있고, h12 의 '내 목숨 지키기'는 미리 보이지 않는다
  await jump(p, 5, 5);
  c.ok(!(await p.isVisible('#gauge-row2')), 'h6 인물을 찾아가는 동안에도 안 보임');
  await talk(p, 'h6'); await p.waitForTimeout(1200);
  c.ok(await p.isVisible('#gauge-row2'), 'h6 대화가 열리면 나타남');
  c.ok((await p.isVisible('#card-chg')) && (await p.textContent('#card-chg')).includes('자연권'), 'h6 대화창에 자유가 무엇인지 한 줄');
  let L = await list(p);
  c.ok(L.length === 3 && L.every(x => x.startsWith('ok:')) && !L.join().includes('목숨'), `처음에는 모두 할 수 있음 (${L.join(' / ')})`);
  await shot(p, 'free-h6');

  // h8 '저마다 따로 결정한다': 다툼이 커져 결국 주권자가 선다. 중간에 새로 고침해도 주권자가 남는다
  await jump(p, 7, 5, ['weapons-down', 'signed']); await talk(p, 'h8');
  await pickAndRead(p, 'left');
  c.ok((await p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).flags)).includes('leviathan'), 'h8 왼쪽: 저장에는 바로 주권자가 있음');
  c.ok((await list(p))[0].startsWith('ok:'), 'h8 왼쪽: 결과를 읽기 전에는 아직 잠기지 않음');
  const pg8 = await readAll(p), end8 = pg8[pg8.length - 1];
  c.ok(end8[0] === '그 뒤…' && /공격·빼앗기를 할 수 없어요/.test(end8[1]) && /습격과 도둑이 사라졌어요/.test(end8[1]), `h8 왼쪽: 결국 주권자가 섬 (${end8.join(' ').trim()})`);
  const f8 = await p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).flags);
  c.ok(f8.includes('leviathan') && !f8.includes('chaos') && (await list(p))[0].startsWith('off:'), '주권자가 서면 공격·빼앗기 🔒');

  // 4일째 '쫓아내기'만 남으면 띠는 "다 만났어요"가 아니라 오두막 지키기
  await jump(p, 4, 4); await p.evaluate(() => { AppDebug.finishSurvival(); AppDebug.step('meet:h4'); }); await p.waitForTimeout(400);
  const sk = await p.textContent('#seek');
  c.ok(/오두막을 지켜요/.test(sk) && !/다 만났어요/.test(sk), '쫓아내기만 남으면 띠에 오두막 지키기');
  c.end(errs, b);
})();
