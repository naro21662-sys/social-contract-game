// 홉스 섬 여러 경우 검사 (QA): 물·먹기·주머니, 굶주림, 사냥, 주민 싸움, 집 지키기, 잠, 무기 4종, 대화창
// 쓰는 법: node tests/qa-hobbes.js [ipad|iphone] [경우 이름…]   예) node tests/qa-hobbes.js iphone drink weapons
// 사진은 qa/ 폴더에 (보고서용), 말풍선 기록은 화면에 출력. 게임 파일은 건드리지 않고, 시험 중에만 브라우저 안에서 수치를 바꾼다
const { open, sayText, checker, URL } = require('./lib');
const path = require('path'), fs = require('fs');
const QA = process.env.QA_OUT || path.join(__dirname, '..', 'qa');   // 사진 폴더 (QA_OUT 으로 바꿀 수 있음)
 fs.mkdirSync(QA, { recursive: true });
const DEV = { ipad: 'iPad Pro 11 landscape', iphone: 'iPhone 13' };
const dev = DEV[process.argv[2]] ? process.argv[2] : 'ipad';
const only = process.argv.slice(DEV[process.argv[2]] ? 3 : 2);
const snap = (p, name) => p.screenshot({ path: path.join(QA, name + '.png') });
const wait = (p, ms) => p.waitForTimeout(ms);

// 말풍선이 뜰 때마다 (이름, 글)을 기록해 둔다
const LOG_SAY = () => {
  window.__says = [];
  const hook = () => {
    const s = document.getElementById('say'); if (!s) return setTimeout(hook, 200);
    new MutationObserver(() => { if (!s.classList.contains('hidden')) { const t = (s.querySelector('b')?.textContent || '') + ': ' + (s.querySelector('span')?.textContent || ''); if (window.__says[window.__says.length - 1]?.t !== t) window.__says.push({ t, at: Math.round(performance.now()) }); } })
      .observe(s, { attributes: true, childList: true, subtree: true });
  };
  hook();
};
const says = p => p.evaluate(() => window.__says.map(s => s.t));
const clearSays = p => p.evaluate(() => { window.__says = []; });
const closeSay = async p => { if (await sayText(p)) { await wait(p, 550); await p.keyboard.press('x'); await wait(p, 250); } };
const D = p => p.evaluate(() => RPG.debug());

// 시작: (무기 고르기) → 홉스 섬. tweak 는 섬에 들어가기 전에 data 수치를 바꾸는 함수(브라우저 안에서만)
async function start(p, { weapon, tweak } = {}) {
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await wait(p, 500);
  if (await p.isVisible('#input-id')) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await wait(p, 600);
  if (weapon) await p.click(`.me-weapon[data-weapon=${weapon}]`).catch(() => {});
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await wait(p, 300);
  if (tweak) await p.evaluate(tweak);
  await p.click('.island[data-id=hobbes]'); for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); /* 처음 안내는 여러 장 */ await wait(p, 900);
  await closeSay(p);
}
// 지도에서 글자 ch 인 칸 옆의 풀밭(g)을 찾아 그 칸을 바라보게 선다
async function standBy(p, ch, near = [-5, -4]) {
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
  return spot;
}
const act = async p => { await p.keyboard.press('x'); };
const label = p => p.textContent('#act-label');

// 첫 카드(h1): 인물 옆으로 가서 말 걸고 오른쪽 선택, 끝까지 넘김
async function card1(p, side = 'right') {
  // 그날 생존 할 일을 해낸 것으로 치고(시험용), ❗ 인물이 나타나면 지도에서 그 사람을 누른다 (full-run.js 와 같은 방법)
  await p.evaluate(() => window.AppDebug && AppDebug.finishSurvival && AppDebug.finishSurvival());
  for (let i = 0; i < 6; i++) { await wait(p, 600); await closeSay(p); }
  await p.locator('#scene-rpg').scrollIntoViewIfNeeded(); await wait(p, 500);
  const box = await p.locator('#scene-rpg').boundingBox(), d = await D(p);
  await p.mouse.click(box.x + ((2.4 + 0.5) * 16 - d.camX) / d.CW * box.width, box.y + ((4 + 0.8) * 16 - d.camY) / 172 * box.height);
  await p.waitForSelector('#card .choices:not(.hidden)', { timeout: 15000 }); await wait(p, 1200);
  await p.click(`#card .choices [data-side="${side}"]`);   // 버튼 순서가 섞이므로 고르는 쪽(data-side)으로
  await p.waitForSelector('#btn-next:not(.hidden)', { timeout: 20000 });
  for (let i = 0; i < 20; i++) {
    if (await p.isVisible('#screen-over')) return 'over';
    const t = await p.textContent('#btn-next').catch(() => '');
    await p.click('#btn-next').catch(() => {}); await wait(p, 300);
    if (await p.locator('#quote-pop').isVisible()) await p.click('#btn-quote-ok');
    if (/닫기|지도/.test(t)) break;
  }
  await wait(p, 800); await closeSay(p);
  return 'ok';
}

