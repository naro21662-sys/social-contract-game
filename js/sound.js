// 효과음 (소리 파일 없이 브라우저가 직접 '삑·뿅' 소리를 만든다: Web Audio)
// 휴대폰은 화면을 한 번 누른 뒤에야 소리가 나므로, 첫 터치 때 소리 장치를 깨운다.
// 소리 켜기/끄기 선택만 기기에 저장한다 (개인 정보 아님).
window.Sound = (function () {
  const KEY = 'scg-sound';
  let on = true, ctx = null, master = null;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}

  function wake() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (on) wake(); }, { capture: true }));

  // 음 하나: 파형, 시작 높이 → 끝 높이(Hz), 길이(초), 크기, 늦게 시작(초)
  function tone(type, f1, f2, dur, vol, delay) {
    if (!on || !wake()) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // 여러 음을 차례로 (멜로디)
  function notes(type, list, len, vol) { list.forEach((f, i) => tone(type, f, f, len * 1.1, vol, i * len)); }

  const SFX = {
    tap()    { tone('square', 660, 880, 0.05, 0.12); },
    type()   { tone('square', 520 + Math.random() * 80, 520, 0.025, 0.04); },
    step()   { tone('triangle', 140, 90, 0.05, 0.12); },
    talk()   { notes('square', [784, 1047], 0.06, 0.1); },
    start()  { notes('square', [523, 659, 784, 1047], 0.08, 0.12); },
    hurt()   { tone('sawtooth', 300, 90, 0.28, 0.16); },
    swish()  { tone('triangle', 700, 250, 0.1, 0.08); },
    hit()    { tone('square', 900, 200, 0.09, 0.14); tone('sawtooth', 160, 60, 0.12, 0.14, 0.04); },
    block()  { tone('square', 1500, 1300, 0.06, 0.1); tone('triangle', 2200, 2000, 0.08, 0.06, 0.02); },
    heal()   { notes('triangle', [659, 880, 1175], 0.07, 0.18); },
    free()   { notes('square', [494, 370], 0.09, 0.1); },
    same()   { tone('triangle', 440, 440, 0.12, 0.12); },
    quote()  { notes('triangle', [1047, 1319, 1568, 2093], 0.06, 0.16); },
    over()   { notes('square', [392, 330, 262, 196], 0.18, 0.13); },
    clear()  { notes('square', [523, 523, 523, 698, 880, 1047], 0.09, 0.12); },
    good()   { notes('triangle', [784, 988, 1175, 1568], 0.08, 0.16); },
  };

  // ---------- 배경음악: 8비트 칩튠 (악보를 브라우저가 직접 연주) ----------
  // 악보 한 칸 = 8분음표. 'A4' 같은 음 이름, '-' 앞 음을 늘임, '.' 쉼
  const NOTE = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
  const hz = n => 440 * Math.pow(2, (NOTE[n.slice(0, -1)] + (n.slice(-1) - 4) * 12) / 12);
  const TRACKS = {
    // 계약 전(자연상태): 느리고 낮은 단조 — 불안한 분위기
    tense: { bpm: 84, lead: ['A4 - C5 - E5 - D5 C5', 'B4 - - - A4 - - -', 'A4 - C5 - F5 - E5 D5', 'C5 - - - . . . .',
                             'B4 - D5 - G5 - F5 E5', 'D5 - - - B4 - - -', 'E5 - D5 - C5 - B4 -', 'G#4 - - - E4 - - -'],
             bass: ['A2 . A2 . E2 . A2 .', 'A2 . A2 . E2 . A2 .', 'F2 . F2 . C3 . F2 .', 'F2 . F2 . C3 . F2 .',
                    'G2 . G2 . D3 . G2 .', 'G2 . G2 . D3 . G2 .', 'E2 . E2 . B2 . E2 .', 'E2 . E2 . G#2 . E2 .'] },
    // 계약 뒤·지도: 밝고 안정된 장조
    calm: { bpm: 100, lead: ['E5 G5 C6 G5 E5 G5 D5 E5', 'C5 - E5 - G5 - - -', 'A5 G5 E5 C5 D5 E5 C5 A4', 'C5 - - - . . . .',
                             'F5 A5 C6 A5 G5 F5 E5 D5', 'C5 - A4 - C5 - - -', 'D5 E5 G5 B5 A5 G5 F5 D5', 'E5 - - - D5 - - -'],
            bass: ['C3 C3 G2 C3 C3 C3 G2 C3', 'C3 C3 G2 C3 C3 C3 G2 C3', 'A2 A2 E2 A2 A2 A2 E2 A2', 'A2 A2 E2 A2 A2 A2 E2 A2',
                   'F2 F2 C3 F2 F2 F2 C3 F2', 'F2 F2 C3 F2 F2 F2 C3 F2', 'G2 G2 D3 G2 G2 G2 D3 G2', 'G2 G2 D3 G2 G2 G2 B2 G2'] }
  };
  // 악보 → [칸 번호, 음 높이, 몇 칸 동안] 목록
  function parse(bars) {
    const cells = bars.join(' ').split(/\s+/), out = [];
    cells.forEach((c, i) => {
      if (c === '-' || c === '.') return;
      let len = 1; while (cells[i + len] === '-') len++;
      out.push([i, hz(c), len]);
    });
    return { notes: out, cells: cells.length };
  }
  Object.values(TRACKS).forEach(t => { t.L = parse(t.lead); t.B = parse(t.bass); });

  let track = null, bus = null, timer = null, step = 0, nextT = 0;
  function voice(type, f, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // 0.3초 앞까지 미리 음을 예약해 둔다 (끊김 없이)
  function pump() {
    const t = TRACKS[track];
    if (!t || !ctx || ctx.state !== 'running') return;
    const cell = 30 / t.bpm;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.3) {
      const i = step % t.L.cells;
      t.L.notes.forEach(([at, f, len]) => { if (at === i) voice('square', f, nextT, len * cell * 0.95, 0.05); });
      t.B.notes.forEach(([at, f, len]) => { if (at === i % t.B.cells) voice('triangle', f, nextT, len * cell * 0.8, 0.12); });
      step++; nextT += cell;
    }
  }
  function startMusic() {
    if (!on || !track || !wake()) return;
    if (!bus) { bus = ctx.createGain(); bus.gain.value = 0.5; bus.connect(master); }
    if (!timer) timer = setInterval(pump, 100);
    pump();
  }
  function stopMusic() {
    clearInterval(timer); timer = null;
    if (bus) { const old = bus; old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); setTimeout(() => old.disconnect(), 400); bus = null; }
  }
  // 첫 터치 뒤(소리 장치가 깨어난 뒤)에 음악을 시작하고, 화면을 떠나 있으면 쉰다
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (on && track && !timer) startMusic(); }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });

  return {
    // 배경음악 바꾸기: 'tense'(긴장) · 'calm'(평온) · null(끔). 같은 곡이면 그대로 이어서
    music(name) {
      if (name === track) return;
      track = name || null;
      stopMusic(); step = 0; nextT = 0;
      if (track) startMusic();
    },
    play(name) { if (SFX[name]) try { SFX[name](); } catch (e) {} },
    isOn() { return on; },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      if (on) { wake(); SFX.tap(); startMusic(); } else stopMusic();
      return on;
    }
  };
})();
