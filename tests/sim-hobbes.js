// 홉스 섬 모의 플레이(시뮬레이션): 학생 한 명이 처음부터 섬 결과까지 혼자 해 보고, 어디에 시간이 드는지 잰다
// 쓰는 법: node tests/sim-hobbes.js [ipad|iphone] [r|l|mix] [sleep|stay]
//   r = 늘 홉스다운 쪽, l = 늘 반대쪽, mix = 섞어서, rlrlrlllrlrr = 카드마다 차례로 / sleep = 밤에 오두막에서 잠, stay = 밤을 버팀
// 이 학생은 '길을 다 아는 학생'이다(연못·덤불·인물 자리를 안다). 처음 하는 학생은 이보다 오래 걸린다
// 결과: 화면에 시간 표, tests/out/sim-*.json 에 자세한 기록, tests/out/sim-*.png 장면
const { open, checker, URL, OUT } = require('./lib');
const { jump } = require('./free-lib');
const path = require('path'), fs = require('fs');
const DEV = { ipad: 'iPad Pro 11 landscape', iphone: 'iPhone 13' }[process.argv[2]] || 'iPad Pro 11 landscape';
const SIDE = process.argv[3] || 'r', NIGHT = process.argv[4] || 'sleep';
const PEACE = !!process.env.PEACE;   // PEACE=1: 싸우지 않는 학생 (연못은 밤에 몰래)
const DAY5 = !!process.env.DAY5;     // DAY5=1: 5일째만 떼어 해 본다 (약 3분)
const READ = +process.env.READ || 8;   // READ=80 이면 읽는 시간을 줄여 '멈춤'만 빨리 찾는다. 1초에 읽는 글자 수 (고등학생 쉬운 글 묵독)
const LIMIT = (process.env.DAY5 ? 6 : 45) * 60 * 1000;   // 45분이 넘으면 멈춤
const tag = `${process.argv[2] || 'ipad'}-${SIDE}-${NIGHT}` + (process.env.SIM_TAG ? '-' + process.env.SIM_TAG : '');   // 여러 판을 동시에 돌릴 때 기록이 섞이지 않게
const readMs = t => 700 + Math.round((t || '').replace(/\s+/g, '').length / READ * 1000);

