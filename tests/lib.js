// 시험 도구 공통 부분: 브라우저 열기, 게임 시작, 결과 출력
// 쓰는 법은 tests/README.md 참고
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const URL = process.env.GAME_URL || 'http://localhost:8766/';
const OUT = path.join(__dirname, 'out');           // 시험 중 찍은 화면 (저장소에는 안 올라감)
fs.mkdirSync(OUT, { recursive: true });

async function open(device = 'iPad Pro 11 landscape') {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices[device], deviceScaleFactor: 1 })).newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());   // 바깥 글꼴은 막는다(시험과 무관)
  const errs = [];
  p.on('pageerror', e => errs.push(e.message + ((e.stack || '').match(/\((?:http[^)]*\/)?([^/)]+:\d+):\d+\)/) || ['', ''])[1].replace(/^/, ' @')));
  p.on('console', m => { if (m.type() === 'error' && !/font|ERR_|net::/.test(m.text())) errs.push(m.text()); });
  return { b, p, errs };
}

// 처음 화면 → (학번 칸이 보이면 시험용 학번 0) → 캐릭터 확인 → 홉스 섬 입장
async function startHobbes(p) {
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  if (await p.isVisible('#input-id')) await p.fill('#input-id', '0');
  await p.click('#btn-start'); await p.waitForTimeout(600);
  if (await p.isVisible('#btn-me-ok')) await p.click('#btn-me-ok');
  await p.waitForTimeout(300);
  await p.click('.island[data-id=hobbes]'); for (let k = 0; k < 6 && await p.isVisible('#btn-intro'); k++) await p.click('#btn-intro'); /* 처음 안내는 여러 장 */ await p.waitForTimeout(800);
}

const shot = (p, name) => p.screenshot({ path: path.join(OUT, name + '.png') });
const sayText = p => p.evaluate(() => { const s = document.getElementById('say'); return s.classList.contains('hidden') ? '' : s.textContent; });

// ✋ 고른 뒤 직접 하는 일(5일째 계약)을 해낸다: 할 곳으로 옮겨 가 단추를 누른다
async function doTasks(p) {
  for (let i = 0; i < 40; i++) {
    const t = await p.evaluate(() => RPG.debug().task);
    if (!t) return;
    if (t[2]) { await p.evaluate(([x, y]) => RPG.warp(x, y + 0.4, 'up'), t[2]); await p.waitForTimeout(120); await p.keyboard.press('x'); }
    await p.waitForTimeout(650);
  }
}

// 확인 결과를 모아 마지막에 통과/실패로 알려준다
function checker(name) {
  const fails = [];
  return {
    ok(cond, msg) { console.log((cond ? '  ✅ ' : '  ❌ ') + msg); if (!cond) fails.push(msg); },
    end(errs, b) {
      if (errs.length) { console.log('  ❌ 화면 오류:', errs); fails.push('오류'); }
      console.log(fails.length ? `[실패] ${name}` : `[통과] ${name}`);
      if (b) b.close();
      process.exitCode = fails.length ? 1 : 0;
    },
  };
}

module.exports = { open, startHobbes, shot, sayText, doTasks, checker, OUT, URL };
