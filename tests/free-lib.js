// 자유 시험(free.js·law.js)이 함께 쓰는 도구
const { doTasks } = require('./lib');
// 진행 기록을 원하는 카드·날짜로 바꿔 놓고 이어 하기
const jump = async (p, index, day, flags = [], pouch = 0) => {
  await p.evaluate(([index, day, flags, pouch]) => {
    const s = JSON.parse(localStorage.getItem(Storage.KEY));
    Object.assign(s, { index, flags, gauge: 40, over: false, overBy: null, snap: null, morn: null, task: null });
    s.natlog = { pouch, mission: { day, got: {}, done: false, cleared: 0 } };
    window.onbeforeunload = null; localStorage.setItem(Storage.KEY, JSON.stringify(s));
  }, [index, day, flags, pouch]);
  await p.reload(); await p.waitForTimeout(600);
  if (await p.isVisible('#input-id')) { await p.fill('#input-id', '99999'); await p.fill('#input-name', '시험'); }   // 학번 0은 기록을 지우므로 다른 번호 (구글 폼은 보내지 않음)
  await p.click('#btn-start'); await p.waitForTimeout(500);
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await p.waitForTimeout(800);   // 하던 섬으로 바로 이어진다
};
// ❗ 인물과의 대화를 바로 연다
const NPC = { h5: [2.3, 3.2], h6: [4.5, 6], h7: [5, 5], h8: [4.5, 6], h9: [8, 3], h11: [6, 3], h12: [3, 5.2] };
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
  await p.waitForTimeout(300); await doTasks(p);
  await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 20000 });
  return p.textContent('#card-chg');
};
// 결과를 끝까지 넘기며 결과 줄(card-chg)을 모은다
const readAll = async p => {
  const out = [];
  for (let k = 0; k < 6 && await p.isVisible('#btn-next'); k++) {
    out.push([await p.textContent('#card-speaker'), await p.isVisible('#card-chg') ? await p.textContent('#card-chg') : '']);
    await p.click('#btn-next'); await p.waitForTimeout(350);
    if (await p.isVisible('#quote-pop')) { await p.click('#btn-quote-ok'); await p.waitForTimeout(300); }
  }
  return out;
};
const list = p => p.evaluate(() => [...document.querySelectorAll('#gauge-free .can')].map(e => e.className.replace('can ', '') + ':' + e.textContent.trim()));
const pouch = p => p.evaluate(() => +document.querySelector('.ms.pouch').textContent.match(/(\d+)\//)[1]);
const LAW = ['weapons-down', 'signed', 'leviathan'];
module.exports = { jump, talk, pickAndRead, readAll, list, pouch, LAW };
