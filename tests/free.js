// 🕊 자유 칸: 계약(5일째 h6) 전에는 숨고, h6 대화에서 처음 나타나는지 / 위험 표시(빨강)는 목숨에만 뜨는지
const { open, startHobbes, shot, checker } = require('./lib');
// 진행 기록을 원하는 카드·날짜로 바꿔 놓고 이어 하기
const jump = async (p, index, day, flags = [], free = 10) => {
  await p.evaluate(([index, day, flags, free]) => {
    const s = JSON.parse(localStorage.getItem(Storage.KEY));
    Object.assign(s, { index, flags, free, gauge: 40, over: false, overBy: null });
    s.natlog = { mission: { day, got: {}, done: false, cleared: 0 } };
    window.onbeforeunload = null; localStorage.setItem(Storage.KEY, JSON.stringify(s));
  }, [index, day, flags, free]);
  await p.reload(); await p.waitForTimeout(600);
  if (await p.isVisible('#input-id')) { await p.fill('#input-id', '99999'); await p.fill('#input-name', '시험'); }   // 학번 0은 기록을 지우므로 다른 번호 (구글 폼은 보내지 않음)
  await p.click('#btn-start'); await p.waitForTimeout(500);
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await p.waitForTimeout(800);   // 하던 섬으로 바로 이어진다
};
// ❗ 인물과의 대화를 바로 연다
const NPC = { h5: [2.3, 3.2], h6: [4.5, 6], h9: [8, 3] };
const talk = async (p, id) => {
  if ((await p.evaluate(() => AppDebug.survivalLeft())).length) { await p.evaluate(() => AppDebug.finishSurvival()); await p.waitForTimeout(3500); }
  for (let k = 0; k < 4 && !(await p.isVisible('#card .choices')); k++) {
    const box = await p.locator('#scene-rpg').boundingBox(), D = await p.evaluate(() => RPG.debug()), [nx, ny] = NPC[id];
    await p.mouse.click(box.x + ((nx + 0.5) * 16 - D.camX) / D.CW * box.width, box.y + ((ny + 0.8) * 16 - D.camY) / 172 * box.height);
    await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 9000 }).catch(() => {});
  }
};
const pickAndRead = async (p, side) => {
  await p.click(`#card .choices [data-side="${side}"]`);
  await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 20000 });
  return p.textContent('#card-chg');
};
(async () => {
  const { b, p, errs } = await open('iPhone 13'); const c = checker('자유 칸은 계약 때 처음');
  await p.addInitScript(() => setInterval(() => { const s = document.getElementById('say'); if (s && !s.classList.contains('hidden') && !s.classList.contains('toast')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true })); }, 700));
  await startHobbes(p);
  c.ok(!(await p.textContent('#intro-stakes')).includes('자유'), '처음 안내에 자유가 없음');
  c.ok(!(await p.isVisible('#gauge-row2')), '1일째: 자유 칸이 안 보임');
  c.ok(!(await p.textContent('#gauge-help')).includes('자유'), '1일째: ? 도움말에도 자유가 없음');
  await jump(p, 4, 5);
  await talk(p, 'h5');
  const t5 = await pickAndRead(p, 'right');
  c.ok(t5.includes('목숨') && !t5.includes('자유'), `h5 결과에 자유 이야기가 없음 (${t5.trim()})`);
  await jump(p, 5, 5);
  c.ok(!(await p.isVisible('#gauge-row2')), 'h6 인물을 찾아가는 동안에도 안 보임');
  await talk(p, 'h6'); await p.waitForTimeout(1200);
  c.ok(await p.isVisible('#gauge-row2'), 'h6 대화가 열리면 자유 칸이 나타남');
  c.ok((await p.isVisible('#card-chg')) && (await p.textContent('#card-chg')).includes('자연권'), 'h6 대화창에 자유가 무엇인지 한 줄');
  await shot(p, 'free-h6');
  const t6 = await pickAndRead(p, 'right');
  c.ok(/자유 2칸 잃었어요/.test(t6), `h6 결과에 자유 변화 (${t6.trim()})`);
  await jump(p, 8, 6, ['weapons-down', 'signed', 'leviathan'], 2);
  c.ok(await p.isVisible('#gauge-row2'), '계약 뒤에는 이어 하기를 해도 자유 칸이 보임');
  c.ok(!(await p.evaluate(() => document.getElementById('gauge').classList.contains('danger'))), '자유 2칸이어도 위험 표시가 없음 (목숨 6칸)');
  c.end(errs, b);
})();
