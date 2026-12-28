// 모의 플레이 기록(tests/out/sim-*.json)에서 '지루함'을 숫자로 본다. 쓰는 법: node tests/sim-fun.js ipad-r-sleep-n1 ipad-mix-sleep-n2
const fs = require('fs'), path = require('path');
const PLAY = ['walk', 'task', 'night'], PASS = ['dialog', 'card', 'scene', 'sleep'];
for (const n of process.argv.slice(2)) {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'out', 'sim-' + n + '.json'))), T = j.ticks, t0 = T[0][0];
  console.log('##', n, '전체', Math.floor(j.total / 60) + '분 ' + j.total % 60 + '초');
  const pct = k => Math.round(T.filter(t => k.includes(t[1])).length / T.length * 100);
  console.log('  직접 움직이는 시간', pct(PLAY) + '%', '· 읽기·보기', pct(PASS) + '%', '· 기다림', pct(['idle']) + '%');
  // 읽기·보기만 이어지는 가장 긴 구간 (3초 이하로 끊긴 것은 이어진 것으로)
  const runs = (keys, gap) => { const out = []; let s = null, last = null, day = 0; T.forEach(([t, k, d]) => { if (keys.includes(k)) { if (s === null) { s = t; day = d; } last = t; } else if (s !== null && t - last > gap) { out.push([Math.round(last - s), day, Math.round(s - t0)]); s = null; } }); if (s !== null) out.push([Math.round(last - s), day, Math.round(s - t0)]); return out.sort((a, b) => b[0] - a[0]).slice(0, 4); };
  const f = r => r.map(x => `${x[0]}초(${x[1]}일째)`).join(', ');
  console.log('  손 놓고 읽기·보기만 이어진 구간:', f(runs(PASS, 3)));
  // 새 글·카드가 하나도 없이 지나간 가장 긴 시간
  const ev = [...j.says.map(s => s.at), ...T.filter((t, i) => i && ['card', 'scene', 'sleep'].includes(t[1]) && t[1] !== T[i - 1][1]).map(t => t[0])].sort((a, b) => a - b), gaps = ev.slice(1).map((e, i) => [Math.round(e - ev[i]), (T.find(t => t[0] >= ev[i]) || [0, 0, 0])[2], Math.round(ev[i])]).sort((a, b) => b[0] - a[0]).slice(0, 5);
  console.log('  아무 새 일도 없던 구간:', f(gaps));
  const c = {}; j.says.forEach(s => { const k = s.t.replace(/\(목숨.*$/, '').replace(/^[^:]*: /, '').slice(0, 26); c[k] = (c[k] || 0) + 1; });
  console.log('  되풀이된 글:', Object.entries(c).filter(x => x[1] > 2).sort((a, b) => b[1] - a[1]).map(x => `"${x[0]}…" ${x[1]}번`).join(' / '));
  [...new Set(T.map(t => t[2]))].forEach(d => { const D = T.filter(t => t[2] === d), q = k => Math.round(D.filter(t => k.includes(t[1])).length / D.length * 100); console.log(`  ${d}일째 ${Math.round(D.length / 2)}초: 움직임 ${q(PLAY)}% 읽기 ${q(PASS)}% 기다림 ${q(['idle'])}%`); });
}
