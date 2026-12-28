// 검사 보고서(qa/report.md) 문제 1·3·4·7·8·9를 고친 것이 그대로인지
// 1 물 마신 뒤 식량 말풍선: 이름 '🧺 식량 주머니', 물 말풍선 닫고 3초 안에는 안 뜸
// 3 말풍선이 떠 있어도 미니맵이 보임 / 4 고른 무기 이름이 글에 나옴 / 7 자는 동안 배고픔 그대로 / 8 자는 동안 조작 버튼 숨김 / 9 섬 결과 글
const { open, sayText, checker, shot, URL } = require('./lib');
const wait = (p, ms) => p.waitForTimeout(ms);
const sayName = p => p.evaluate(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') ? '' : s.querySelector('b').textContent; });
const closeSay = async p => { if (await sayText(p)) { await wait(p, 550); await p.keyboard.press('x'); await wait(p, 250); } };
const D = p => p.evaluate(() => RPG.debug());
async function start(p, weapon, tweak) {
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await wait(p, 500);
  if (await p.isVisible('#input-id')) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await wait(p, 600);
  if (weapon) await p.click(`.me-weapon[data-weapon=${weapon}]`);
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await wait(p, 300);
  if (tweak) await p.evaluate(tweak);
  await p.click('.island[data-id=hobbes]'); for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); /* 처음 안내는 여러 장 */ await wait(p, 900);
  await closeSay(p);
}
// 지도에서 글자 ch 인 칸을 바라보는 풀밭 자리로 순간 이동
async function standBy(p, ch, near) {
  const spot = await p.evaluate(([ch, nx, ny]) => {
    const d = RPG.debugMap(); let best = null, bd = 1e9;
    for (let y = 1; y < d.rows.length - 1; y++) for (let x = 1; x < d.rows[0].length - 1; x++) {
      if (d.rows[y][x] !== ch) continue;
      for (const [dx, dy, dir] of [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']]) {
        if (d.rows[y + dy][x + dx] !== 'g') continue;
        const gx = x + dx + d.x0, gy = y + dy + d.y0, dd = Math.hypot(gx - nx, gy - ny);
        if (dd < bd) { bd = dd; best = [gx, gy, dir]; }
      }
    }
    return best;
  }, [ch, ...near]);
  await p.evaluate(([x, y, dir]) => RPG.warp(x, y, dir), spot); await wait(p, 300);
}
// 지도 오른쪽 위(미니맵 자리)의 그림 조각
const corner = p => p.evaluate(() => { const c = document.getElementById('scene-rpg'), w = 70, h = 50; return Array.from(c.getContext('2d').getImageData(c.width - w, 0, w, h).data); });
const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

(async () => {
  const { b, p, errs } = await open(); const c = checker('검사 보고서 고침');

  // ── 1·3: 물 마시기와 식량 주머니, 멈춘 동안 미니맵
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 0; H.hunger.every = 20; H.hunger.warn = ''; H.thirst.delay = 999; H.needGap = 1; });
  await standBy(p, 'b', [0, 0]); await p.keyboard.press('x'); await wait(p, 900); await closeSay(p);   // 열매 → 주머니 1개
  await standBy(p, 'w', [-5, -4]);
  await p.evaluate(() => RPG.addHunger(1)); await wait(p, 100);                      // 배고픔 0.95 → 약 1초 뒤 가득
  const free = await corner(p);
  await p.keyboard.press('x'); await wait(p, 350);                                    // 물 마시기 (마시는 사이 배부름이 바닥남)
  const isToast = () => p.evaluate(() => document.getElementById('say').classList.contains('toast'));
  c.ok(!/연못물/.test(await sayText(p)) && !(await p.evaluate(() => RPG.frozen())), '마시는 모습을 먼저 보여 줌 (0.35초에는 물 말풍선 없음)');
  await wait(p, 950);
  c.ok(/연못물/.test(await sayText(p)) && await isToast() && !(await p.evaluate(() => RPG.frozen())), '물을 마시면 "연못물" 알림 (저절로 닫히는 말풍선, 세상은 멈추지 않음)');
  c.ok(diff(free, await corner(p)) < 25, '말풍선이 떠 있어도 미니맵·막대가 보임');
  await shot(p, 'fixes-drink');
  await wait(p, 1500);
  c.ok(/연못물/.test(await sayText(p)), '1.5초 뒤에도 물 알림이 식량 알림에 덮이지 않음');
  let name = '';
  for (let i = 0; i < 50 && name !== '🧺 식량 주머니'; i++) { await wait(p, 200); name = await sayName(p); }
  const txt = await sayText(p);
  c.ok(name === '🧺 식량 주머니' && /배부름 막대가 바닥나서/.test(txt), `물 알림이 끝난 뒤 '🧺 식량 주머니' 알림 (${name} / ${txt.slice(0, 30)})`);
  for (let i = 0; i < 40 && await sayText(p); i++) await wait(p, 250);   // 알림이 저절로 닫힐 때까지

  // ── 4·7·8: 몽둥이를 골라 밤에 자기
  await start(p, 'club', () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 0; H.hunger.every = 8; H.hunger.warn = ''; H.day.sleep.rob = 0; H.day.sleep.robBad = 0; H.day.raid.after = [999, 999]; });
  c.ok(!/칼/.test(await p.getAttribute('#btn-fight', 'aria-label')), '행동 버튼 이름에 "칼" 없음');
  await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1)); await wait(p, 1500);
  for (let k = 0; k < 3 && await sayText(p); k++) await closeSay(p);
  await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await wait(p, 400);
  await p.keyboard.press('x'); await wait(p, 300);
  const h0 = (await D(p)).hunger;
  await wait(p, 2000);
  const s1 = await D(p);
  c.ok(s1.sleep && Math.abs(s1.hunger - h0) < 0.001, '자는 동안 배고픔이 차지 않음');
  c.ok(await p.evaluate(() => document.getElementById('screen-card').classList.contains('sleeping')) && !(await p.isVisible('#dpad')) && !(await p.isVisible('#btn-fight')), '자는 동안 조이스틱·행동 버튼 숨김');
  let morning = '';
  for (let i = 0; i < 40 && !/아침/.test(morning); i++) { await wait(p, 200); morning = await sayText(p); }
  c.ok(/몽둥이를 쥔 채/.test(morning) && !/칼/.test(morning), `아침 글에 "몽둥이를 쥔 채" (${morning.slice(0, 40)})`);
  c.ok(await p.isVisible('#dpad'), '깨어나면 조이스틱 다시 보임');

  // ── 창으로 사람을 찌르면 창끝이 그 사람 몸 안에서 멈춤 (뚫고 뒤로 나오지 않게)
  await start(p, 'spear', () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; });
  const f = await p.evaluate(() => RPG.debug().folk.find(v => v[0] !== 'h1'));
  await p.evaluate(([x, y]) => RPG.warp(x - 1.3, y, 'right'), [f[1], f[2]]); await wait(p, 100);
  await p.keyboard.press('x'); await wait(p, 260);
  const stab = (await D(p)).stab;
  await shot(p, 'fixes-spear');
  c.ok(typeof stab === 'number' && stab < 1.6 * 16 + 4, `창끝이 앞사람 몸에서 멈춤 (창 길이 ${Math.round(stab)}점까지만 그림)`);
  await wait(p, 1200); for (let k = 0; k < 3 && await sayText(p); k++) await closeSay(p);

  // ── 무기 4가지: 그림에서 무기 끝이 닿는 거리 안이면 맞고, 조금 더 멀면 안 맞음 (창끝이 닿아 보이는데 안 맞던 문제)
  for (const w of ['sword', 'dagger', 'spear', 'club']) {
    for (const [extra, want] of [[-3, true], [8, false]]) {
      await start(p, w, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 999; H.thirst.delay = 999; });
      const R = (await p.evaluate(() => RPG.debugReach('right')))[0];
      await p.evaluate(() => RPG.debugStill(3));   // 휘두르는 동안 대상이 걸어서 비켜 가지 않게 (시험만)
      const v = await p.evaluate(() => RPG.debug().folk.find(f => f[0] !== 'h1'));
      await p.evaluate(([x, y]) => RPG.warp(x, y, 'right'), [v[1] - (R + extra) / 16, v[2]]); await wait(p, 30);
      await p.keyboard.press('x'); await wait(p, 900);
      const hit = !!(await sayText(p)) || (await D(p)).fights.length > 0;
      c.ok(hit === want, `${w}: 맞는 거리 ${Math.round(R)}점${extra < 0 ? ' 안에서 맞음' : '보다 8점 멀면 안 맞음'}`);
    }
  }

  // ── 밤: 자는 사이 도둑은 목숨이 아니라 주머니 식량을 털어 감
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 999; H.thirst.delay = 999; H.day.sleep.rob = 1; H.day.sleep.robLocked = 1; H.day.raid.after = [999, 999]; });
  await standBy(p, 'b', [0, 0]); await p.keyboard.press('x'); await wait(p, 900); await closeSay(p);   // 열매 → 주머니 1개
  await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1)); await wait(p, 1500);
  for (let k = 0; k < 3 && await sayText(p); k++) await closeSay(p);
  await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await wait(p, 400);
  await p.keyboard.press('x');
  let robbed = '';
  for (let i = 0; i < 50 && !/식량/.test(robbed); i++) { await wait(p, 200); robbed = await sayText(p); }
  c.ok(/식량을 쓸어 갔어요/.test(robbed) && !/목숨/.test(robbed), `자는 사이 도둑은 식량만 털어 감 (${robbed.slice(0, 40)})`);
  c.ok(/식량 0\//.test(await p.textContent('#gauge')), '주머니 식량이 0이 됨');
  await closeSay(p);

  // ── 오두막 도둑과 마주치면 그냥 지나치지 않음: 가만히 있으면 덤비고, 먼저 베면 쫓아냄
  for (const strike of [false, true]) {
    await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 1; H.home.every = [999, 999]; H.hunger.delay = 999; H.thirst.delay = 999; H.calm = 0; });
    let th = null;
    for (let i = 0; i < 40 && !th; i++) { await wait(p, 250); const d = await D(p); if (d.home === 'come') th = d; }
    for (let k = 0; k < 3 && await sayText(p) && !(await p.evaluate(() => document.getElementById('say').classList.contains('toast'))); k++) await closeSay(p);
    th = await D(p);
    // 도둑이 멈춰 무기를 치켜드는 0.65초 안에 베어야 하므로, 컴퓨터가 바빠도 늦지 않게 화면 안에서 바로 누른다
    const ph = await p.evaluate(([x, y, strike]) => new Promise(res => {
      RPG.warp(x + 1.1, y, 'left');
      const t0 = performance.now(), iv = setInterval(() => {
        const h = RPG.debug().home;
        if (h !== 'raise' && performance.now() - t0 < 3000) return;
        clearInterval(iv);
        if (strike) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', code: 'KeyX', bubbles: true }));
        res(h);
      }, 16);
    }), [th.hx, th.hy, strike]);
    if (strike) await wait(p, 600);
    else await wait(p, 1500);
    let said = '';
    for (let i = 0; i < 10 && !said; i++) { said = await sayText(p); if (!said) await wait(p, 200); }
    if (strike) c.ok(/쫓아냈어요/.test(said), `먼저 베면 도둑을 쫓아냄 (멈춰 선 모습: ${ph})`);
    else c.ok(ph === 'raise' && /먼저 무기를 휘둘렀어요/.test(said), `마주치면 도둑이 멈춰 덤빔 (${ph} → ${said.slice(0, 30)})`);
    await closeSay(p);
  }

  // ── 습격하러 오는 사람은 올 때마다 다르다 (선생님: "똑같으니까 실감이 안 나"). 말풍선 얼굴도 그 사람
  {
    const deck = await p.evaluate(() => RPG.debugFoes(21));
    c.ok(new Set(deck.slice(-7)).size >= 6 && new Set(deck).size === 7 && deck.every((f, i) => !i || f !== deck[i - 1]), `습격하는 사람 7명이 번갈아 옴, 잇달아 같은 사람은 없음 (${deck.slice(0, 7).join(', ')})`);
    await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 1; H.calm = 0; });
    let foe = null; for (let i = 0; i < 40 && !foe; i++) { await wait(p, 200); foe = (await D(p)).foe; }
    const same = await p.evaluate(() => { const a = RPG.faceURL('❗ 내 오두막이 위험해요'), b = RPG.faceURL('오두막을 노리는 사람'); return a === b && a !== RPG.faceURL('이웃'); });
    c.ok(foe && same, `알림의 얼굴이 지금 온 사람 (${foe})`);
    await closeSay(p);
  }

  // ── 다친 사람은 멀쩡하지 않음: 빌며 내준 사람은 다리를 절고(느림), 다시 치면 쓰러져 4초 누워 있다가 무덤
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 999; H.thirst.delay = 999; });
  const hitG = async () => { const v = await p.evaluate(() => RPG.debug().folk.find(f => f[0] === 'grandma')); await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [v[1], v[2]]); await wait(p, 60); await p.keyboard.press('x'); await wait(p, 900); };
  await hitG(); await hitG();
  const g0 = await p.evaluate(() => RPG.debug().folk.find(f => f[0] === 'grandma')); await wait(p, 3000);
  const g1 = await p.evaluate(() => RPG.debug().folk.find(f => f[0] === 'grandma'));
  c.ok(Math.hypot(g1[1] - g0[1], g1[2] - g0[2]) < 3 * 2.6 * 0.6 + 0.5, '빼앗긴 사람은 다쳐서 느리게 달아남');
  // 빼앗은 뒤 마을이 경계할 때: 다가가면 걸음으로 피하다가(2칸/초) 지쳐 멈춰 섬 → 말 걸기·싸움 가능 (선생님: "너무 빨리 뛰어서 말도 못 건다")
  {
    const who = 'potter', at = async () => p.evaluate(id => RPG.debug().folk.find(f => f[0] === id), who);
    const t0 = Date.now(); let stood = false, talk = false;
    for (let i = 0; i < 30 && !stood; i++) {   // 1.4칸 거리로 계속 쫓아간다. 0.5초 동안 제자리면 멈춰 선 것
      const f = await at(); await p.evaluate(([x, y]) => RPG.warp(x - 1.4, y, 'right'), [f[1], f[2]]); await wait(p, 500);
      const g = await at();
      if (Date.now() - t0 > 1500 && Math.hypot(g[1] - f[1], g[2] - f[2]) < 0.11) { stood = true; await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [g[1], g[2]]); await wait(p, 200); talk = await p.isVisible('#btn-talk'); }
    }
    const sec = (Date.now() - t0) / 1000;
    c.ok(stood && sec < 10, `경계하는 주민은 쫓기다 지쳐 멈춰 섬 (${sec.toFixed(1)}초 쫓음)`);
    c.ok(talk, '멈춰 선 주민에게 말 걸기 버튼이 보임');
  }
  await p.evaluate(() => RPG.debugStill(3)); await hitG();   // 달아나는 사람을 빗맞히지 않게 잠깐 세워 둔다
  c.ok((await D(p)).dead.includes('grandma'), '다시 치면 쓰러져 죽음');
  await shot(p, 'fixes-death');
  for (let k = 0; k < 3 && await sayText(p); k++) await closeSay(p);

  // ── 3일째부터: 먹을 것이 줄고(덤불 마름), 습격자는 쓰러뜨릴 때까지 덤빔 (선생님: 살기 위해 남을 죽여야 하는 상황)
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 999; H.thirst.delay = 999; H.day.raid.after = [1, 2]; H.day.morningCalm = 0.01; H.calm = 0; H.revenge.loss = 0; H.day.raid.loss = 0; });
  c.ok((await D(p)).scarce === null, '1일째에는 먹을 것이 넉넉함');
  for (let k = 0; k < 2; k++) { await p.evaluate(() => RPG.nextDay()); await wait(p, 1500); for (let j = 0; j < 4 && await sayText(p); j++) await closeSay(p); }
  const sc = (await D(p)).scarce;
  c.ok(sc && sc.wither > 0 && (await D(p)).day.n === 3, `3일째: 덤불이 마르고 짐승이 숨음 (마름 ${sc && sc.wither})`);
  await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1));
  let rd = null;
  for (let i = 0; i < 40 && !rd; i++) { await wait(p, 250); if (await sayText(p) && !(await p.evaluate(() => document.getElementById('say').classList.contains('toast')))) await closeSay(p); const d = await D(p); if (d.deadly) rd = d; }
  c.ok(!!rd && rd.deadly === 2, '3일째 밤 습격자는 목숨을 노림 (체력 2)');
  const gr0 = (await D(p)).graves;
  const openSay = () => p.evaluate(() => { const e = document.getElementById('say'); return !e.classList.contains('hidden') && !e.classList.contains('toast'); });
  for (let i = 0; i < 12 && (await D(p)).deadly; i++) {
    for (let k = 0; k < 3 && await openSay(); k++) await closeSay(p);   // 경고 대화창이 떠 있으면 세상이 멈춰 X가 닫기로 쓰인다
    const d = await D(p); if (d.rx == null) break;
    await p.evaluate(([x, y]) => RPG.warp(x + 1.1, y, 'left'), [d.rx, d.ry]); await wait(p, 40);
    await p.keyboard.press('x'); await wait(p, 900);
  }
  const gr1 = await D(p);
  c.ok(gr1.graves > gr0 && !gr1.deadly, '두 번 베면 습격자가 쓰러져 죽음 (무덤)');
  await shot(p, 'fixes-deadly');
  for (let k = 0; k < 3 && await sayText(p); k++) await closeSay(p);

  // ── 선생님 결정: 굶주리면 목숨이 0까지 줄어 쓰러짐 (1칸에서 멈추지 않음)
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; H.hunger.delay = 0; H.hunger.every = 1.5; H.hunger.loss = 2; H.hunger.warn = ''; H.thirst.delay = 999; H.needGap = 1; });
  let over = false;
  for (let i = 0; i < 40 && !over; i++) {
    await wait(p, 500);
    over = await p.isVisible('#screen-over');
    if (!over && await sayText(p) && !(await p.evaluate(() => document.getElementById('say').classList.contains('toast')))) await closeSay(p);
  }
  c.ok(over && await p.evaluate(() => document.getElementById('screen-card').classList.contains('fainted')), '굶주림으로 목숨이 0이 되면 쓰러지고 실패 창');
  await shot(p, 'fixes-starve');
  await p.click(await p.isVisible('#btn-retry') ? '#btn-retry' : '#btn-retry-island'); await wait(p, 900);   // 첫 카드 전이면 '섬 처음부터'만 있음
  c.ok(!(await p.isVisible('#screen-over')), '실패 창에서 다시 하기가 눌림');

  // ── 계약 전 오두막 옆 밭은 잡초밭 (곡식 이삭 노란 점이 없음)
  await start(p, null, () => { const H = FIGHT.hobbes; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; });
  await p.evaluate(() => RPG.warp(7, 5, 'up')); await wait(p, 400);
  await shot(p, 'fixes-weeds');
  const gold = await p.evaluate(() => { const c = document.getElementById('scene-rpg'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0xf2 && d[i + 1] === 0xd1 && d[i + 2] === 0x4b) n++; return n; });
  c.ok(gold === 0, `계약 전 밭에 곡식 이삭 없음 (노란 이삭 점 ${gold}개)`);

  // ── 9 섬 결과 글, 받침 맞추기
  const t = await p.evaluate(() => FIGHT.hobbes.log.read.hunger);
  c.ok(/굶주리거나 목말랐지/.test(t), '섬 결과: "굶주리거나 목말랐지"');
  c.ok(await p.evaluate(() => !/칼(로|을|에)/.test(JSON.stringify(FIGHT.hobbes))), 'FIGHT.hobbes 글에 "칼로·칼을" 없음');
  c.end(errs, b);
})();
