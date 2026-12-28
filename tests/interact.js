// 상호작용이 이야기와 어긋나는 곳 찾기: 연못을 막는 사람, 도둑·습격자가 나타나는 자리, 쫓기며 자기, 새로 고침, 밤의 주민
// 쓰는 법: node tests/interact.js [pond|dawn|far|foes|sleep|retry|reload|night]   (이름을 안 쓰면 전부 동시에. 약 1분)
const { open, startHobbes, sayText } = require('./lib');
const { jump } = require('./free-lib');
const only = process.argv.slice(2), rows = [];
const put = (ok, what, got) => rows.push([ok, what, got]);
const QUIET = () => { const H = FIGHT.hobbes; H.wary.first = 9999; H.brawl.first = 9999; H.home.first = 9999; H.hunger.delay = H.thirst.delay = 9999; };
async function page(day, index = 1) {
  const o = await open(); const p = o.p;
  await p.addInitScript(() => { window.__t = []; setInterval(() => { const s = document.getElementById('say'); if (!s || s.classList.contains('hidden')) { window.__l = ''; return; } const t = s.textContent; if (window.__l !== t) { window.__l = t; window.__t.push(t.replace('▼ 눌러서 계속', '')); } }, 60); });
  await startHobbes(p); if (index) await jump(p, index, day); await p.evaluate(QUIET); await p.waitForTimeout(500); await close(p); return o;
}
const close = async p => { for (let i = 0; i < 6; i++) { const on = await p.evaluate(() => RPG.frozen()); if (!on) return; await p.waitForTimeout(550); await p.keyboard.press('x'); await p.waitForTimeout(150); } };
const D = p => p.evaluate(() => RPG.debug());
const said = async (p, ms = 0) => { if (ms) await p.waitForTimeout(ms); return p.evaluate(() => { const t = window.__t.join(' / '); window.__t = []; return t; }); };
// 연못(바다 아님) 둘레에서 물을 바라볼 수 있는 풀밭 칸 모두
const shore = p => p.evaluate(() => { const m = RPG.debugMap(), R = m.rows, seen = new Set(), q = []; const w = R[0].length, h = R.length;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((!x || !y || x === w - 1 || y === h - 1) && R[y][x] === 'w') { seen.add(x + ',' + y); q.push([x, y]); }
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = X + ',' + Y; if (X < 0 || Y < 0 || X >= w || Y >= h || seen.has(k) || R[Y][X] !== 'w') continue; seen.add(k); q.push([X, Y]); } }
  const out = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (R[y][x] === 'w' && !seen.has(x + ',' + y)) for (const [a, b, dir] of [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']]) if (/[gp.f]/.test(R[y + b][x + a])) out.push([x + a + m.x0, y + b + m.y0, dir]); return out; });
const C = {
  // 2일째 낮: 연못 둘레 모든 자리에서 물을 마셔 본다
  async pond() {
    const { b, p } = await page(2); await p.evaluate(() => RPG.warp(2, 5, 'down')); await p.waitForTimeout(500);
    const d = await D(p), S = await shore(p); put(!!d.claim, '2일째: 연못을 막는 사람이 있음', JSON.stringify(d.claim));
    const free = [], log = []; let quiet = 0;
    for (const s of S) { await said(p); const t0 = await p.evaluate(() => RPG.debug().thirst); await p.evaluate(s => RPG.warp(...s), s); await p.waitForTimeout(180); const lab = await p.textContent('#act-label'); if (!/마시/.test(lab)) { await close(p); continue; }
      await p.keyboard.press('x'); await p.waitForTimeout(250);
      // 같은 글이 이미 떠 있으면 '새 글'로는 안 잡히므로, 누른 직후 화면에 글이 보이는지로 판단한다
      const seen = await p.evaluate(() => { const e = document.getElementById('say'), r = e.getBoundingClientRect(); return !e.classList.contains('hidden') && r.width > 0 && r.bottom > 0 && r.top < innerHeight ? e.textContent.replace('▼ 눌러서 계속', '') : ''; }); log.push([s.join(','), seen.slice(0, 40)]);
      const t = await said(p, 900), e = await D(p);
      if (/꿀꺽/.test(t)) free.push([s[0], s[1], +Math.hypot(e.claim ? e.folk.find(f => f[0] === e.claim[0])[1] - s[0] : 99, e.claim ? e.folk.find(f => f[0] === e.claim[0])[2] - s[1] : 99).toFixed(1)]); else if (!seen) quiet++; await close(p); await p.evaluate(() => RPG.warp(2, 5, 'down')); await p.waitForTimeout(120); }
    put(!free.length, `연못 둘레 ${S.length}자리 가운데 아무도 안 막고 마신 자리`, free.length + '곳 ' + JSON.stringify(free.slice(0, 6)) + ' (x, y, 막는 사람까지 칸)');
    put(!quiet, '물 마시기를 눌렀는데 화면에 아무 글도 없는 자리', quiet + '곳'); if (process.env.QA_DEBUG) console.log(log.map(x => '    ' + x.join(' → ')).join('\n'));
    await b.close();
  },
  // 연못 옆에서 아침을 맞으면 / 막는 사람에게 말 걸기 / 연달아 누르기 / 밤에 마시기
  async dawn() {
    const { b, p } = await page(1); const s = (await shore(p))[0]; await p.evaluate(s => RPG.warp(...s), s); await p.evaluate(() => RPG.nextDay());
    await p.waitForTimeout(700); await close(p); await said(p); await p.evaluate(s => RPG.warp(...s), s); await p.waitForTimeout(250); await p.keyboard.press('x'); let t = await said(p, 1300);
    put(!/꿀꺽/.test(t), '연못 옆에서 2일째 아침을 맞고 바로 마시기', t.slice(0, 60) || '(막힘)');
    let sec = 0; for (; sec < 25; sec++) { await close(p); const d = await D(p); if (d.claim && Math.hypot(d.folk.find(f => f[0] === d.claim[0])[1] - d.claim[1][0], d.folk.find(f => f[0] === d.claim[0])[2] - d.claim[1][1]) < 0.6) break; await p.waitForTimeout(1000); }
    put(sec < 3, '막는 사람이 연못에 도착하기까지', sec + '초');
    let d = await D(p); await close(p); await p.waitForTimeout(3500); await said(p);
    await p.evaluate(c => RPG.warp(c[1][0] + 1.2, c[1][1], 'left'), d.claim); await p.waitForTimeout(300); const near = (await D(p)).near; await close(p); await said(p); await p.evaluate(() => RPG.talk()); t = await said(p, 500);
    put(/연못|물/.test(t), '막는 사람에게 말 걸기', `[${near}] ` + t.slice(0, 90)); await close(p);
    await p.evaluate(() => RPG.skipClock(RPG.debug().day.left + 1)); await p.waitForTimeout(700); await close(p); await said(p); await p.evaluate(s => RPG.warp(...s), s); await p.waitForTimeout(250); await p.keyboard.press('x'); t = await said(p, 1300); put(/꿀꺽/.test(t), '밤에 몰래 마시기 (되어야 함)', t.slice(0, 50));
    await b.close();
  },
  // 도둑·밤 습격자가 나타나는 자리와 도착까지 걸리는 시간
  async foes() {
    const { b, p } = await page(3, 2); const m = await p.evaluate(() => { const m = RPG.debugMap(); return { x0: m.x0, y0: m.y0, rows: m.rows }; }), tile = (x, y) => (m.rows[Math.round(y) - m.y0] || '')[Math.round(x) - m.x0] || '밖';
    await p.evaluate(() => { FIGHT.hobbes.home.every = [0, 0.1]; FIGHT.hobbes.calm = 0; RPG.warp(-8, 12, 'down'); RPG.hurryHome(0); });
    const T = []; let cur = null; const t0 = Date.now();
    while (Date.now() - t0 < 42000 && T.length < 3) { await p.waitForTimeout(200); await close(p); const d = await D(p); if (d.home === 'come' && !cur) cur = { x: d.hx, y: d.hy, t: Date.now() }; if (cur && d.home === 'steal') { T.push([tile(cur.x, cur.y), Math.round(cur.x), Math.round(cur.y), Math.round((Date.now() - cur.t) / 1000), +Math.hypot(d.hx - 2, d.hy - 4).toFixed(1)]); cur = null; while ((await D(p)).home && Date.now() - t0 < 42000) { await p.waitForTimeout(200); await close(p); } } }
    put(T.every(x => x[4] < 1.5), '도둑이 오두막 문 앞에서 훔침', JSON.stringify(T) + ' (땅, x, y, 도착까지 초, 문까지 칸)');
    const R = await p.evaluate(() => { const m = RPG.debugMap(), t = (x, y) => (m.rows[y - m.y0] || '')[x - m.x0] || '밖'; let n = 0, bad = 0; m.rows.forEach((r, j) => [...r].forEach((ch, i) => { if (!/[gps]/.test(ch)) return; n++; const x = i + m.x0; if (/[wtTbr밖]/.test(t(x + (x > 4 ? -1 : 1) * 6, j + m.y0))) bad++; })); return [n, bad]; });
    put(!R[1], '밤 습격자가 나타나는 자리(내 옆 6칸)가 물·나무·지붕인 경우', `걸을 수 있는 ${R[0]}칸 중 ${R[1]}칸 (${Math.round(R[1] / R[0] * 100)}%)`);
    await b.close();
  },
  // 목숨을 노리는 습격자가 쫓아오는데 자기 (4일째 밤)
  async sleep() {
    const { b, p } = await page(4, 3); await p.evaluate(() => { const H = FIGHT.hobbes; H.brawl.every = H.home.every = [9999, 9999]; H.calm = 0.01; RPG.warp(2, 6, 'down'); }); put(true, '낮에 오두막 문 앞의 행동 버튼', await p.evaluate(() => { RPG.warp(2, 4.2, 'up'); return new Promise(r => setTimeout(() => r(document.getElementById('act-label').textContent), 300)); }));
    await p.evaluate(() => { RPG.warp(2, 6, 'down'); RPG.skipClock(RPG.debug().day.left + 0.2); }); let d; const t0 = Date.now(); while (Date.now() - t0 < 25000) { await p.waitForTimeout(100); await close(p); d = await D(p); if (d.raid && d.raid !== 'warn' && Math.hypot(d.rx - d.x, d.ry - d.y) < 4) break; }
    if (!d.raid) put(true, '습격자가 오지 않아 확인 못 함', ''); else { await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await p.waitForTimeout(60); d = await D(p); await p.keyboard.press('x'); await p.waitForTimeout(250); const z = (await D(p)).sleep; put(!z, '목숨을 노리는 습격자가 쫓아오는데 들어가 잘 수 있음', `${Math.hypot(d.rx - d.x, d.ry - d.y).toFixed(1)}칸 앞, 잠듦 ${z}`); }
    await b.close();
  },
  // 막는 사람 건너편 물가에서 물 마시기만 누르기 (20초)
  async far() {
    const { b, p } = await page(2); await p.evaluate(() => RPG.warp(-11, -9, 'down')); await p.waitForTimeout(400); await said(p); let n = 0; const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 20000) { await close(p); if (/마시/.test(await p.textContent('#act-label'))) { await p.keyboard.press('x'); n++; } await p.waitForTimeout(400); const d = await D(p); seen.push(d.folk.find(f => f[0] === d.claim[0]).slice(1).join(',')); }
    const t = await said(p), stuck = seen.slice(-15).every(x => x === seen[seen.length - 1]); put(!(n > 5 && stuck), '건너편에서 마시려 하면 막는 사람이 오거나 까닭을 알려 줌', `${n}번 누름, 글 ${t ? t.split(' / ').length : 0}개, 막는 사람은 (${seen[seen.length - 1]})에 ${stuck ? '걸려 있음' : '움직임'}`);
    await b.close();
  },
  // 2일째에 쓰러진 뒤 '이 장면부터 다시 하기'
  async retry() {
    const { b, p } = await page(2); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(Storage.KEY)); s.snap = { index: 0, gauge: 40, flags: [], choices: [] }; localStorage.setItem(Storage.KEY, JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(1200); await close(p);
    await p.evaluate(() => { const H = FIGHT.hobbes; H.hunger.delay = 0; H.hunger.every = 1; H.hunger.loss = 9; }); await p.waitForSelector('#screen-over:not(.hidden)', { timeout: 9000 }); await p.evaluate(() => { const H = FIGHT.hobbes; H.hunger.every = 90; H.hunger.loss = 0.5; }); await p.waitForTimeout(400); await p.click('#btn-retry'); await p.waitForTimeout(2000); const n = (await D(p)).day.n;
    put(n === 2, "2일째에 쓰러진 뒤 '이 장면부터 다시 하기'는 2일째부터", `${n}일째로 돌아감`); await b.close();
  },
  // 주민을 쓰러뜨린 뒤 새로 고침
  async reload() {
    const { b, p } = await page(2); await p.evaluate(() => RPG.debugStill(60)); let dead = false;
    for (let i = 0; i < 9 && !dead; i++) { const f = await p.evaluate(() => RPG.debug().folk.find(v => v[0] === 'farmer')); if (f) { await p.evaluate(([, x, y]) => RPG.warp(x - 1, y, 'right'), f); await p.waitForTimeout(120); await p.keyboard.press('x'); await p.waitForTimeout(800); await close(p); } dead = (await D(p)).dead.includes('farmer'); }
    const g = (await D(p)).graves; await p.reload(); await p.waitForTimeout(600); await p.click('#btn-start'); await p.waitForTimeout(1500); const d = await D(p);
    put(dead && !d.folk.some(f => f[0] === 'farmer'), '쓰러뜨린 농부가 새로 고침 뒤에도 없음', `죽음 ${dead}, 무덤 ${g} → 새로 고침 뒤 농부 살아 있음: ${d.folk.some(f => f[0] === 'farmer')}, 무덤 ${d.graves}`);
    await b.close();
  },
  // 밤: 주민은 자는가 / 밤에 말 걸면 무슨 말
  async night() {
    const { b, p } = await page(2); await p.evaluate(() => { FIGHT.hobbes.day.raid.after = [99, 99]; RPG.skipClock(RPG.debug().day.left + 0.5); }); await p.waitForTimeout(700); await close(p);
    const a = (await D(p)).folk; await p.waitForTimeout(6000); await close(p); const c = (await D(p)).folk; const mv = c.filter((v, i) => Math.hypot(v[1] - a[i][1], v[2] - a[i][2]) > 0.4).map(v => v[0]);
    put(!mv.length, '밤에 돌아다니는 주민 (❗ 인물·짐승은 잠듦)', `${mv.length}/${c.length}명: ${mv.slice(0, 5)}`);
    const f = c.find(v => v[0] === 'child'); await p.evaluate(([, x, y]) => RPG.warp(x + 1, y, 'left'), f); await p.waitForTimeout(300); await said(p); await p.evaluate(() => RPG.talk()); put(true, '밤에 아이에게 말 걸기', (await said(p, 500)).slice(0, 60));
    await b.close();
  },
};
(async () => {
  const names = only.length ? only : Object.keys(C), q = [...names];
  const run = async () => { while (q.length) { const n = q.shift(); try { await C[n](); } catch (e) { put(false, n + ' 시험이 멈춤', e.message.split('\n')[0]); } } };
  await Promise.all([run(), run(), run()]);
  rows.forEach(([ok, w, g]) => console.log(`  ${ok ? '✅' : '❌'} ${w} → ${g}`));
})();