// 조이스틱으로 목표를 쫓아가며, 가까우면 휘두른다 (학생이 실제로 하는 것처럼). where(): 목표 칸 [x, y] 또는 null
async function chase(p, where, reach, ms = 20000, done = s => /잡았어요/.test(s)) {
  const t0 = Date.now(); let swings = 0;
  while (Date.now() - t0 < ms) {
    const s = await sayText(p);
    if (done(s)) { await p.evaluate(() => RPG.stick(0, 0)); return { ok: true, sec: Math.round((Date.now() - t0) / 100) / 10, swings, s }; }
    if (s) { await closeSay(p); continue; }
    const d = await D(p), w = await p.evaluate(where); if (!w) break;
    const dx = w[0] - d.x, dy = w[1] - d.y, dist = Math.hypot(dx, dy);
    if (dist < Math.min(1.2, reach * 0.85)) { await p.evaluate(() => RPG.stick(0, 0)); await act(p); swings++; await wait(p, 300); }
    else { await p.evaluate(([x, y]) => RPG.stick(x, y), [dx / dist, dy / dist]); await wait(p, 100); }
  }
  await p.evaluate(() => RPG.stick(0, 0));
  return { ok: false, sec: Math.round((Date.now() - t0) / 100) / 10, swings };
}

const CASES = {
  // ① 물 마시기 ↔ 식량 주머니 말풍선 (선생님 신고 재현)
  async drink(p, c) {
    // 섬에 들어가 첫 60초 동안은 배고픔이 차지 않으므로(delay) 시험에서만 0으로
    await start(p, { tweak: () => { FIGHT.hobbes.hunger.delay = 0; FIGHT.hobbes.thirst.delay = 0; FIGHT.hobbes.needGap = 1; } });
    // 열매 하나 따서 주머니에 식량 1개 (배고픔은 0)
    await standBy(p, 'b', [0, 0]); console.log('    열매 앞 행동 버튼:', await label(p));
    await act(p); await wait(p, 900); await closeSay(p);
    const rows = [];
    for (const h of [0.3, 0.8, 0.9, 0.95]) {
      await clearSays(p);
      await p.evaluate(h => { RPG.addHunger(-1); }, h);   // (addHunger 는 더하기만 함: 아래에서 차이만큼 더한다)
      const cur = (await D(p)).hunger; await p.evaluate(x => RPG.addHunger(x), Math.max(0, h - cur));
      await wait(p, 400); await closeSay(p);
      await standBy(p, 'w');
      const before = await D(p);
      await act(p); await wait(p, 1500);   // 마시는 모습을 먼저 보여 주고 약 1초 뒤 말풍선
      const first = await sayText(p);
      if (h === 0.95) await snap(p, `${dev}-01-drink-bubble`);
      await closeSay(p);
      await wait(p, 4000);   // 물 말풍선을 닫고 4초 동안 무엇이 이어서 뜨는지
      const after = await D(p), all = await says(p);
      if (h === 0.95 && all.some(t => /식량/.test(t))) await snap(p, `${dev}-02-pouch-after-drink`);
      await closeSay(p);
      rows.push({ 배고픔: +before.hunger.toFixed(2), 첫말풍선: first.slice(0, 18), 이어서: all.slice(all.findIndex(t => /연못물/.test(t)) + 1).map(t => t.slice(0, 30)).join(' / ') || '-', 배고픔후: +after.hunger.toFixed(2) });
    }
    console.table(rows);
    c.ok(rows.every(r => /연못물/.test(r.첫말풍선)), '물을 마시면 먼저 "연못물을 마셨어요" 말풍선');
    // 물 마신 뒤 식량 말풍선이 뜨더라도 '나'가 아니라 '🧺 식량 주머니'가 말해야 헷갈리지 않는다
    const mixed = rows.filter(r => /식량/.test(r.이어서) && !/^🧺/.test(r.이어서));
    c.ok(mixed.length === 0, `물 마신 뒤 '나'의 식량 말풍선이 뜨지 않음 (뜬 경우: 배고픔 ${mixed.map(r => r.배고픔).join(', ') || '없음'})`);
  },

  // ② 아무것도 안 먹고 안 마시기 → 굶주림·목마름으로 쓰러짐 (시험에서만 막대가 빨리 차게)
  async starve(p, c) {
    await start(p, { tweak: () => { const H = FIGHT.hobbes; H.hunger.delay = 0; H.hunger.every = 6; H.thirst.delay = 0; H.thirst.every = 7; H.needGap = 1; H.wary.first = 999; H.brawl.first = 999; H.home.first = 999; } });
    await p.evaluate(() => RPG.warp(-3, 6, 'down'));
    let shotWarn = false, t0 = Date.now(), over = false;
    while (Date.now() - t0 < 150000) {
      await wait(p, 400);
      const s = await sayText(p);
      if (s && /꼬르륵|목이 타/.test(s) && !shotWarn) { await snap(p, `${dev}-03-hunger-warn`); shotWarn = true; }
      if (s) await closeSay(p);
      if (await p.isVisible('#screen-over')) { over = true; break; }
    }
    await wait(p, 300); await snap(p, `${dev}-04-starve-over`);
    const all = await says(p);
    console.log('    말풍선 순서:'); all.forEach(t => console.log('     ·', t.slice(0, 70)));
    console.log('    끝 창 글:', (await p.textContent('#screen-over')).replace(/\s+/g, ' ').slice(0, 160));
    c.ok(over, '굶주림·목마름만으로 목숨이 다하면 끝 창이 뜸');
    c.ok(all.some(t => /배가 고파 힘이/.test(t)) && all.some(t => /목이 말라/.test(t)), '배고픔·목마름 말풍선이 모두 나옴');
  },

  // ③ 사냥: 토끼·사슴·멧돼지
  async hunt(p, c) {
    await start(p, { tweak: () => { FIGHT.hobbes.hunt.max = 99; FIGHT.hobbes.wary.first = 999; FIGHT.hobbes.brawl.first = 999; FIGHT.hobbes.home.first = 999; } });
    const got = {};
    for (const kind of ['deer', 'rabbit', 'boar']) {   // 사슴 찾기가 오래 걸려 밤이 되면 동물이 굴로 들어가므로 사슴 먼저
      await clearSays(p);
      if (kind === 'deer') {   // 사슴 위치는 debug()에 없어, 처음 자리를 네 방향에서 가로지르며 휘두른다
        for (let k = 0; k < 4 && !got.deer; k++) for (const [ux, uy, dir] of [[1, 0, 'right'], [-1, 0, 'left'], [0, 1, 'down'], [0, -1, 'up']]) {
          if (got.deer) break;
          const at = await p.evaluate(k => RPG.debugMap().animals.filter(a => a[0] === 'deer')[k][1], k);   // debugMap 의 자리는 이미 섬 넓히기가 적용된 칸
          await p.evaluate(([x, y, d]) => RPG.warp(x, y, d), [at[0] - ux * 4, at[1] - uy * 4, dir]);
          await p.evaluate(([x, y]) => RPG.stick(x, y), [ux, uy]);
          for (let j = 0; j < 12; j++) { await wait(p, 250); await act(p); const s = await sayText(p); if (/사슴을 잡았어요/.test(s)) { got.deer = s; await p.evaluate(() => RPG.stick(0, 0)); await snap(p, `${dev}-05-hunt-deer`); break; } if (s) { await closeSay(p); await p.evaluate(([x, y]) => RPG.stick(x, y), [ux, uy]); } }
          await p.evaluate(() => RPG.stick(0, 0)); await closeSay(p);
        }
      }
      for (let i = 0; i < 14 && !got[kind]; i++) {
        // 동물 위치: 토끼·멧돼지는 debug, 사슴은 처음 자리(debugMap)
        const pos = await p.evaluate(k => { const d = RPG.debug(); if (k === 'rabbit' && d.rabbits.length) return d.rabbits[0]; if (k === 'boar') { const b = d.boars.find(b => !b[4]); return b && [b[0], b[1]]; } const a = RPG.debugMap().animals.filter(a => a[0] === k)[1]; return a && [Math.round(4.5 + (a[1][0] - 4.5) * 1.6), Math.round(3.5 + (a[1][1] - 3.5) * 1.6)]; }, kind);
        if (!pos) break;
        // 사슴은 돌아다니므로 처음 자리 둘레를 훑는다 (가까이 1.3칸 안이면 저절로 돌아서서 휘두름)
        const off = kind === 'deer' ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, -1], [2, 1], [-1, 2], [1, -2], [-2, 1], [2, -1], [0, 2], [0, -2], [-3, 0], [3, 0]][i] : [-1, 0];
        await p.evaluate(([x, y]) => RPG.warp(x, y, 'right'), [pos[0] + off[0], pos[1] + off[1]]); await wait(p, 120);
        await act(p); await wait(p, 650);
        const s = await sayText(p);
        const hit = (await says(p)).find(t => t.includes('잡았어요') && t.includes({ rabbit: '토끼', deer: '사슴', boar: '멧돼지' }[kind]));   // 앞 동물의 말풍선과 헷갈리지 않게 이름까지, 화면 대신 기록으로
        if (hit) { got[kind] = hit;
          await snap(p, `${dev}-05-hunt-${kind}`); }
        await closeSay(p);
      }
      console.log('   ', kind, '→', got[kind] ? got[kind].slice(0, 50) : '잡지 못함', '| 말풍선:', (await says(p)).map(t => t.slice(0, 25)).join(' / '));
      c.ok(!!got[kind], kind + ' 사냥');
    }
  },

  // ④ 맞서는 주민(나무꾼)과 싸워 쓰러뜨리기 + 반격 받기
  async folk(p, c) {
    await start(p, { tweak: () => { FIGHT.hobbes.wary.first = 999; FIGHT.hobbes.brawl.first = 999; FIGHT.hobbes.home.first = 999; } });
    let dead = false, shot1 = false;
    for (let i = 0; i < 25 && !dead; i++) {
      const f = (await D(p)).folk.find(v => v[0] === 'woodcutter'); if (!f) break;
      await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [f[1], f[2]]); await wait(p, 150);
      await act(p); await wait(p, 800);
      if (!shot1 && /반격/.test(await sayText(p))) { await snap(p, `${dev}-06-folk-counter`); shot1 = true; }
      await closeSay(p);
      dead = (await D(p)).dead.includes('woodcutter');
    }
    await wait(p, 600); const s = await sayText(p); if (s) await snap(p, `${dev}-07-folk-dead`);
    console.log('    말풍선:'); (await says(p)).forEach(t => console.log('     ·', t.slice(0, 80)));
    c.ok(dead, '나무꾼이 끝까지 맞서다 쓰러짐(무덤)');
  },

  // ⑤ 집 지키기: 도둑이 오면 막기 / 그대로 두면 털림 (주머니에 식량이 있을 때)
  async home(p, c) {
    await start(p, { tweak: () => { const H = FIGHT.hobbes; H.home.first = 4; H.home.every = [6, 8]; H.wary.first = 999; H.brawl.first = 999; H.calm = 1; } });
    await card1(p);
    await p.evaluate(() => RPG.warp(-4, 6, 'down'));
    let d = null;
    for (let i = 0; i < 40; i++) { await wait(p, 400); await closeSay(p); d = await D(p); if (d.home) break; }
    c.ok(!!(d && d.home), '오두막 도둑이 나타남');
    await snap(p, `${dev}-08-home-thief-warn`);
    // 막기: 도둑 옆으로 가서 휘두름
    let repelled = false;
    for (let i = 0; i < 15 && !repelled; i++) {
      d = await D(p); if (!d.home) break;
      await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), [d.hx, d.hy]); await wait(p, 100);
      await act(p); await wait(p, 600);
      const s = await sayText(p);
      if (process.env.QA_DEBUG) console.log('    ', i, d.home, d.hx.toFixed(1), d.hy.toFixed(1), '→', s.slice(0, 40));
      if (/쫓아냈어요/.test(s)) repelled = true;
      await closeSay(p);
    }
    c.ok(repelled, '도둑을 쫓아냄');
    // 털리기: 열매 하나(주머니 1) 따고, 멀리서 기다림
    await standBy(p, 'b', [0, 0]); await act(p); await wait(p, 900); await closeSay(p);
    await p.evaluate(() => RPG.warp(-14, 12, 'down')); await clearSays(p);
    let stolen = '';
    for (let i = 0; i < 120 && !stolen; i++) { await wait(p, 400); const s = (await says(p)).find(t => /털어|빼앗겼/.test(t)) || ''; if (s) { stolen = s; await snap(p, `${dev}-09-home-stolen`); } await closeSay(p); }
    console.log('    털림 말풍선:', stolen.slice(0, 90));
    c.ok(!!stolen, '그대로 두면 오두막을 털림');
  },

  // ⑥ 밤에 오두막에서 자기 (안에서 자는 장면 사진)
  async sleep(p, c) {
    await start(p);
    await card1(p);
    // 밤까지 시간 넘기기 (남은 낮 시간 + 1초). 밤이 되며 뜨는 '오늘을 돌아보며' 등 대화창은 닫는다
    await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1)); for (let i = 0; i < 4; i++) { await wait(p, 700); await closeSay(p); }
    await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await wait(p, 400);
    console.log('    문 앞 행동 버튼:', await label(p));
    await clearSays(p); await act(p); await wait(p, 2300); await snap(p, `${dev}-10-sleep-room`);
    await wait(p, 5000); const s = (await says(p)).join(' / '); await snap(p, `${dev}-11-sleep-morning`);
    console.log('    아침 말풍선:', s.slice(0, 90));
    c.ok(/아침|눈을 붙|자는 사이|푹 잤/.test(s), '자고 나면 아침 말풍선');
  },

  // ⑦ 무기 4종: 허공에 5번 + 토끼에게 휘두르기
  async weapons(p, c) {
    const rates = {}, chaseRes = {};
    for (const w of ['sword', 'dagger', 'spear', 'club']) {
      await start(p, { weapon: w, tweak: () => { FIGHT.hobbes.wary.first = 999; FIGHT.hobbes.brawl.first = 999; FIGHT.hobbes.home.first = 999; } });
      await p.evaluate(() => RPG.warp(-3, 6, 'right'));
      for (let i = 0; i < 5; i++) { await act(p); await wait(p, i === 2 ? 0 : 380); if (i === 2) { await wait(p, 120); await snap(p, `${dev}-12-weapon-${w}`); await wait(p, 260); } }
      // 토끼 옆 1칸에 서서 한 번 휘두르기를 10번 (사냥 횟수 제한 3번이 있어 잡으면 섬을 새로 시작)
      let hit = 0, tries = 0, hurt = 0;
      for (let i = 0; i < 10; i++) {
        const r = (await D(p)).rabbits[0]; if (!r) break;
        await p.evaluate(([x, y]) => RPG.warp(x - 1, y, 'right'), r); await wait(p, 100);
        await act(p); tries++; await wait(p, 700);
        const s = await sayText(p);
        if (/잡았어요/.test(s)) hit++; if (/충분히 사냥/.test(s)) break;
        await closeSay(p); await wait(p, 300);
      }
      // 쫓아가서 잡기 (가장 가까운 토끼 쪽으로 조이스틱, 20초 안)
      const reach = { sword: 1.45, dagger: 1.2, spear: 2.2, club: 1.3 }[w];
      await start(p, { weapon: w, tweak: () => { FIGHT.hobbes.wary.first = 999; FIGHT.hobbes.brawl.first = 999; FIGHT.hobbes.home.first = 999; } });
      const r1 = (await D(p)).rabbits[1]; await p.evaluate(([x, y]) => RPG.warp(x - 4, y, 'right'), r1);
      const ch = await chase(p, () => { const d = RPG.debug(); return d.rabbits.sort((a, b) => Math.hypot(a[0] - d.x, a[1] - d.y) - Math.hypot(b[0] - d.x, b[1] - d.y))[0]; }, reach);
      chaseRes[w] = ch.ok ? `${ch.sec}초·${ch.swings}번 휘둘러 잡음` : `20초 동안 못 잡음(${ch.swings}번 휘두름)`;
      console.log('   ', w, `토끼 옆 1칸에서 ${tries}번 중 ${hit}번 잡음 / 쫓아가기: ${chaseRes[w]}`);
      rates[w] = hit / Math.max(1, tries);
      c.ok(ch.ok, w + ' 로 토끼를 쫓아가 잡음');
    }
    console.log('    토끼 사냥 성공률:', JSON.stringify(rates)); console.table(chaseRes);
  },

  // ⑨ 선택으로 목숨을 모두 잃은 뒤 '이 장면부터 다시 하기' (시험에서만 처음 목숨을 1칸으로)
  async retry(p, c) {
    await start(p, { tweak: () => { CARDS.hobbes.gauge.start = 95; } });
    const r = await card1(p, 'right');
    await wait(p, 2600); await snap(p, `${dev}-14-over-panel`);
    c.ok(await p.isVisible('#screen-over'), '목숨을 모두 잃으면 실패 창');
    console.log('    실패 창:', (await p.textContent('#screen-over')).replace(/\s+/g, ' ').slice(0, 200));
    await p.click('#btn-retry'); await wait(p, 1500);
    const ok = await p.isVisible('#card .choices:not(.hidden)') || await p.isVisible('#dpad:not(.hidden)');
    c.ok(ok, '"이 장면부터 다시 하기"로 다시 고를 수 있음');
  },

  // ⑧ 대화창이 떠 있는 동안 조작이 막히는지, 여러 방법으로 닫히는지
  async dialog(p, c) {
    // 물 마시기 같은 일상 알림은 세상을 멈추지 않는 toast 로 바뀜 → 대화창으로 남은 '오두막이 위험해요' 안내로 확인한다
    const openSay = async () => {
      await start(p, { tweak: () => { const H = FIGHT.hobbes; H.home.first = 2; H.wary.first = 999; H.brawl.first = 999; H.calm = 0; } });
      for (let i = 0; i < 40 && !(await p.evaluate(() => RPG.frozen())); i++) await wait(p, 250);
      return p.evaluate(() => { const e = document.getElementById('say'); return RPG.frozen() && !e.classList.contains('hidden') && !e.classList.contains('toast'); });
    };
    const tryClose = async (how) => {
      const opened = await openSay(); await wait(p, 600);
      const d0 = await D(p);
      // 막힘 확인: 방향 누르기·행동 버튼
      await p.keyboard.down('ArrowDown'); await wait(p, 500); await p.keyboard.up('ArrowDown');
      const d1 = await D(p);
      const moved = Math.abs(d1.x - d0.x) + Math.abs(d1.y - d0.y) > 0.01;
      if (how === 'tap-map') { const b = await p.locator('#scene-rpg').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
      else if (how === 'tap-bubble') await p.click('#say');
      else if (how === 'btn') await p.dispatchEvent('#btn-fight', 'pointerdown');
      else await p.keyboard.press('Enter');
      await wait(p, 300);
      const closed = !(await sayText(p)) && !(await p.evaluate(() => RPG.frozen()));
      const d2 = await D(p);
      return { how, opened, moved, closed, frozenAfter: await p.evaluate(() => RPG.frozen()), busy: d2.act };
    };
    const rows = [];
    for (const how of ['tap-map', 'tap-bubble', 'btn', 'enter']) { rows.push(await tryClose(how)); }
    console.table(rows);
    c.ok(rows.every(r => r.opened && !r.moved), '대화창이 떠 있는 동안 움직이지 않음');
    c.ok(rows.every(r => r.closed), '화면 누르기·말풍선 누르기·행동 버튼·엔터로 모두 닫힘');
    await openSay(); await snap(p, `${dev}-13-dialog-open`);
  },
};

(async () => {
  const names = only.length ? only : Object.keys(CASES);
  let fail = 0;
  for (const n of names) {
    console.log(`── [${dev}] ${n}`);
    const { b, p, errs } = await open(DEV[dev]);
    await p.addInitScript(LOG_SAY);
    const c = checker(`${dev} ${n}`);
    try { await CASES[n](p, c); } catch (e) { console.log('  ❌ 멈춤:', e.message.split('\n')[0]); await snap(p, `${dev}-stuck-${n}`).catch(() => {}); c.ok(false, '시험이 끝까지 가지 못함'); }
    c.end(errs, b); if (process.exitCode) fail = 1;
  }
  process.exitCode = fail;
})();
