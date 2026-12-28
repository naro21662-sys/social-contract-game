// 밤에 '오두막 문 앞에서 자면 바로 아침' 안내가 화면 위 띠에 실제로 보이는지 (QA N10: 폰에서 숨겨졌던 문제)
const { open, startHobbes, sayText, checker } = require('./lib');
const { jump, LAW } = require('./free-lib');
const path = require('path');
const DEV = process.env.DEV || 'iPhone 13', tag = /iPhone/.test(DEV) ? 'iphone' : 'ipad';
(async () => {
  const { b, p, errs } = await open(DEV); const c = checker(`밤 잠 안내 (${DEV})`);
  const close = async () => { for (let i = 0; i < 4 && await sayText(p); i++) { await p.waitForTimeout(600); await p.keyboard.press('x'); await p.waitForTimeout(250); } };
  // 띠에서 눈에 보이는 큰 줄 (작은 글 small 은 폰에서 숨겨지므로 innerText 로 읽는다)과 화면 안에 다 들어오는지
  const band = () => p.evaluate(() => { const e = document.getElementById('seek'), m = e.querySelector('.sk-main'), r = e.getBoundingClientRect(); return { shown: e.offsetParent !== null, main: m ? m.innerText.replace(/\s+/g, ' ') : '', fits: r.left >= 0 && r.right <= innerWidth && (!m || m.scrollWidth <= m.clientWidth + 1), night: RPG.debug().day.night, n: RPG.debug().day.n }; });
  const toNight = async () => { await p.evaluate(() => { const H = FIGHT.hobbes; H.brawl.first = 999; H.home.first = 999; RPG.skipClock(RPG.debug().day.left + 0.5); }); await p.waitForTimeout(1500); await close(); };
  await startHobbes(p); await close(); await toNight();
  let r = await band();
  c.ok(r.night && r.shown && /자면 바로 아침/.test(r.main) && r.fits, `계약 전 밤: "${r.main}"`);
  await p.screenshot({ path: path.join(process.env.QA_OUT || path.join(__dirname, '..', 'qa'), `${tag}-17-night-hint.png`) });
  let miss = 0; for (let i = 0; i < 16; i++) { await p.waitForTimeout(500); await close(); const x = await band(); if (x.night && !/자면 바로 아침/.test(x.main)) miss++; }
  c.ok(!miss, `8초 동안 계속 보임 (안 보인 횟수 ${miss})`);
  await p.evaluate(() => RPG.warp(2, 4.2, 'up')); await p.waitForTimeout(400); await p.keyboard.press('x'); await p.waitForTimeout(8500); await close();
  r = await band(); c.ok(!r.night && r.n === 2 && !/자면 바로 아침/.test(r.main), `자고 나면 ${r.n}일째 아침, 안내는 사라짐: "${r.main.slice(0, 40)}"`);
  await jump(p, 8, 6, LAW); await toNight(); r = await band();
  c.ok(r.night && r.shown && /자면/.test(r.main), `계약 뒤 밤: "${r.main}"`);
  c.end(errs, b);
})();