(async () => {
  const { b, p, errs } = await open(DEV); const c = checker('홉스 섬 모의 플레이 ' + tag);
  // 0.5초마다 지금 상태를 한 칸씩 기록 (브라우저 안에서, 시험 코드가 바쁠 때도 빠짐없이)
  await p.addInitScript(() => {
    window.__sim = { says: [], ticks: [], bans: [], wrong: [] };
    const vis = id => { const e = document.getElementById(id); return !!(e && !e.classList.contains('hidden') && e.offsetParent !== null); };
    setInterval(() => {
      if (!window.RPG || !window.RPG.debug) return;
      let d; try { d = RPG.debug(); } catch (e) { return; }
      const s = document.getElementById('say'), sayOn = s && !s.classList.contains('hidden');
      const toast = sayOn && s.classList.contains('toast');
      const card = vis('card') && (vis('btn-next') || !!document.querySelector('#card .choices:not(.hidden)'));
      const over = vis('screen-over') || document.getElementById('screen-card')?.classList.contains('fainted');
      const left = window.AppDebug ? AppDebug.survivalLeft() : [];
      let st;
      if (over) st = 'over';
      else if (vis('quote-pop') || vis('chain') || card) st = 'card';
      else if (sayOn && !toast) st = 'dialog';
      else if (d.sleep) st = 'sleep';
      else if (d.mode !== 'explore' && d.mode !== 'approach') st = 'scene';   // 선택 뒤 짧은 장면 등
      else if (d.day && d.day.night) st = 'night';
      else if (d.path > 0 || d.mode === 'approach') st = 'walk';
      else if (left.length || d.tgt || d.task) st = 'task';
      else st = 'idle';   // 낮인데 할 일도 ❗ 인물도 없음 = 그냥 기다림
      // 화면 위 띠: 할 일(⬜)이 남았는데 '다 만났어요·밤이 지나면'이라고 하면 틀린 글 (QA N9)
      const bn = vis('seek') ? document.getElementById('seek').innerText.replace(/\s+/g, ' ') : '';
      if (bn && bn !== window.__sim.bans[window.__sim.bans.length - 1]) { window.__sim.bans.push(bn); if (/⬜/.test(bn) && /다 만났어요|밤이 지나면/.test(bn)) window.__sim.wrong.push((d.day ? d.day.n : 0) + '일째: ' + bn.slice(0, 160)); }
      window.__sim.ticks.push([Math.round(performance.now()), st, d.day ? d.day.n : 0]);
    }, 500);
    const hook = () => {
      const s = document.getElementById('say'); if (!s) return setTimeout(hook, 200);
      new MutationObserver(() => { if (!s.classList.contains('hidden')) { const t = (s.querySelector('b')?.textContent || '') + ': ' + (s.querySelector('span')?.textContent || ''); const L = window.__sim.says; if (!L.length || L[L.length - 1].t !== t) L.push({ t, at: Math.round(performance.now()), toast: s.classList.contains('toast') }); } })
        .observe(s, { attributes: true, childList: true, subtree: true });
    };
    hook();
  });
  const wait = ms => p.waitForTimeout(ms);
  const D = () => p.evaluate(() => RPG.debug());
  const vis = sel => p.isVisible(sel).catch(() => false);
  const sayText = () => p.evaluate(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') || s.classList.contains('toast') ? '' : s.textContent.replace('▼ 눌러서 계속', ''); });
  const log = [], note = m => { const t = Math.round((Date.now() - T0) / 1000); log.push(`${String(Math.floor(t / 60)).padStart(2)}:${String(t % 60).padStart(2, '0')} ${m}`); console.log('  ' + log[log.length - 1]); };
  let choice = 0, deaths = 0, lastTask = '', taskAt = 0; const stuck = [], covered = [];

  // ── 시작
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await wait(500);
  if (await vis('#input-id')) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await wait(600);
  if (await vis('#btn-me-ok')) { await wait(4000); await p.click('#btn-me-ok'); }   // 캐릭터 고르기 4초
  await wait(300);
  await p.click('.island[data-id=hobbes]'); await wait(500);
  let T0 = Date.now();
  // 처음 안내는 여러 장: 지금 보이는 장의 글(innerText)만 읽고 넘긴다
  for (let k = 0; k < 6 && await vis('#btn-intro'); k++) { await wait(readMs(await p.innerText('#intro'))); await p.click('#btn-intro'); }
  note('섬에 들어옴 (처음 안내를 읽음)');
  if (DAY5) { await jump(p, 4, 5, ['hope']); choice = 4; T0 = Date.now(); }

  // ── 읽고 넘기기
  async function handleSay() {
    const t = await sayText(); if (!t) return false;
    await wait(readMs(t)); await p.keyboard.press('x'); await wait(250); return true;
  }
  async function handleCard() {
    if (await vis('#screen-over')) {
      deaths++; note('💀 쓰러짐 → 이 장면부터 다시'); await p.screenshot({ path: path.join(OUT, `sim-${tag}-over.png`) });
      await wait(readMs(await p.textContent('#screen-over'))); await p.click('#btn-retry'); await wait(1500); return true;
    }
    if (await vis('#quote-pop')) { await wait(readMs(await p.textContent('#quote-pop'))); await p.click('#btn-quote-ok'); await wait(300); return true; }
    if (await vis('#chain')) {
      // 🧩 생각 잇기: 학생은 한 번 틀린다고 치고(잠깐 고민), 바른 순서로 잇는다
      await wait(readMs(await p.textContent('#chain')));
      const n = await p.evaluate(() => document.querySelectorAll('#chain-opts button').length);
      for (let i = 0; i < n; i++) { await wait(1500); await p.click(`#chain-opts button[data-i="${i}"]`).catch(() => {}); }
      if (await vis('#btn-chain')) { await p.click('#btn-chain'); await wait(800); }
      note('🧩 생각 잇기'); return true;
    }
    // 고른 뒤 장면이 나오는 동안 버튼은 못 누르는 상태(disabled)로 남아 있으므로, 누를 수 있을 때만 고른다
    if (await vis('#card .choices:not(.hidden)') && await p.evaluate(() => !!document.querySelector('#card .choices [data-side]:not([disabled])'))) {
      const txt = await p.textContent('#card'); await wait(readMs(txt) + 2000);   // 읽고 2초 고민
      const side = /^[rl]{2,}$/.test(SIDE) ? (SIDE[Math.min(choice, SIDE.length - 1)] === 'l' ? 'left' : 'right') : SIDE === 'mix' ? (choice % 3 === 2 ? 'left' : 'right') : SIDE === 'l' ? 'left' : 'right'; choice++;
      const id = await p.textContent('#card-stage').catch(() => '');
      await p.click(`#card .choices [data-side="${side}"]`).catch(() => p.click('#btn-' + side));
      note(`🃏 카드 ${choice} (${id}) 고름: ${side === 'right' ? '홉스다운 쪽' : '반대쪽'}`); return true;
    }
    if (await vis('#btn-next')) {
      const txt = await p.evaluate(() => { const c = document.getElementById('card'); return c ? c.innerText : ''; });
      await wait(Math.min(readMs(txt), 20000)); await p.click('#btn-next').catch(() => {}); await wait(400); return true;
    }
    return false;
  }

  // ── 지도 걷기: 그 칸을 눌러 걸어가게 한다 (화면 밖이면 그쪽 가장자리를 누름)
  async function goTo(x, y, near = 0.7) {
    for (let k = 0; k < 12; k++) {
      if (await sayText() || await vis('#card .choices:not(.hidden)') || await vis('#btn-next')) return false;
      const d = await D(); if (d.mode !== 'explore') return false;
      if (Math.hypot(d.x - x, d.y - y) < near) return true;
      const box = await p.locator('#scene-rpg').boundingBox(); if (!box) return false;
      const sx = box.x + ((x + 0.5) * 16 - d.camX) / d.CW * box.width, sy = box.y + ((y + 0.5) * 16 - d.camY) / 172 * box.height;
      const cx = Math.min(box.x + box.width - 8, Math.max(box.x + 8, sx)), cy = Math.min(box.y + box.height - 8, Math.max(box.y + 8, sy));
      const hit = await p.evaluate(([x, y]) => (document.elementFromPoint(x, y) || {}).id || '다른 것', [cx, cy]);
      await p.mouse.click(cx, cy);
      if (hit !== 'scene-rpg') {   // 누른 곳을 단추·띠가 가리고 있음: 1.5초 뒤 알아채고 조이스틱으로 간다
        if (d.task) covered.push(d.task[0] + d.task[1] + '←' + hit);
        await wait(1500);
        for (let t = 0; t < 12; t++) { const e = await D(), dx = x - e.x, dy = y - e.y, r = Math.hypot(dx, dy); if (r < near || e.mode !== 'explore' || await sayText()) break; await p.evaluate(([a, b]) => RPG.stick(a, b), [dx / r, dy / r]); await wait(120); }
        await p.evaluate(() => RPG.stick(0, 0)); continue;
      }
      for (let t = 0; t < 30; t++) { await wait(200); const e = await D(); if (!e.path && e.mode === 'explore') break; if (await sayText()) break; }
    }
    return false;
  }
  const face = dir => p.evaluate(dir => { const d = RPG.debug(); RPG.warp(d.x, d.y, dir); }, dir);   // 조이스틱을 살짝 밀어 방향만 돌림
  const actLabel = () => p.textContent('#act-label').catch(() => '');
  // 지도에서 글자 ch 인 칸 옆 풀밭 자리들 (가까운 순)
  const spots = (ch, filt) => p.evaluate(([ch, filt]) => {
    const m = RPG.debugMap(), me = RPG.debug(), out = [];
    for (let y = 1; y < m.rows.length - 1; y++) for (let x = 1; x < m.rows[0].length - 1; x++) if (m.rows[y][x] === ch)
      for (const [dx, dy, dir] of [[1, 0, 'left'], [-1, 0, 'right'], [0, 1, 'up'], [0, -1, 'down']]) if (m.rows[y + dy][x + dx] === 'g') { out.push([x + dx + m.x0, y + dy + m.y0, dir, x + m.x0, y + m.y0]); break; }
    const ok = filt === 'pond' ? o => Math.abs(o[3] + 5) < 8 && Math.abs(o[4] + 4) < 7 : () => true;
    return out.filter(ok).sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y));
  }, [ch, filt]);
  const tried = new Set();
  async function useSpot(ch, want, filt) {   // 가장 가까운 자리로 가서 행동 버튼
    const list = (await spots(ch, filt)).filter(s => !tried.has(s[3] + ',' + s[4])).slice(0, 4);
    for (const s of list) {
      if (!(await goTo(s[0], s[1]))) return 'busy';
      await face(s[2]); await wait(250);
      if (!want.test(await actLabel())) { tried.add(s[3] + ',' + s[4]); continue; }
      await p.keyboard.press('x'); await wait(1400); tried.add(s[3] + ',' + s[4]); return 'done';
    }
    tried.clear(); return 'none';
  }
  async function chase(getPos, ms = 15000, keep = false) {   // keep: 대화창이 떠도 읽고 이어서 싸운다
      // 조이스틱으로 쫓아가 가까우면 휘두름
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await sayText()) { await p.evaluate(() => RPG.stick(0, 0)); if (keep) { await handleSay(); continue; } return 'say'; }
      const d = await D(), w = await p.evaluate(getPos); if (!w) break;
      const dx = w[0] - d.x, dy = w[1] - d.y, dist = Math.hypot(dx, dy);
      if (dist < 1.1) { await p.evaluate(() => RPG.stick(0, 0)); await p.keyboard.press('x'); await wait(350); }
      else { await p.evaluate(([x, y]) => RPG.stick(x, y), [dx / dist, dy / dist]); await wait(120); }
    }
    await p.evaluate(() => RPG.stick(0, 0)); return 'timeout';
  }
  const nearestRabbit = () => { const d = RPG.debug(); return d.rabbits.sort((a, b) => Math.hypot(a[0] - d.x, a[1] - d.y) - Math.hypot(b[0] - d.x, b[1] - d.y))[0]; };

  // ── 한 걸음: 지금 할 일을 하나 한다
  async function step() {
    if (await handleCard()) return;
    if (await handleSay()) return;
    const d = await D();
    if (d.mode === 'approach' || d.mode === 'act' || d.mode === 'faint') { await wait(400); return; }
    if (d.mode !== 'explore') { await wait(400); return; }
    if (d.task) {   // ✋ 직접 하는 일(5일째 계약): 할 곳을 눌러 걸어가 행동 단추를 누른다
      if (!d.task[2]) { await wait(200); return; }
      const key = d.task[0] + d.task[1];
      if (key !== lastTask) { lastTask = key; taskAt = Date.now(); note('✋ ' + key + ' ' + await p.textContent('#seek .sk-main').catch(() => '')); await wait(1000); }   // 띠를 보고 1초 뒤 움직임
      await goTo(d.task[2][0], d.task[2][1], 1.3);
      if (Date.now() - taskAt > 15000 && !stuck.includes(key)) {   // 15초 넘게 못 하면 어디서 막혔는지 남기고, 조이스틱으로 다시 해 본다
        stuck.push(key);
        const box = await p.locator('#scene-rpg').boundingBox(), a = await D(), sx = box.x + ((a.task[2][0] + 0.5) * 16 - a.camX) / a.CW * box.width, sy = box.y + ((a.task[2][1] + 0.5) * 16 - a.camY) / 172 * box.height;
        const hit = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.id + '.' + e.className : ''; }, [sx, sy]);
        await p.screenshot({ path: path.join(OUT, `sim-${tag}-stuck.png`) });
        const w = await chase(() => { const t = RPG.debug().task; return t && t[2]; }, 4000), z = await D();
        note(`⛔ ${key} 막힘: 선 자리 ${a.x.toFixed(2)},${a.y.toFixed(2)} 할 곳 ${a.task[2]} 누른 곳 ${sx | 0},${sy | 0} = ${hit} · 조이스틱(${w}) 뒤 ${z.x.toFixed(2)},${z.y.toFixed(2)} 차례 ${z.task}`);
      }
      const e = await D(); if (e.task && e.task[2] && Math.hypot(e.x - e.task[2][0], e.y - e.task[2][1]) < 1.4) { await p.keyboard.press('x'); await wait(650); }
      return;
    }
    // 습격자·도둑이 오면 맞선다 (쫓아내기 할 일이기도 함)
    if (d.raid && d.rx != null) { await chase(() => { const e = RPG.debug(); return e.rx != null ? [e.rx, e.ry] : null; }, 8000); return; }
    if (d.home && d.hx != null) { await chase(() => { const e = RPG.debug(); return e.hx != null ? [e.hx, e.hy] : null; }, 10000); return; }
    if (d.day.night) {
      if (PEACE && d.claim && !d.sleep && (await p.evaluate(() => AppDebug.survivalLeft())).includes('drink')) { const r = await useSpot('w', /마시/, 'pond'); if (r === 'done') note('🌙 밤에 몰래 물을 마심'); return; }
      if (NIGHT === 'sleep' && !d.sleep) { if (await goTo(2, 4.2, 0.5)) { await face('up'); await wait(200); if (/자기/.test(await actLabel())) { await p.keyboard.press('x'); note('🌙 오두막에서 잠'); await wait(7000); } } }
      else { await wait(800); }
      return;
    }
    let left = await p.evaluate(() => AppDebug.survivalLeft());
    if (PEACE && d.claim && left.includes('drink')) left = left.filter(k => k !== 'drink');   // 싸우지 않는 학생: 낮에는 물을 미룬다
    if (left.includes('drink')) {
      const r = await useSpot('w', /마시/, 'pond');
      if (r === 'done' && /막아|차지|쓰러뜨려/.test(await sayText())) {   // 연못을 막아선 사람: 맞서 싸운다
        note('연못을 막아선 사람과 싸움');
        await handleSay();
        const f0 = Date.now(), h0 = await p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).gauge); await chase(() => { const e = RPG.debug(), f = e.claim && e.folk.find(v => v[0] === e.claim[0]); return f ? [f[1], f[2]] : null; }, 60000, true);
        note(`연못 싸움 ${Math.round((Date.now() - f0) / 1000)}초, 잃은 목숨 ${(await p.evaluate(() => JSON.parse(localStorage.getItem(Storage.KEY)).gauge) - h0) / 10}칸, 막는 사람 ${(await D()).claim ? '그대로' : '물러남'}`);
      }
      return;
    }
    if (left.some(k => ['berry', 'food', 'hunt', 'fish'].includes(k))) {
      const need = left.find(k => ['berry', 'food', 'hunt', 'fish'].includes(k));
      if (need === 'hunt') { await chase(nearestRabbit, 15000); return; }
      if (need === 'fish') { await useSpot('w', /낚시/); await wait(4000); return; }
      const r = await useSpot('b', /열매/);
      if (r === 'none' && need !== 'berry') { note('따 먹을 열매가 없어 토끼를 쫓음'); await chase(nearestRabbit, 15000); }
      return;
    }
    if (d.tgt) {   // ❗ 인물: 학생처럼 그 사람을 누른다 (멀면 그쪽으로 걸어간 뒤 다시 누름 → 다가가 말을 건다)
      if (Math.hypot(d.tgt[0] - d.x, d.tgt[1] - d.y) > 6) await goTo(d.tgt[0], d.tgt[1] + 1.5, 3);
      const e = await D(), box = await p.locator('#scene-rpg').boundingBox();
      await p.mouse.click(box.x + ((e.tgt[0] + 0.5) * 16 - e.camX) / e.CW * box.width, box.y + ((e.tgt[1] + 0.8) * 16 - e.camY) / 172 * box.height);
      for (let i = 0; i < 20 && !(await vis('#card .choices:not(.hidden)')) && !(await sayText()); i++) await wait(300);
      return;
    }
    const banner = await p.evaluate(() => (document.getElementById('seek') || {}).innerText || '');
    if (d.claim && /⬜ ❗ 연못/.test(banner)) {   // 2일째: 연못을 막아선 사람 만나기 (오늘 할 일에 있을 때만)
      await goTo(d.claim[2] + 1, d.claim[3], 1.3); await p.evaluate(() => RPG.talk()); await wait(1200); return;
    }
    // 할 일이 없음: 오두막 앞에서 빼앗으러 오는 사람을 기다리거나(쫓아내기 할 일), 그냥 해가 지기를 기다림
    if (Math.hypot(d.x - 2, d.y - 5) > 3) await goTo(2, 5.5, 1.5);
    await wait(1000);
  }

  // ── 섬 결과가 나올 때까지
  let lastDay = 0;
  while (Date.now() - T0 < LIMIT) {
    if (await vis('#screen-island-end') || /결과/.test(await p.textContent('#btn-next').catch(() => '')) && await vis('#btn-next')) {
      if (await vis('#btn-next')) { await p.click('#btn-next').catch(() => {}); await wait(800); }
      if (await vis('#screen-island-end')) break;
    }
    const day = await p.evaluate(() => RPG.debug().day.n).catch(() => lastDay);
    if (DAY5 && day > 5) break;
    if (day !== lastDay) { note(`☀️ ${day}일째`); lastDay = day; await p.screenshot({ path: path.join(OUT, `sim-${tag}-day${day}.png`) }); }
    if (Date.now() - (global.__lastStat || 0) > 30000) {   // 30초마다 지금 상태 (어디서 막히는지 보려고)
      global.__lastStat = Date.now();
      const st = await p.evaluate(() => { const d = RPG.debug(); return { left: AppDebug.survivalLeft(), mode: d.mode, x: +d.x.toFixed(1), y: +d.y.toFixed(1), night: d.day.night, tgt: d.tgt, claim: d.claim && d.claim.slice(2), wait: RPG.waiting(), lab: document.getElementById('act-label').textContent, banner: ((document.getElementById('seek') || {}).innerText || '').replace(/\n/g, ' | ').slice(0, 140), frozen: RPG.frozen(), fights: d.fights }; }).catch(() => ({}));
      note('   · 상태 ' + JSON.stringify(st));
      await p.screenshot({ path: path.join(OUT, `sim-${tag}-now.png`) }).catch(() => {});
    }
    try { await step(); } catch (e) { note('   · 오류 ' + e.message.split('\n')[0]); await wait(500); }
  }
  const total = Math.round((Date.now() - T0) / 1000);
  note(`끝 (섬 결과 화면: ${await vis('#screen-island-end')})`);
  await p.screenshot({ path: path.join(OUT, `sim-${tag}-end.png`) });

  // ── 시간 나누기
  const sim = await p.evaluate(() => window.__sim);
  const ticks = sim.ticks.filter(t => t[0] >= (sim.ticks.find(x => x[1] !== 'over') || [0])[0]);
  const NAME = { walk: '걷기', task: '할 일 하는 중(따기·마시기·싸우기)', dialog: '대화창 읽기(세상 멈춤)', card: '카드 읽고 고르기', scene: '선택 뒤 장면', night: '밤(버티기)', sleep: '잠자는 장면', idle: '할 일 없이 기다림', over: '쓰러짐·다시 하기' };
  const sum = {}, perDay = {};
  ticks.forEach(([, st, day]) => { sum[st] = (sum[st] || 0) + 0.5; perDay[day] = perDay[day] || {}; perDay[day][st] = (perDay[day][st] || 0) + 0.5; });
  const all = Object.values(sum).reduce((a, b) => a + b, 0);
  console.log(`\n  ── 시간 나누기 (모두 ${Math.floor(total / 60)}분 ${total % 60}초)`);
  Object.entries(sum).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${(NAME[k] || k).padEnd(22)} ${String(Math.round(v)).padStart(4)}초  ${Math.round(v / all * 100)}%`));
  console.log('\n  ── 날마다 (초)');
  Object.entries(perDay).forEach(([dd, o]) => console.log(`  ${dd}일째: ` + Object.entries(o).map(([k, v]) => `${NAME[k] || k} ${Math.round(v)}`).join(' · ')));
  const dialogs = sim.says.filter(s => !s.toast).length, toasts = sim.says.filter(s => s.toast).length;
  console.log(`\n  대화창(누르기) ${dialogs}개 · 저절로 닫히는 말풍선 ${toasts}개 · 쓰러짐 ${deaths}번 · 화면 오류 ${errs.length}개`);
  fs.writeFileSync(path.join(OUT, `sim-${tag}.json`), JSON.stringify({ tag, total, sum, perDay, deaths, log, ticks: ticks.map(t => [Math.round(t[0] / 100) / 10, t[1], t[2]]), bans: sim.bans, says: sim.says.map(s => ({ ...s, at: Math.round(s.at / 1000) })) }, null, 1));
  c.ok(sim.wrong.length === 0, `할 일이 남았는데 띠가 끝난 것처럼 말하지 않음 ${sim.wrong.join(' // ')}`);
  if (covered.length) console.log('  ⚠️ 할 곳을 눌렀는데 다른 것이 가리고 있던 때:', covered.join(', '));
  c.ok(!stuck.length, '직접 하는 일에서 막히지 않음 ' + stuck.join(', '));
  c.ok(DAY5 ? await p.evaluate(() => RPG.debug().day.n) > 5 : await vis('#screen-island-end'), DAY5 ? '6일째까지 감' : '섬 결과까지 감');
  c.end(errs, b);
})();
