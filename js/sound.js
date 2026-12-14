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
    heal()   { notes('triangle', [659, 880, 1175], 0.07, 0.18); },
    free()   { notes('square', [494, 370], 0.09, 0.1); },
    same()   { tone('triangle', 440, 440, 0.12, 0.12); },
    quote()  { notes('triangle', [1047, 1319, 1568, 2093], 0.06, 0.16); },
    over()   { notes('square', [392, 330, 262, 196], 0.18, 0.13); },
    clear()  { notes('square', [523, 523, 523, 698, 880, 1047], 0.09, 0.12); },
    good()   { notes('triangle', [784, 988, 1175, 1568], 0.08, 0.16); },
  };

  return {
    play(name) { if (SFX[name]) try { SFX[name](); } catch (e) {} },
    isOn() { return on; },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
      if (on) { wake(); SFX.tap(); }
      return on;
    }
  };
})();
