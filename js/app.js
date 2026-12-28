// 시작점: 화면 흐름과 버튼 연결
// 시작 → 지도 → 섬(카드) → 섬 결과 → … → 종합 퀴즈 → 성찰 → 최종 결과(구글 폼 제출)
(function () {
  const { $, show, esc } = window.UI;
  const E = window.Engine;
  const cardEl = $('card');
  window.Pixel.mount($('scene'));
  window.RPG.mount($('scene-rpg'));
  // 섬마다 그림 방식: RPG 지도가 있으면 그것, 없으면 옆에서 본 도트 그림
  const view = () => window.RPG.has(state.islandId) ? window.RPG : window.Pixel;

  let state = window.Storage.load();
  if (state) E.normalize(state);
  let forceInstant = false;   // 다시 하기: 지도 그림을 처음 상태로 바로 바꿈
  let player = null;          // 학번·이름은 메모리에만 (기기에 저장 안 함)

  // 이어지는 일(선택지의 then)의 표시: 저장에는 고른 순간부터 들어가고(새로 고침해도 남음), 화면에는 그 장을 읽을 때 나타난다
  let thenSet = null;
  function save() {
    if (!thenSet) return window.Storage.save(state);
    const now = state.flags;
    state.flags = now.slice(); E.setFlags(state, thenSet);
    window.Storage.save(state); state.flags = now;
  }
  function applyThen() { if (thenSet) { E.setFlags(state, thenSet); thenSet = null; save(); } }

  // ---------- 시작 화면 ----------
  function hasProgress(s) {
    return s && (s.islandId || Object.keys(s.cleared || {}).length || (s.quotes || []).length);
  }

  if (hasProgress(state)) {
    $('btn-start').textContent = '이어서 모험하기';
    $('btn-reset').classList.remove('hidden');
  }

  // ---------- 모험가 만들기 (머리 모양·옷 색) ----------
  // 학번·이름을 넣은 뒤 따로 한 화면에서 고른다. 지도 화면의 '🧑 내 모습'으로 다시 바꿀 수 있다.
  // 개인정보가 아니라 게임 캐릭터 모습이라 기기에 저장한다 (학번·이름은 저장하지 않음)
  const ME_KEY = 'scg-me';
  const ME_SEXES = [['m', '남자'], ['f', '여자']];
  // 머리 모양: 남녀가 다르다 (그림 이름은 js/rpg.js 의 HERO_STYLES 와 같은 순서)
  const ME_STYLES = { m: [['short', '짧은 머리'], ['messy', '덥수룩'], ['spiky', '삐죽 머리'], ['parted', '가르마']],
    f: [['long', '긴 머리'], ['bob', '단발'], ['tail', '포니테일'], ['buns', '양갈래']] };
  const ME_COLORS = [['#3f7cac', '파랑'], ['#2a9d8f', '초록'], ['#c0504d', '빨강'], ['#8064a2', '보라']];
  let me = { style: 'short', shirt: ME_COLORS[0][0] }, meSaved = false, meThen = null;
  try { const m = JSON.parse(localStorage.getItem(ME_KEY)); if (m) { Object.assign(me, m); meSaved = true; } } catch (e) { /* 저장된 모습이 없거나 깨짐 */ }
  if (!me.sex) me.sex = me.style === 'short' ? 'm' : 'f';   // 성별 고르기가 생기기 전 기록
  window.RPG.setMe(me);
  // 주인공 그림(LPC)은 고른 모습만 그때그때 받아 오므로, 도착하면 고르기 화면을 다시 그린다
  window.RPG.onArt = () => { if (!$('screen-me').classList.contains('hidden')) { paintMe(); meFrames(); } };
  function paintMe() {
    window.RPG.setMe(me);
    $('me-sexes').innerHTML = ME_SEXES.map(([k, n]) =>
      `<button type="button" class="me-opt${me.sex === k ? ' on' : ''}" role="radio" aria-checked="${me.sex === k}" data-sex="${k}"><canvas width="36" data-sex="${k}" aria-hidden="true"></canvas><span>${n}</span></button>`).join('');
    $('me-sexes').querySelectorAll('canvas').forEach(c => window.RPG.preview(c, { sex: c.dataset.sex, style: window.RPG.heroStyle(c.dataset.sex, me.style), shirt: me.shirt }));
    me.style = window.RPG.heroStyle(me.sex, me.style);
    $('me-styles').innerHTML = ME_STYLES[me.sex].map(([k, n]) =>
      `<button type="button" class="me-opt${me.style === k ? ' on' : ''}" role="radio" aria-checked="${me.style === k}" data-style="${k}"><canvas width="36" data-prev="${k}" aria-hidden="true"></canvas><span>${n}</span></button>`).join('');
    $('me-styles').querySelectorAll('canvas').forEach(c => window.RPG.preview(c, { sex: me.sex, style: c.dataset.prev, shirt: me.shirt }));
    $('me-colors').innerHTML = ME_COLORS.map(([c, n]) =>
      `<button type="button" class="me-color${me.shirt === c ? ' on' : ''}" role="radio" aria-checked="${me.shirt === c}" aria-label="옷 색 ${n}" data-shirt="${c}" style="background:${c}"></button>`).join('');
    // 무기: 이름과 동작은 data/cards.js 의 WEAPONS. 닿는 범위(reach·arc)도 거기
    const WP = window.WEAPONS;
    if (!WP.list.some(w => w.id === me.weapon)) me.weapon = WP.list[0].id;
    $('me-weapons').innerHTML = WP.list.map(w =>
      `<button type="button" class="me-opt me-weapon${me.weapon === w.id ? ' on' : ''}" role="radio" aria-checked="${me.weapon === w.id}" data-weapon="${w.id}"><canvas width="132" data-weapon="${w.id}" aria-hidden="true"></canvas><span>${esc(w.name)}</span></button>`).join('');
    $('me-weapons').querySelectorAll('canvas').forEach(c => window.RPG.preview(c, { sex: me.sex, style: me.style, shirt: me.shirt, weapon: c.dataset.weapon, dir: c.dataset.weapon === 'dagger' ? 'right' : 'down' }));
    const cur = WP.list.find(w => w.id === me.weapon);
    $('me-weapon-note').innerHTML = `<b>${esc(cur.name)}</b>: ${esc(cur.desc)}<br>${esc(WP.note)}`;
  }
  // 미리보기: 내 캐릭터가 받침대 위에서 아래 → 왼쪽 → 위 → 오른쪽을 차례로 바라본다 (방향마다 1.3초, 바뀔 때 살짝 뛴다)
  // 누르면 다음 방향으로, 좌우로 밀면 그쪽으로 돌린다. 직접 돌리면 3초 동안은 그 방향에 멈춰 있다
  const meSpinState = { k: 0, at: 0, hold: 0, raf: 0, frames: {}, drag: null };
  const ME_DIRS = ['down', 'left', 'up', 'right'], ME_TURN = 1300;
  function meFrames() {
    ME_DIRS.forEach(d => {   // 그림이 아직 안 왔으면 그 방향은 그대로 두고, 도착하면(onArt) 다시 만든다
      const c = document.createElement('canvas'); c.width = 400;   // 40게임 칸 × 10배 (예전 모습과 같은 크기, 무기까지 보이게)
      if (window.RPG.preview(c, Object.assign({}, me, { dir: d }))) meSpinState.frames[d] = c;
    });
  }
  function turnMe(step) { const S = meSpinState, now = performance.now(); S.k = (S.k + step + 4) % 4; S.at = now; S.hold = now + 3000; }
  function spinMe() {
    meFrames();
    const S = meSpinState, cvs = $('me-preview'), g = cvs.getContext('2d');
    cvs.width = 400; cvs.height = 300;
    cancelAnimationFrame(S.raf);
    const step = now => {
      if ($('screen-me').classList.contains('hidden')) return;
      if (!S.at) S.at = now;
      if (now > S.hold && now - S.at > ME_TURN) { S.k = (S.k + 1) % 4; S.at = now; }
      const img = S.frames[ME_DIRS[S.k]], t = (now - S.at) / 1000;
      const hop = t < 0.22 ? Math.sin(t / 0.22 * Math.PI) * 10 : 0, bob = Math.sin(now / 260) * 2;
      g.clearRect(0, 0, cvs.width, cvs.height); g.imageSmoothingEnabled = false;
      if (!img) { S.raf = requestAnimationFrame(step); return; }   // 그림이 오는 중
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(200, 232, 44 - hop, 9, 0, 0, Math.PI * 2); g.fill();   // 그림자
      g.drawImage(img, 200 - img.width / 2, 300 - 34 - img.height + 4 + bob - hop);
      S.raf = requestAnimationFrame(step);
    };
    S.raf = requestAnimationFrame(step);
  }
  {
    const S = meSpinState, st = $('me-preview');
    st.style.touchAction = 'pan-y';
    st.addEventListener('pointerdown', e => { S.drag = { x: e.clientX }; });
    const up = e => {
      if (!S.drag) return;
      const dx = e.clientX - S.drag.x; S.drag = null;
      turnMe(dx < -25 ? -1 : 1);   // 왼쪽으로 밀면 반대로, 누르거나 오른쪽으로 밀면 다음 방향
    };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', () => { S.drag = null; });
  }
  function showMe(then) {
    meThen = then;
    $('me-hello').textContent = player && player.name ? `${player.name} 모험가, 어떤 모습으로 떠날까요?` : '어떤 모습으로 떠날까요?';
    window.RPG.preloadHero(me.sex);   // 고를 수 있는 그림을 미리 받아 둔다
    paintMe(); spinMe();
    show('screen-me');
  }
  $('screen-me').addEventListener('click', e => {
    const b = e.target.closest('.me-opt, .me-color'); if (!b) return;
    if (b.dataset.sex) { me.sex = b.dataset.sex; window.RPG.preloadHero(me.sex); }
    else if (b.dataset.style) me.style = b.dataset.style; else if (b.dataset.weapon) me.weapon = b.dataset.weapon; else me.shirt = b.dataset.shirt;
    paintMe(); spinMe();
  });
  $('btn-me-ok').addEventListener('click', () => {
    try { localStorage.setItem(ME_KEY, JSON.stringify(me)); } catch (err) { /* 저장 못 해도 이번 판에는 적용 */ }
    meSaved = true; cancelAnimationFrame(meSpinState.raf); window.RPG.setMe(me);
    window.Sound.play('start');
    if (meThen) meThen();
  });
  $('btn-me-edit').addEventListener('click', () => showMe(showMap));

  // 처음부터 다시 하기: 확인 창에서 한 번 더 확인한 뒤 모든 기록을 지운다
  // 소리 켜기/끄기 버튼 (모든 화면 오른쪽 위)
  function paintSound() {
    const on = window.Sound.isOn();
    $('btn-sound').classList.toggle('off', !on);
    $('btn-sound').setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
  }
  $('btn-sound').addEventListener('click', () => { window.Sound.toggle(); paintSound(); });
  paintSound();
  // 버튼을 누를 때마다 짧은 '딸깍' 소리 (시작·선택 버튼은 따로 소리를 냄)
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && !b.closest('#dpad') && !['btn-sound', 'btn-start', 'btn-left', 'btn-right', 'btn-talk', 'btn-fight'].includes(b.id)) window.Sound.play('tap');
  });

  document.querySelectorAll('.reset-open').forEach(btn => btn.addEventListener('click', () => {
    $('reset-confirm').classList.remove('hidden');
    $('btn-reset-cancel').focus();
  }));
  $('btn-reset-cancel').addEventListener('click', () => $('reset-confirm').classList.add('hidden'));
  $('btn-reset-ok').addEventListener('click', () => {
    window.Storage.clear();
    try { localStorage.removeItem(ME_KEY); } catch (err) { /* 무시 */ }
    meSaved = false;
    state = null;
    if (window.RPG.stop) window.RPG.stop();
    $('reset-confirm').classList.add('hidden');
    $('btn-start').textContent = '모험 시작';
    $('btn-reset').classList.add('hidden');
    show('screen-start');
    if (player) { $('input-id').value = player.id; $('input-name').value = player.name; }
    $('reset-done').classList.remove('hidden');
  });

  // 선생님 시험용 학번(data/config.js 의 testId): 이름 없이, 이 기기의 기록을 지우고 처음부터
  const isTest = id => !!(window.CONFIG && window.CONFIG.testId) && id === String(window.CONFIG.testId);
  $('input-id').addEventListener('input', () => { $('input-name').required = !isTest($('input-id').value.trim()); });
  // 학번·이름 칸 끄기 (data/config.js 의 askStudent: false): 칸을 숨기고 선생님 시험용으로 바로 시작
  const noAsk = !!window.CONFIG && window.CONFIG.askStudent === false;
  if (noAsk) ['input-id', 'input-name'].forEach(id => { const el = $(id); el.required = false; el.closest('label').classList.add('hidden'); });

  $('start-form').addEventListener('submit', e => {
    e.preventDefault();
    player = noAsk ? { id: String((window.CONFIG && window.CONFIG.testId) || '0'), name: '선생님', test: true }
      : { id: $('input-id').value.trim(), name: $('input-name').value.trim() };
    $('reset-done').classList.add('hidden');
    window.Sound.play('start');
    if (!noAsk && isTest(player.id)) {
      player.test = true; player.name = player.name || '선생님';
      window.Storage.clear(); state = null;   // 모습(캐릭터)은 그대로 두고 진행 기록만 새로
    }
    if (!state) state = E.newState();
    window.Dex.updateCount(state);

    const go = () => {
      if (state.over) return showGameOver();
      if (state.islandId && state.index > 0 && !E.isIslandDone(state)) return enterCards();
      showMap();
    };
    if (!meSaved) return showMe(go);   // 처음이면 모험가 만들기부터
    go();
  });

  // ---------- 지도 ----------
  function showMap() {
    window.RPG.stop(); window.Sound.music('calm');
    const marks = {};
    $('island-list').innerHTML = E.ISLAND_ORDER.map(id => {
      const data = window.CARDS[id];
      const open = !!data && E.isUnlocked(state, id);
      const cleared = state.cleared[id];
      let status = '🔒 앞 섬을 클리어하면 열려요';
      if (open && state.islandId === id && state.index > 0 && !E.isIslandDone(state)) {
        status = state.over ? '💥 게임 오버 · 다시 도전!' : `▶ 이어서 하기 (${state.index}/${data.cards.length})`;
      } else if (cleared) status = `✅ 클리어 · ${data.thinker} 이해도 ${cleared.score}% (다시 하기 가능)`;
      else if (open) status = '▶ 출발!';
      marks[id] = !open ? 'locked' : cleared ? 'cleared' : 'next';
      return `<button class="island ${open ? '' : 'locked'} ${cleared ? 'cleared' : ''}" data-id="${id}" ${open ? '' : 'disabled'}>
        <span class="island-name">${E.ISLAND_LABELS[id]}</span>
        <span class="island-status">${status}</span>
      </button>`;
    }).join('');

    // 세 섬을 모두 클리어하면 다음 단계 버튼
    let final = '';
    if (E.allCleared(state)) {
      const label = !state.quiz.result ? '📝 종합 퀴즈 풀기'
        : !state.essaysDone ? '✍️ 성찰 쓰기'
        : '🏁 최종 결과 보기';
      final = `<button class="btn primary" id="btn-map-final">${label}</button>`;
    } else {
      final = '<p class="hint center-text">세 섬을 모두 클리어하면 종합 퀴즈가 열려요.</p>';
    }
    $('map-final').innerHTML = final;
    // 지도 그림: 다음에 갈 섬은 하나만 화살표로 (클리어 안 한 열린 섬 중 첫 번째)
    let shown = false;
    E.ISLAND_ORDER.forEach(id => { if (marks[id] === 'next') { if (shown) marks[id] = 'open'; shown = true; } });
    if (window.NightArt) window.NightArt.setMarks(marks);
    window.Dex.updateCount(state);
    show('screen-map');
  }

  $('map-final').addEventListener('click', e => {
    if (e.target.id === 'btn-map-final') goFinalStep();
  });

  // 지도 그림에서 섬을 눌러도 출발 (왼쪽·가운데·오른쪽 = 홉스·로크·루소)
  $('map-scene').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    const id = E.ISLAND_ORDER[Math.min(2, Math.floor((e.clientX - r.left) / r.width * 3))];
    const btn = document.querySelector(`#island-list .island[data-id="${id}"]`);
    if (btn && !btn.disabled) btn.click();
  });
  $('island-list').addEventListener('click', e => {
    const btn = e.target.closest('.island');
    if (!btn || btn.disabled) return;
    const id = btn.dataset.id;
    if (state.islandId === id && state.over) return showGameOver();
    const resuming = state.islandId === id && state.index > 0 && !E.isIslandDone(state);
    if (resuming) return enterCards();

    E.startIsland(state, id);
    save();
    enterCards();
    const data = window.CARDS[id];
    showIntro(data);
  });

  // ---------- 카드 ----------
  function enterCards() {
    if (state.index === 0) { state.natlog = null; stampQ = []; E.saveMorning(state); }
    else if (missionData() && (!state.morn || ((state.morn.natlog || {}).mission || { day: 1 }).day !== natlog().mission.day)) E.saveMorning(state);   // 예전 저장에는 아침 기록이 없거나 날짜가 다르다
    $('island-name').textContent = E.island(state).name;
    $('gauge-help').classList.add('hidden');
    window.Dex.updateCount(state);
    show('screen-card');
    renderGauge();
    renderCard();
  }

  // 섬 그림 갱신 (show: 지금 카드에 나오는 인물·물건)
  function updateScene(card, instant) {
    const rpg = view() === window.RPG;
    $('scene').classList.toggle('hidden', rpg);
    $('scene-rpg').classList.toggle('hidden', !rpg);
    view().set({ island: state.islandId, flags: state.flags.slice(), show: card ? card.show || [] : [], gauge: state.gauge }, instant);
    // 배경음악: 섬마다 정한 곡, 계약이 맺어지면(calmAfter) 평온한 곡으로
    const d = E.island(state);
    window.Sound.music(d.calmAfter && state.flags.includes(d.calmAfter) ? 'calm' : (d.music || 'calm'));
  }

  // '지킬 것'(stake): 게이지 대신 하트로 보여 준다. 하트 1칸 = 게이지 10
  const heartsLeft = (data, g) => Math.max(0, Math.min(data.stake.max, (100 - g) / 10));
  const fmtHearts = n => n === 0.5 ? '반 칸' : (n % 1 ? `${Math.floor(n)}칸 반` : `${n}칸`);
  // 🕊 자유(홉스): 숫자가 아니라 '할 수 있는 일' 목록. 표시(flags)에 따라 할 수 있음 / 일부만 / 🔒 잠김 (data/cards.js 의 stake2.can)
  const canState = (c, flags) => c.show && !flags.includes(c.show) ? null : c.off && flags.includes(c.off) ? 'off' : c.part && flags.includes(c.part) ? 'part' : 'ok';
  function canHTML(s2) {
    return s2.can.map(c => {
      const k = canState(c, state.flags);
      if (!k) return '';
      return `<span class="can ${k}">${c.icon} <span class="can-name">${c.name}</span>${k === 'off' ? ' 🔒' : k === 'part' ? ` <small>${c.partName}</small>` : ''}</span>`;
    }).join('');
  }
  // 이번 선택으로 할 수 있는 일이 어떻게 바뀌었는지: 잃은 것과 얻은 것을 나란히
  function canChange(s2, before, res) {
    let lose = '', gain = '';
    s2.can.forEach(c => {
      if (canState(c, before) === canState(c, state.flags)) return;
      if (c.lose) lose += ` <span class="chg down">${c.icon} ${c.lose.replace('{tax}', res.tax)}</span>`;
      if (c.gain) gain += ` <span class="chg up">${c.show ? c.icon : '🛡️'} ${c.gain}</span>`;
    });
    return lose + gain;
  }
  function heartsHTML(n, max) {
    let h = '';
    for (let i = 0; i < max; i++) h += `<i class="hrt ${n - i >= 1 ? 'full' : n - i >= 0.5 ? 'half' : 'empty'}"></i>`;
    return `<span class="hearts" role="img" aria-label="하트 ${fmtHearts(n)}">${h}</span>`;
  }

  // 🕊 자유는 stake2.from 카드(5일째 계약)의 대화가 열릴 때 처음 나타난다. 그전에는 칸도 '그대로예요'도 보이지 않는다 (선생님 결정)
  let talking = null;   // 지금 열려 있는 카드 대화 (지도를 걷는 중이면 null)
  function stake2Now(data) {
    const s2 = data.stake && data.stake2;
    if (!s2 || !s2.from) return s2 || null;
    const i = data.cards.findIndex(c => c.id === s2.from);
    return state.index > i || talking === s2.from ? s2 : null;
  }

  function renderGauge() {
    const data = E.island(state), g = data.gauge, st = data.stake;
    const s2 = stake2Now(data);
    $('gauge').classList.toggle('has-stake', !!st);
    $('gauge').classList.toggle('has-stake2', !!s2);   // 다른 섬으로 가면 자유 줄을 숨긴다
    if (st) {
      const n = heartsLeft(data, state.gauge);
      $('gauge-name').textContent = st.name;
      $('gauge-hearts').innerHTML = heartsHTML(n, st.max);
      $('gauge').classList.toggle('danger', n <= 3);   // 위험 표시는 목숨에만 (자유를 내려놓는 것은 홉스에게 합리적인 선택)
      $('gauge-help').textContent = `${st.name}: ${st.desc} 하트가 모두 사라지면 실패해요.` + (s2 ? `\n${s2.name}: ${s2.desc}` : '');
      if (s2) {
        $('gauge-name2').textContent = s2.name;
        $('gauge-free').innerHTML = canHTML(s2);
      }
      const F = window.FIGHT && window.FIGHT[state.islandId], M = F && F.misery;
      // 📜 다섯 도장: 얻을 때 가운데에 잠깐 쾅, 모아 보기는 목숨 칸 ? 도움말에
      if (M) {
        const got = (state.natlog && state.natlog.stamps) || {};
        $('gauge-help').textContent += `\n📜 ${M.title}: ` + ['lonely', 'poor', 'nasty', 'brute', 'short'].map(k => `${M[k].word}${got[k] ? '(찍힘)' : ''}`).join(' · ');
      }
      const MS = missionData();
      $('gauge-mission').classList.toggle('hidden', !MS);
      if (MS) $('gauge-mission').innerHTML = missionHTML();
      if (MS && !$('seek').classList.contains('hidden') && window.RPG.exploring()) seekText();   // 할 일 칩도 함께 새로
      // 목숨이 얼마 안 남으면 심장 소리 (지도를 걷는 동안)
      window.Sound.heartbeat(n <= 2.5 && !$('screen-card').classList.contains('hidden'));
      return;
    }
    $('gauge-name').textContent = g.name;
    $('gauge-num').textContent = state.gauge;
    $('gauge-fill').style.width = state.gauge + '%';
    $('gauge').classList.toggle('danger', state.gauge >= 70);
    $('gauge-mission').classList.add('hidden');
    $('gauge-help').textContent = `${g.name} 게이지: ${g.desc} 100이 되면 실패해요.`;
  }

  $('gauge').addEventListener('click', () => $('gauge-help').classList.toggle('hidden'));

  // 대화창처럼 글자가 한 자씩 나온다 (글자를 누르면 바로 다 보임)
  let typer = null, typing = false;
  function typeText(el, text) {
    clearInterval(typer);
    text = String(text).replace(/([.?!…]) +(["“])/g, '$1\n$2');   // 설명 뒤의 "대사"는 다음 줄에서 시작 (읽기 쉽게)
    let i = 0;
    el.textContent = ''; typing = true;
    typer = setInterval(() => { i += 1; el.textContent = text.slice(0, i); if (i % 3 === 1 && text[i - 1] !== ' ') window.Sound.play('type'); if (i >= text.length) { clearInterval(typer); typing = false; } }, 30);
    el.onclick = () => {
      if (typing) { clearInterval(typer); el.textContent = text; typing = false; }
      else if (!$('btn-next').classList.contains('hidden')) nextPage();   // 다 나온 뒤 글자를 누르면 다음 장
    };
  }

  // keep: 지도를 걷는 중에 ❗ 인물만 새로 띄울 때(할 일을 마침·새 날). 섬에 처음 들어온 것처럼 처음 자리로 순간이동하지 않게
  function renderCard(keep) {
    const card = E.currentCard(state);
    talking = null;
    // 홉스 섬은 하루하루 살아가는 흐름이라 '몇 장째 / 전체' 숫자를 보이지 않는다 (선생님)
    $('card-count').textContent = view() === window.RPG ? '' : ` · ${state.index + 1} / ${E.island(state).cards.length}`;
    const token = ++pickToken;
    $('screen-card').classList.remove('paging');   // 결과를 넘기다 지도로 나갔다 와도 💬 버튼이 다시 보이게
    cardEl.classList.remove('hidden');
    // 📋 하루 목표 미션(홉스 섬): 카드의 day 가 오늘보다 뒤면 아직 ❗ 인물이 나타나지 않는다
    // ✋ 새로 고침해도 직접 하던 일부터 / '감시'를 골랐던 학생은 주권자가 선 뒤 무기를 내려놓는다
    if (card && state.task && state.task.id === card.id && view() === window.RPG) {
      updateScene(card, forceInstant || !keep); forceInstant = false;
      if (missionData()) window.RPG.setDay(natlog().mission.day);
      return startTask(card[state.task.side].task, () => afterTask(state.task.side));
    }
    if (card && view() === window.RPG && lawfulNow() && !state.flags.includes('weapons-down') && tasksOf().late) {
      updateScene(null, forceInstant); forceInstant = false;
      return startTask('late', () => { E.setFlags(state, ['weapons-down']); save(); renderCard(true); });
    }
    const rpg = view() === window.RPG, MS = rpg && missionData(), gated = !!(MS && ((card.day && card.day > natlog().mission.day) || survivalLeft().length));
    updateScene(gated ? null : card, !keep && (state.index === 0 || forceInstant)); forceInstant = false;
    if (rpg) {
      if (MS) window.RPG.setDay(natlog().mission.day);   // 다시 들어왔을 때 시계를 미션 날짜에 맞춘다
      if (gated) { window.RPG.wait(); showSeek(null); repelOnly(); return; }
      // 🌾 계약 뒤: 이제 애써 거둔 곡식이 내 것으로 남는다 (한 번만)
      const PH = window.FIGHT[state.islandId] && window.FIGHT[state.islandId].pouch;
      if (card.harvest && PH && PH.harvest && !natlog().harvested) {
        const L = natlog(), H = PH.harvest; n = Math.min(H.n, PH.max - L.pouch);   // 실제로 담긴 만큼만
        L.harvested = true; L.pouch += n; save(); renderGauge();
        setTimeout(() => queueSay(H.who, n > 0 ? H.text.replace('{n}', n) : H.full, '나', true), 1500);
      }
      // RPG 지도: 먼저 ❗ 표시가 뜬 사람을 찾아가고, 도착하면 대화가 시작된다
      window.RPG.explore(card.id, () => { if (token === pickToken) showDialog(card); });
      showSeek(card);
    } else { window.RPG.stop(); showDialog(card); }   // 다른 섬: 홉스 섬 지도는 멈춰 둔다
  }

  // 찾아가는 동안 위쪽 안내 한 줄. 밤에는 ❗ 인물이 잠들어 아침에 다시 찾아가라고 바꿔 보여 준다
  let seekCard = null;
  function seekText() {
    const F = window.FIGHT && window.FIGHT[state.islandId], D = F && F.day, MS = missionData();
    if (step) { $('seek').classList.toggle('banner', !!MS); $('seek').innerHTML = banner(step.seek); return; }   // ✋ 직접 하는 일
    // 오늘 만날 ❗ 인물이 없을 때: 꼭 할 일(연못 등)이 남았으면 그쪽으로, 아니면 '자고 나면 내일' 안내
    $('seek').classList.toggle('banner', !!MS);
    if (MS && window.RPG.waiting()) {
      if (D && D.sleepTip && window.RPG.asleep()) { $('seek').innerHTML = banner(D.sleepTip); return; }   // 🌙 밤에는 자는 법부터
      const g = survivalLeft()[0], t = mustLeft().find(x => x.seek), m = natlog().mission;
      // 차례: 꼭 할 일 중 찾아갈 곳이 있는 것(연못 등) → 남은 생존 할 일 → 할 일을 막 마친 잠깐(between) → '쫓아내기'만 남음(guard) → 다 했으면 '내일 새로운 일' (할 일이 남았는데 '다 만났어요'가 뜨던 문제)
      if (t) $('seek').innerHTML = banner(`<b>!</b> ${t.seek}`);
      else if (g) { const n = g.n || 1, c = Math.min(m.got[taskKey(g)] || 0, n); $('seek').innerHTML = banner(MS.gate.replace('{task}', `${taskIcon(g)} ${g.text}${n > 1 ? ` ${c}/${n}` : ''}`)); }
      else $('seek').innerHTML = banner(mustLeft().length ? MS.between : !lawfulNow() && missionToday().some(x => !taskDone(x, m.got)) ? MS.guard : MS.wait);
      return;
    }
    const card = seekCard; if (!card) return;
    if (D && D.seekNight && window.RPG.asleep && window.RPG.asleep()) {
      $('seek').innerHTML = banner(D.seekNight.replace('{who}', card.speaker || '찾아갈 사람'));
      return;
    }
    const who = card.speaker ? `${card.speaker}에게 가세요` : '! 표시가 있는 곳으로 가세요';
    $('seek').innerHTML = banner(`<b>!</b> ${card.seek || who}` + (state.index <= 1 ? '<small>섬을 자유롭게 걸어 다니다가, 가까이 가서 💬 말 걸기를 눌러요</small>' : ''));
  }
  // 🎯 화면 위 가운데 '지금 할 일' 띠 (홉스 섬): 머리줄(며칠째) + 지금 할 일 하나를 크게 + 오늘 할 일 전체를 작은 칩으로
  const TASK_ICON = { drink: '💧', berry: '🫐', food: '🍖', hunt: '🍖', fish: '🎣', repel: '🛡️', chain: '🧩' };
  const taskIcon = t => TASK_ICON[t.kind] || '';
  function banner(main) {
    const MS = missionData();
    if (!MS) return main;
    const m = natlog().mission, law = lawfulNow(), locked = survivalLeft().length > 0 || window.RPG.waiting();
    const chips = missionToday().filter(t => !law || MUST.includes(t.kind)).map(t => {
      const n = t.n || 1, c = Math.min(m.got[taskKey(t)] || 0, n), ok = c >= n;
      if (t.kind === 'meet' && !ok && locked) return '';   // 아직 나타나지 않은 ❗ 인물은 미리 보여 주지 않는다
      return `<span class="skc ${ok ? 'ok' : ''}">${ok ? '✅' : '⬜'} ${t.chip || t.text.replace(/^❗ /, '❗')}${n > 1 && !ok ? ` ${c}/${n}` : ''}</span>`;
    }).join('');
    return `<span class="sk-head">${law ? '' : (MS.head || '') + ' · '}${MS.title.replace('{n}', m.day)} ${MS.now}${m.done ? ' 🎉' : ''}</span><span class="sk-main">${main}</span>${chips ? `<span class="sk-chips">${chips}</span>` : ''}`;
  }

  // 찾아가는 동안: 대화창은 숨기고, 지도 위에 목표 한 줄과 방향키를 띄운다
  function showSeek(card) {
    clearInterval(typer);
    cardEl.classList.add('hidden');
    cardEl.querySelector('.choices').classList.add('hidden');
    seekCard = card; seekText();
    // 기다리던 대화창(미션 성공·깨달음 등)이 있으면 지도로 돌아온 뒤에 보여 준다
    if (sayQ.length) setTimeout(() => { if (!sayOpen() && sayQ.length && window.RPG.exploring()) showSay(...sayQ.shift()); }, 400);
    $('seek').classList.remove('hidden');
    $('dpad').classList.remove('hidden');
    $('btn-fight').classList.toggle('hidden', !window.RPG.canFight(state.islandId));
  }

  function showDialog(card) {
    $('btn-next').classList.add('hidden'); $('card-chg').classList.add('hidden');
    $('dpad').classList.add('hidden');
    $('btn-fight').classList.add('hidden');
    $('seek').classList.add('hidden');
    hideSay();
    cardEl.classList.remove('hidden');
    $('card-stage').textContent = card.stage;
    $('card-speaker').textContent = card.speaker || '상황';
    setFace(card.speaker || '나');
    typeText($('card-text'), card.text);
    // 자유 칸이 처음 나타나는 카드: 칸을 보여 주고, 무엇인지 대화창에 한 줄로 알려 준다
    talking = card.id;
    const s2 = E.island(state).stake2;
    if (s2 && s2.from === card.id) {
      renderGauge();
      $('card-chg').innerHTML = `<span class="chg">🕊 ${s2.name}: ${s2.short}</span>`;
      $('card-chg').classList.remove('hidden');
    }
    // 🔀 위·아래 순서를 카드마다 무작위로 섞는다 (사상가다운 선택이 늘 같은 자리에 있으면 생각 없이도 맞히므로)
    // 버튼의 data-side 가 그 버튼이 고르는 카드 쪽(left/right). 카드 문장은 그대로
    const swap = Math.random() < 0.5;
    ['left', 'right'].forEach(pos => {
      const side = swap ? (pos === 'left' ? 'right' : 'left') : pos;
      const c = card[side];
      const btn = $('btn-' + pos);
      btn.dataset.side = side;
      btn.innerHTML = `${c.badge ? `<span class="badge">${c.badge}</span>` : ''}<span class="choice-label">${c.label}</span>`;
      btn.classList.toggle('has-badge', !!c.badge);
      btn.disabled = false;
      btn.classList.remove('picked');
    });
    cardEl.querySelector('.choices').classList.remove('hidden');
    setCursor(0);
    cardEl.classList.remove('enter'); void cardEl.offsetWidth; cardEl.classList.add('enter');
  }

  // 💬 말 걸기: 가까이 있는 사람이 생기면 버튼이 나타난다 (키보드는 스페이스·엔터)
  window.RPG.onNear(n => {
    // 행동 버튼(왼쪽 아래 둥근 버튼): ❗ 이야기 인물 옆이면 말풍선 그림(말 걸기), 아니면 창 그림(공격)
    const talkMode = !!n && n.kind === 'target';
    $('btn-fight').classList.toggle('talk', talkMode);
    $('btn-fight').setAttribute('aria-label', talkMode ? '말 걸기 (키보드 X)' : `${weaponName()} 휘두르기 (키보드 X)`);
    $('btn-talk').classList.toggle('hidden', !n);
    if (n) $('btn-talk').textContent = n.kind === 'target' ? '💬 말 걸기' : `💬 ${n.name}에게 말 걸기`;
  });
  $('btn-talk').addEventListener('click', () => window.RPG.talk());

  // ⚔️ 사냥·싸움 (홉스 섬): 걸어 다니는 동안 늘 보이는 ⚔️ 버튼(키보드는 X)으로 바라보는 쪽에 창을 휘두른다
  // 누르는 순간 바로 휘두르도록 pointerdown 에서 처리 (click 은 손을 뗄 때라 늦다)
  // 행동 하나로: ❗ 이야기 인물 옆이면 말 걸기, 그 밖에는 칼 휘두르기 (아이패드 버튼과 노트북 X·ㅌ 키가 똑같이 동작)
  function doAction() { return window.RPG.action(); }
  // 행동 버튼 모양: 앞에 무엇이 있느냐에 따라 (말 걸기 💬 · 공격 ⚔️ · 열매 따기 · 풀 뜯기 · 물 마시기 · 낚시 · 잠자기)
  const ACT_EMO = { pick: '🫐', herb: '🌿', drink: '💧', fish: '🎣', sleep: '🌙', wait: '⏳', locked: '🔒', bare: '✋', far: '👣' };
  window.RPG.onAct(k => {
    const F = state && window.FIGHT && window.FIGHT[state.islandId], names = (F && F.acts) || {};
    const b = $('btn-fight');
    const now = k && k.startsWith('task') ? step : null, emo = now ? now.icon : ACT_EMO[k], label = now ? now.btn : k && names[k] || '';
    b.classList.toggle('talk', k === 'talk');
    b.classList.toggle('emo', !!emo);
    b.classList.toggle('ready', !!now);
    b.querySelector('.ico-emo').textContent = emo || '';
    $('act-label').textContent = label;
    b.setAttribute('aria-label', `${label || weaponName() + ' 휘두르기'} (키보드 X)`);
    b.classList.toggle('locked', k === 'locked');
  });
  $('btn-fight').addEventListener('pointerdown', e => { e.preventDefault(); doAction(); });
  // 🍖 사냥·채집 한도는 하루마다 다시 채운다 (선생님 결정, QA N1): 그날 횟수를 날짜와 함께 진행 기록(natlog)에 저장 → 새로 고침해도 그대로 (N5)
  function caps() {
    const L = natlog(), day = L.mission.day;
    if (!L.caps || L.caps.day !== day) L.caps = { day, hunts: 0, gathers: 0 };
    return L.caps;
  }
  window.RPG.onFight(e => {
    const F = window.FIGHT && window.FIGHT[state.islandId];
    if (!F || !state.islandId) return null;
    let ok = true, hearts = 0, who = '나', text = '', brief = false;
    if (e.kind === 'hunt') {
      const C = caps();
      if (C.hunts >= F.hunt.max) { ok = false; text = F.hunt.full; }
      else { C.hunts += 1; hearts = F.hunt.gain[e.what] || 0; text = F.hunt.text[e.what]; }
    } else if (e.kind === 'rob') {
      hearts = F.rob.gain; text = F.rob.text.replace('{name}', e.name);
      if (e.plead) { who = e.name; text = `"${e.plead}" ` + text; }   // 할머니·아이는 빌다가 내준다
    }
    else if (e.kind === 'counter' && e.what) { const B = F.beast[e.what]; hearts = -B.loss; who = B.name; text = B.text; }
    else if (e.kind === 'counter') { hearts = -F.counter.loss; who = e.name; text = F.counter.text.replace('{name}', e.name); }
    else if (e.kind === 'strike') { hearts = -F.wary.loss; who = e.name; text = e.claim && F.claim ? F.claim.strike : josa((natlog().struck ? F.wary.again : F.wary.text).replace('{name}', e.name)); brief = e.claim || natlog().struck; if (!e.claim) natlog().struck = true; }   // 처음 한 번만 대화창, 그다음은 toast
    else if (e.kind === 'hunger' && F.pouch && natlog().pouch > 0) {
      // 🧺 주머니에 모아 둔 식량을 먼저 꺼내 먹는다: 하트는 그대로
      natlog().pouch -= 1; save(); renderGauge(); queueSay(F.hunger.pouchWho || '나', F.hunger.pouch, '나', true); window.Sound.play('eat');   // 앞의 toast(물 마심 등)가 끝난 뒤에
      return { ok: true, d: 0, saved: true };
    }
    else if (e.kind === 'hunger') { hearts = -F.hunger.loss; who = '나'; text = F.hunger.text; }
    else if (e.kind === 'gather') {
      const C = caps();
      if (C.gathers >= F.gather.max) { ok = false; text = F.gather.full; }
      else { C.gathers += 1; hearts = F.gather.gain[e.what] || 0; text = F.gather.text[e.what]; }
    }
    else if (e.kind === 'repel') { who = F.repel.who; text = F.repel.text; }
    else if (e.kind === 'home') {
      const V = e.visitor && F.home.visitor;
      who = V ? V.who : F.home.who;
      // 주머니에 식량이 있으면 그것부터 털어 간다 (하트 대신 식량을 잃음)
      if (F.pouch && natlog().pouch > 0) { natlog().pouch = 0; text = F.pouch.stolen; }
      else { hearts = -F.home.loss; text = V ? V.text : F.home.text; }
    }
    else if (e.kind === 'homeRepel') { who = '나'; text = e.visitor && F.home.visitor ? F.home.visitor.repel : F.home.repel; }
    else if (e.kind === 'killRaider') { who = '☠️ 습격자'; hearts = F.kill.gain || 0; text = F.deadly.killed; }   // 목숨을 노리던 습격자를 쓰러뜨림 (그가 지니던 먹을 것)
    else if (e.kind === 'homeClash') { hearts = -F.home.clash.loss; who = e.visitor && F.home.visitor ? F.home.visitor.who : F.home.who; text = F.home.clash.text; }   // 오두막 도둑과 마주쳐 먼저 맞음
    else if (e.kind === 'empty') { ok = false; who = e.name; text = F.rob.empty; }
    else if (e.kind === 'kill') { who = '☠️ ' + e.name; hearts = e.fought ? (F.kill.gain || 0) : 0; text = josa((e.fought ? F.kill.fought : F.kill.text).replace(/\{name\}/g, e.name)); }
    else if (e.kind === 'revenge') { hearts = -F.revenge.loss; who = F.revenge.who; text = F.revenge.text; }
    else if (e.kind === 'guarded') { ok = false; who = F.guarded.who; text = F.guarded.text; }
    else if (e.kind === 'bare') { ok = false; text = F.bare; }
    else if (e.kind === 'locked') { ok = false; text = F.locked; }   // 🔒 계약 뒤 공격 버튼
    else if (e.kind === 'thirst') { hearts = -F.thirst.loss; who = '나'; text = F.thirst.text; }
    else if (e.kind === 'drink') { text = F.thirst.drink; }
    else if (e.kind === 'herb') { text = F.gather.herbText; }
    else if (e.kind === 'nightRaid') { hearts = -F.day.raid.loss; who = F.day.raid.who; text = F.day.raid.text; }
    else if (e.kind === 'sleep') { hearts = F.day.sleep.gain; text = F.day.sleep.text; }
    else if (e.kind === 'sleepRobbed') {   // 자는 사이 도둑: 목숨이 아니라 모아 둔 식량을 털어 간다. 주머니가 비었으면 가져갈 것이 없다
      who = F.day.raid.who;
      if (F.pouch && natlog().pouch > 0) { natlog().pouch = 0; text = F.day.sleep.robbed; } else text = F.day.sleep.robbedEmpty || F.day.sleep.robbed;
    }
    else if (e.kind === 'sleepSafe') { hearts = F.day.sleep.lawGain; text = F.day.sleep.safe; }
    else if (e.kind === 'brawl' || e.kind === 'death') { who = '❗ ' + (e.kind === 'death' ? '🪦' : '소문'); text = josa((e.kind === 'death' ? F.brawl.death : (e.how && F.brawl[e.how]) || F.brawl.text).replace(/\{a\}/g, e.a).replace(/\{h\}/g, e.h || '').replace(/\{v\}/g, e.name)); }   // how: sneak(몰래)·team(손잡고)
    else if (e.kind === 'lonely') { stampOf('lonely'); return { ok: true, d: 0 }; }
    // 나의 자연상태 기록 (섬 결과 화면에서 되짚어 봄): 빼앗기, 먹을 것 구하기, 공격당하기, 쫓아내기, 굶주림
    const L = natlog();
    if (e.kind === 'rob') L.rob += 1;
    else if ((e.kind === 'hunt' || e.kind === 'gather' || e.kind === 'herb') && ok) L.food += 1;
    else if (['counter', 'strike', 'revenge', 'home', 'homeClash', 'nightRaid', 'sleepRobbed'].includes(e.kind)) L.hit += 1;
    else if (e.kind === 'repel' || e.kind === 'homeRepel') L.repel += 1;
    else if (e.kind === 'hunger' || e.kind === 'thirst') L.hunger += 1;
    else if (e.kind === 'death') L.dead += 1;
    else if (e.kind === 'kill' || e.kind === 'killRaider') L.killed += 1;
    // 🧺 먹을 것을 구하면 주머니에도 하나 모아 둔다
    let full = false;
    if (F.pouch && ok && (e.kind === 'hunt' || e.kind === 'gather')) { if (L.pouch < F.pouch.max) L.pouch += 1; else full = true; }
    const r = E.adjust(state, hearts);
    save(); renderGauge();
    // 📜 자연상태의 삶 다섯 도장: 겪은 일에 따라 하나씩
    const ST = { hunger: 'poor', thirst: 'poor', home: 'poor', sleepRobbed: 'poor', herb: 'poor',
      counter: 'nasty', strike: 'nasty', homeClash: 'nasty', killRaider: 'short', revenge: 'nasty', nightRaid: 'nasty', rob: 'brute', brawl: 'brute', kill: 'brute', death: 'short' };
    const MS = F.misery && F.misery.short, why = e.kind === 'death' && MS && MS.death ? josa(MS.death.replace('{name}', e.name)) + ' ' : '';
    if (ST[e.kind]) setTimeout(() => stampOf(ST[e.kind], why), 2600);
    if (heartsLeft(E.island(state), state.gauge) <= 3 && E.island(state).stake && MS) setTimeout(() => stampOf('short', (MS.low || '') + ' '), 2600);
    // 바뀐 만큼 한 줄 덧붙이기
    const data = E.island(state), parts = [];
    if (r.hearts) parts.push(`${data.stake.name} ♥ ${fmtHearts(Math.abs(r.hearts))} ${r.hearts > 0 ? '얻었어요' : '잃었어요'}`);
    // ⚔️ 내가 무기를 휘둘러 생긴 일은 누를 필요 없는 말풍선(toast)으로 (싸움 흐름이 끊기지 않게)
    // + 일상 알림(선생님 결정 2026-12-27): 배고픔·목마름 결과, 따기·사냥·낚시·마시기 결과, 잠 결과, 소문(주민 싸움·죽음)도 세상을 멈추지 않는 toast
    const toast = brief || ['hunt', 'rob', 'empty', 'counter', 'kill', 'guarded', 'locked', 'bare', 'hunger', 'thirst', 'gather', 'herb', 'drink', 'sleep', 'sleepRobbed', 'sleepSafe', 'brawl', 'death'].includes(e.kind);
    showSay(who, text + (parts.length ? ` (${parts.join(', ')})` : '') + (full ? ' ' + F.pouch.full : ''), e.kind === 'kill' ? e.name : null, toast);   // 죽은 사람 말풍선에는 그 사람 얼굴 ('☠️ 이름'으로는 얼굴을 못 찾음)
    // 📋 오늘의 생존 미션
    const mk = e.kind === 'gather' ? e.what : e.kind === 'homeRepel' || e.kind === 'homeClash' || e.kind === 'killRaider' ? 'repel' : e.kind === 'sleepRobbed' ? 'sleep' : e.kind;
    if (ok) { missionStep(mk); if (['gather', 'hunt', 'rob', 'kill', 'killRaider'].includes(e.kind)) missionStep('food'); }
    const sfx = { gather: 'eat', hunt: 'eat', rob: 'eat', drink: null, herb: null, sleep: 'heal', sleepSafe: 'heal', brawl: null, death: null, kill: null }[e.kind];
    if (sfx !== null) window.Sound.play(r.hearts < 0 ? 'hurt' : e.kind === 'guarded' || e.kind === 'locked' ? 'free' : sfx || (r.hearts > 0 ? 'heal' : e.kind === 'repel' || e.kind === 'homeRepel' ? 'good' : 'same'));
    // 💀 목숨 ♥이 0이 되면 그 자리에서 쓰러진다 (굶주림·목마름·반격·습격·도둑 모두). 무엇 때문인지 말풍선은 남겨 둔 채로
    if (data.stake && state.gauge >= 100 && !state.over) {
      state.over = true; state.overBy = 'map'; save();   // 지도에서 쓰러짐: 다시 하기는 오늘 아침부터
      showGameOver();
    }
    return { ok, d: -r.hearts * 10 };
  });
  // 받침에 따라 이(가)·을(를) 고르기
  // 고른 무기 이름 (data/cards.js 의 WEAPONS). 글 속 {weapon} 자리에 들어간다
  const weaponName = () => { const F = state && window.FIGHT && window.FIGHT[state.islandId]; if (F && F.huntTool && (state.flags || []).includes('weapons-down')) return F.huntTool; const L = (window.WEAPONS && window.WEAPONS.list) || []; return (L.find(w => w.id === me.weapon) || L[0] || { name: '무기' }).name; };
  const withWeapon = t => (t && t.includes('{weapon}') ? josa(t.replace(/\{weapon\}/g, weaponName())) : t);
  function josa(t) {
    const has = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
    const ro = w => { const j = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return j > 0 && j !== 8 ? '으로' : '로'; };   // 받침 ㄹ(8)은 '로'
    t = t.replace(/([가-힣]+)\(으\)로/g, (m, w) => w + ro(w));
    return t.replace(/([가-힣]+)이\(가\)/g, (m, w) => w + (has(w) ? '이' : '가')).replace(/([가-힣]+)을\(를\)/g, (m, w) => w + (has(w) ? '을' : '를')).replace(/([가-힣]+)와\(과\)/g, (m, w) => w + (has(w) ? '과' : '와'));
  }
  function natlog() {
    const L = state.natlog || (state.natlog = {});
    ['rob', 'food', 'hit', 'repel', 'hunger', 'night', 'dead', 'pouch', 'killed'].forEach(k => { if (typeof L[k] !== 'number') L[k] = 0; });
    if (!L.mission) L.mission = { day: 1, got: {}, done: false, cleared: 0 };
    if (!L.mission.learned) L.mission.learned = {};
    if (!L.stamps) L.stamps = {};
    return L;
  }
  // 📋 오늘의 생존 미션 (계약 전에만): 하루에 2~3가지. 모두 해내면 목숨 ♥ 회복. 문장은 data/cards.js 의 FIGHT.hobbes.mission
  const missionData = () => { const F = state && window.FIGHT && window.FIGHT[state.islandId]; return F && F.mission; };
  const lawfulNow = () => (state.flags || []).includes('leviathan');
  // 오늘(며칠째)의 미션 한 묶음. 마지막 날을 넘기면 마지막 묶음 그대로
  function missionDay(n) {
    const M = missionData();
    return M.days[Math.min(n, M.days.length) - 1] || { tasks: [] };
  }
  const missionToday = () => missionDay(natlog().mission.day).tasks;
  const taskKey = t => t.kind === 'meet' ? 'meet:' + t.card : t.kind;
  const taskDone = (t, got) => (got[taskKey(t)] || 0) >= (t.n || 1);
  const MUST = ['meet', 'claim', 'chain'];
  // 🔒 그날 생존 할 일(물·먹을 것)을 다 해야 그날 ❗ 인물이 나타난다 (선생님: "미션은 왜 필요?" → 살아남아야 다음 일이 생긴다)
  // 쫓아내기(repel)는 사건이 와야 할 수 있어서 세지 않는다. 계약 뒤에는 생존 할 일이 없다
  const GATE = ['drink', 'berry', 'food', 'hunt', 'fish'];
  function survivalLeft() {
    if (!missionData() || lawfulNow()) return [];
    const m = natlog().mission;
    return missionToday().filter(t => GATE.includes(t.kind) && !taskDone(t, m.got));
  }
  // 오늘 꼭 할 일(❗ 만나기·연못·생각 잇기) 중 아직 못 한 것
  function mustLeft() {
    if (!missionData()) return [];
    const m = natlog().mission;
    return missionToday().filter(t => MUST.includes(t.kind) && !taskDone(t, m.got));
  }
  function missionStep(kind) {
    const M = missionData();
    if (!M) return;
    const m = natlog().mission, list = missionToday(), task = list.find(t => taskKey(t) === kind);
    if (m.done || !task || taskDone(task, m.got)) return;
    // 계약 뒤에는 생존 할 일(물·먹을 것)은 세지 않고, ❗ 만나기만 센다
    if (lawfulNow() && !MUST.includes(task.kind)) return;
    m.got[kind] = (m.got[kind] || 0) + 1;
    if (list.every(t => taskDone(t, m.got) || (lawfulNow() && !MUST.includes(t.kind)))) {
      m.done = true; m.cleared += 1;
      const day = m.day, learn = missionDay(day).learn, r = !lawfulNow() ? E.adjust(state, M.reward) : { hearts: 0 };
      if (learn) m.learned[day] = 1;
      setTimeout(() => {
        window.Sound.play('heal'); renderGauge();
        // 🌇 할 일을 다 했으면 곧 해가 진다. 차례: 💭 오늘을 돌아보며(누르기) → 닫으면 성공 알림과 함께 해가 기울기 시작 → 밤
        const after = () => {
          if (M.dusk) window.RPG.toDusk(M.dusk);
          if (!lawfulNow() || r.hearts > 0) queueSay('📋 미션 성공', `${M.done}${r.hearts > 0 ? ` (${E.island(state).stake.name} ♥ ${fmtHearts(r.hearts)} 얻었어요)` : ''}`, null, true);
        };
        if (learn) queueSay(M.learnHead, learn, E.island(state).thinker, false, after); else after();
      }, 2400);
    }
    save(); renderGauge(); seekText();
    repelOnly();
    // 생존 할 일을 막 다 했으면: 기다리던 ❗ 인물이 나타난다
    if (GATE.includes(task.kind) && !survivalLeft().length && window.RPG.waiting()) setTimeout(() => { if (window.RPG.waiting()) renderCard(true); }, 2600);
  }
  // 시험용 (브라우저 콘솔·tests/): 오늘 생존 할 일을 모두 해낸 것으로
  window.AppDebug = { finishSurvival() { survivalLeft().forEach(t => { for (let i = (natlog().mission.got[taskKey(t)] || 0); i < (t.n || 1); i++) missionStep(taskKey(t)); }); }, survivalLeft: () => survivalLeft().map(t => t.kind), caps: () => Object.assign({}, caps()), step: k => missionStep(k) };
  // 🛡️ 그날 ❗ 인물을 다 만났는데 남은 할 일이 '쫓아내기'뿐이면, 곧(5~8초) 오두막 도둑이 온다 (빈 시간을 기다리지 않게. 밤 습격자를 쫓아내도 셈)
  function repelOnly() {
    if (!missionData() || lawfulNow()) return;
    const m = natlog().mission;
    if (m.done) return;
    const left = missionToday().filter(t => !taskDone(t, m.got));
    if (left.length && left.every(t => t.kind === 'repel')) window.RPG.hurryHome(5 + Math.random() * 3);
  }
  function missionNewDay(n) {
    const M = missionData();
    if (!M) return;
    const m = natlog().mission;
    if (n <= m.day) return;
    // 어제 겪은 일의 이름을 아직 못 들었으면 아침에 들려준다
    const learn = missionDay(m.day).learn;
    if (learn && !m.learned[m.day]) { m.learned[m.day] = 1; setTimeout(() => queueSay(M.learnHeadLate, learn, E.island(state).thinker), 3400); }
    m.day = n; m.got = {}; m.done = false;
    natlog().caps = null;   // 🍖 사냥·채집 한도를 다시 채운다 (하루마다)
    // 연못을 차지할 사람이 없어 연못 사건이 안 생겼으면 그 줄은 해낸 것으로
    if (missionToday().some(t => t.kind === 'claim') && !window.RPG.claimOn()) m.got.claim = 1;
    E.saveMorning(state);
    save(); renderGauge();
    if (window.RPG.waiting()) renderCard(true);   // 오늘 만날 ❗ 인물이 생겼는지 다시 본다
  }
  function missionHTML() {
    const M = missionData();
    if (!M) return '';
    const L = natlog(), F = window.FIGHT[state.islandId], m = L.mission, law = lawfulNow();
    // 오늘 할 일 목록은 화면 위 '지금 할 일' 띠(banner)로 옮김. 여기에는 목표와 식량만 (선생님: 한 칸에 몰려 눈에 안 들어옴)
    const goal = law ? M.lawful : M.goal;
    return `<span class="ms-goal">${goal}</span>`
      + (F.pouch ? `<span class="ms pouch">🧺 ${F.pouch.name} ${L.pouch}/${F.pouch.max}</span>` : '');
  }
  // 도장 찍기: 처음 겪었을 때만, 지도 위쪽에 쾅 (저절로 닫히고, 떠 있는 동안에도 계속 움직일 수 있음)
  let stampQ = [], stampOn = false;
  function stampOf(key, pre) {   // pre: 왜 찍혔는지 앞에 붙일 한 줄
    const F = window.FIGHT && window.FIGHT[state.islandId], M = F && F.misery;
    if (!M || !M[key] || !window.RPG.exploring()) return;
    const L = natlog();
    if (L.stamps[key]) return;
    L.stamps[key] = 1; save(); renderGauge();
    stampQ.push([key, pre || '']);
    if (!stampOn) nextStamp();
  }
  function nextStamp() {
    const [key, pre] = stampQ.shift() || [], F = window.FIGHT[state.islandId], M = F.misery;
    if (!key) { stampOn = false; return; }
    stampOn = true;
    const n = Object.keys(natlog().stamps).length, el = $('stamp-pop');
    el.innerHTML = `<span class="stamp-head">📜 ${M.title}</span><span class="stamp-word">${M[key].word}</span><br>${pre}${M[key].why}<span class="stamp-n">${n === 5 ? M.all : `도장 ${n} / 5`}</span>`;
    el.classList.remove('hidden');
    window.Sound.play('stamp');
    const close = () => { clearTimeout(el._t); el.classList.add('hidden'); setTimeout(nextStamp, 300); };
    el._t = setTimeout(close, 3600);   // 누를 필요 없이 저절로 닫힌다 (그동안에도 계속 움직일 수 있음)
  }
  // 📋 그날 꼭 할 일(❗ 만나기 등)이 남았으면 해가 지지 않는다 / 연못을 차지한 사람을 만나면 미션 한 줄
  window.RPG.holdDusk(() => !!(state && missionData() && mustLeft().length));
  window.RPG.onClaim(() => missionStep('claim'));
  // 🌗 낮·밤이 바뀌면 지도 가운데에 크게 알림
  window.RPG.onClock(ev => {
    const F = state && window.FIGHT && window.FIGHT[state.islandId], D = F && F.day;
    if (!D) return;
    if (ev.kind === 'dusk') { if (!ev.lawful && !natlog().mission.done) queueSay('나', D.dusk, null, true); return; }   // 해 질 녘 알림은 toast. 할 일을 다 한 날은 곧 밤이라 띄우지 않는다 (자는 법은 위쪽 띠에 나온다)
    if (ev.kind === 'hold') { const MS = missionData(); if (MS) queueSay('나', MS.hold, null, true); return; }
    if (ev.kind === 'night') natlog().night += ev.lawful ? 0 : 1;
    if (ev.kind === 'dawn') missionNewDay(ev.n);
    if (ev.kind === 'night' || ev.kind === 'dawn') seekText();
    const head = (ev.lawful ? (ev.kind === 'night' ? D.lawNight : D.lawDawn) : ev.kind === 'night' ? D.nightHead : D.dawnHead).replace('{n}', ev.n);
    const SC = F.scarce, scTip = !ev.lawful && ev.kind === 'dawn' && SC && SC.dawn && SC.dawn[Math.min(ev.n, SC.dawn.length) - 1];
    const tip = ev.lawful ? '' : ev.kind === 'night' ? D.nightTip : (scTip || D.dawnTip);   // 먹을 것이 줄어드는 날 아침에는 그 소식
    const b = $('daybanner');
    b.innerHTML = `${head}${tip ? `<small>${tip}</small>` : ''}`;
    b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.add('hidden'), 3300);
    if (ev.claim && F.claim) setTimeout(() => queueSay('❗ 소문', josa(F.claim.news.replace('{name}', ev.claim)), null, true), 3400);
  });
  // 주민의 한마디: 지도 위 말풍선으로 잠깐 보여 준다
  let sayTimer = null;
  // 대화창(말풍선)이 떠 있는 동안 세상이 멈추고 조작이 막힌다. 화면을 누르거나 X·엔터·스페이스로 닫는다 (뜨자마자 0.5초는 실수로 닫히지 않게)
  let sayAt = 0;
  function hideSay() {
    clearTimeout(sayTimer); $('say').classList.add('hidden'); $('say').parentElement.classList.remove('saying'); window.RPG.freeze(false);
    if (sayQ.length) setTimeout(() => { if (!sayOpen() && sayQ.length && window.RPG.exploring()) queueSay(...sayQ.shift()); }, 250);
    const f = sayThen; sayThen = null; if (f) f();
  }
  // 차례로 보여 줄 대화창 (앞의 것이 떠 있으면 닫힌 뒤에)
  const sayQ = [];
  // toast: 저절로 닫히는 말풍선. 대화창이 떠 있으면 줄을 서고, 앞의 toast 가 보이는 동안 새 말풍선은 그것이 끝난 뒤에 (서로 덮어쓰지 않게)
  let toastUntil = 0, sayThen = null;   // sayThen: 누르는 대화창이 닫힌 뒤 할 일
  function queueSay(name, text, face, toast, then) {
    if (sayOpen() || !window.RPG.exploring()) { sayQ.push([name, text, face, toast, then]); return; }
    const wait = toastUntil - performance.now();
    if (wait > 0 && !$('say').classList.contains('hidden')) { setTimeout(() => queueSay(name, text, face, toast, then), wait + 150); return; }
    showSay(name, text, face, toast, then);
  }
  // sayOpen: 누르기를 기다리는 대화창이 떠 있는지 (⚔️ 싸움 알림 말풍선 toast 는 세상을 멈추지 않고 저절로 사라지므로 빼고)
  const sayOpen = () => !$('say').classList.contains('hidden') && !$('say').classList.contains('toast');
  const closeSay = () => { if (sayOpen() && performance.now() - sayAt > 500) { hideSay(); window.Sound.play('tap'); } };
  document.addEventListener('pointerdown', e => { if (sayOpen() && !$('screen-card').classList.contains('hidden') && !e.target.closest('#btn-card-map, .sound-btn')) { e.preventDefault(); e.stopPropagation(); closeSay(); } }, true);
  document.addEventListener('keydown', e => {
    if (!sayOpen()) return;
    const x = e.code === 'KeyX' || ['x', 'X', 'ㅌ', 'Enter', ' '].includes(e.key);
    if (x || e.key.startsWith('Arrow')) { e.preventDefault(); e.stopImmediatePropagation(); if (x && !e.repeat) closeSay(); }
  }, true);
  window.RPG.onSay((name, text, toast) => showSay(name, text, null, toast));
  // toast: 내가 무기를 휘둘러 생긴 일(빼앗기·반격·사냥 등)은 누를 필요 없는 말풍선으로. 세상을 멈추지 않고, 글 길이에 맞춰 몇 초 뒤 저절로 사라진다
  function showSay(name, text, face, toast, then) {
    if (toast && sayOpen()) return;   // 누르기를 기다리는 대화창이 떠 있으면 그것을 덮지 않는다
    if (then) sayThen = then;
    $('say').classList.toggle('toast', !!toast);
    $('say').innerHTML = `<img class="say-face" alt=""><b></b><span></span>`;
    $('say').querySelector('img').src = window.RPG.faceURL(face || name);
    $('say').querySelector('b').textContent = name;
    text = withWeapon(text);   // 글 속 {weapon} → 고른 무기 이름
    $('say').querySelector('span').textContent = text;
    clearTimeout(sayTimer);
    if (toast) {
      $('say').classList.remove('hidden');
      const ms = Math.min(7000, 2200 + String(text).length * 45); toastUntil = performance.now() + ms;
      sayTimer = setTimeout(() => { if ($('say').classList.contains('toast')) hideSay(); }, ms);
      return;
    }
    $('say').insertAdjacentHTML('beforeend', '<i class="say-next">▼ 눌러서 계속</i>');
    $('say').classList.remove('hidden'); $('say').parentElement.classList.add('saying');
    sayAt = performance.now(); held.clear(); window.RPG.stick(0, 0);
    if (window.RPG.exploring()) window.RPG.freeze(true);
  }
  // 컴퓨터: 선택지에 커서(▶)를 두고 ↑↓로 옮기고, 엔터·스페이스·X 로 고른다 (마우스·터치로 누르는 것도 그대로)
  const CHOICES = ['left', 'right'];   // 위·아래 순서
  let cursor = 0;
  function setCursor(i) {
    cursor = (i + CHOICES.length) % CHOICES.length;
    CHOICES.forEach((side, k) => $('btn-' + side).classList.toggle('cur', k === cursor));
  }
  const choosing = () => !$('screen-card').classList.contains('hidden') && !cardEl.querySelector('.choices').classList.contains('hidden')
    && !$('btn-left').disabled && $('quote-pop').classList.contains('hidden') && !window.Dex.isOpen();
  CHOICES.forEach((side, k) => $('btn-' + side).addEventListener('pointerenter', () => setCursor(k)));
  // 키보드를 쓰면 커서를 보여 주고, 화면을 만지면 숨긴다 (아이패드에서는 커서가 한쪽을 권하는 것처럼 보이지 않게)
  document.addEventListener('keydown', () => document.body.classList.add('kbd'), true);
  document.addEventListener('pointerdown', () => document.body.classList.remove('kbd'), true);
  document.addEventListener('keydown', e => {
    if (!choosing() || e.target.closest('input, textarea, select')) return;
    const k = e.key, x = e.code === 'KeyX' || ['x', 'X', 'ㅌ'].includes(k);
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's') {
      e.preventDefault(); e.stopImmediatePropagation();
      setCursor(cursor + (k === 'ArrowUp' || k === 'w' ? -1 : 1)); window.Sound.play('type');
    } else if ((k === 'Enter' || k === ' ' || x) && !e.repeat) {
      e.preventDefault(); e.stopImmediatePropagation();
      pick(CHOICES[cursor]);
    }
  }, true);
  document.addEventListener('keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && !$('btn-talk').classList.contains('hidden') && $('btn-next').classList.contains('hidden')
      && !$('screen-card').classList.contains('paging') && !e.target.closest('button, input, textarea, select, a')) {
      e.preventDefault(); window.RPG.talk();
    }
    // X 키(한글 자판이면 ㅌ, 같은 자리 키): ❗ 이야기 인물 옆이면 말 걸기, 그 밖에는 칼 휘두르기
    const xKey = e.code === 'KeyX' || ['x', 'X', 'ㅌ'].includes(e.key);
    if (xKey && !e.repeat && !(e.target.closest && e.target.closest('input, textarea, select'))) {
      if (window.RPG.nearTarget() || !$('btn-fight').classList.contains('hidden')) { e.preventDefault(); doAction(); }
    }
  });

  // 방향키 (화면 버튼, 키보드 화살표)
  // 조이스틱: 손잡이를 끈 방향·거리만큼 움직인다 (가운데에서 멀수록 빠르게)
  {
    const pad = $('dpad'), knob = pad.querySelector('.stick-knob');
    let pid = null;
    const move = e => {
      const r = pad.getBoundingClientRect(), max = r.width / 2 - knob.offsetWidth / 2;
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > max) { dx *= max / d; dy *= max / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      window.RPG.stick(dx / max, dy / max);
    };
    const end = () => { pid = null; pad.classList.remove('on'); knob.style.transform = ''; window.RPG.stick(0, 0); };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; pad.setPointerCapture(pid); pad.classList.add('on'); move(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => pad.addEventListener(ev, e => { if (e.pointerId === pid) end(); }));
  }
  // 키보드 화살표 (두 개를 함께 누르면 대각선)
  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const held = new Set();
  const keyStick = () => { let x = 0, y = 0; held.forEach(k => { x += KEYS[k][0]; y += KEYS[k][1]; }); window.RPG.stick(x, y); };
  document.addEventListener('keydown', e => { if (KEYS[e.key] && window.RPG.exploring()) { e.preventDefault(); held.add(e.key); keyStick(); } });
  document.addEventListener('keyup', e => { if (KEYS[e.key]) { held.delete(e.key); keyStick(); } });
  window.addEventListener('blur', () => { held.clear(); window.RPG.stick(0, 0); });

  $('btn-left').addEventListener('click', () => pick($('btn-left').dataset.side || 'left'));
  $('btn-right').addEventListener('click', () => pick($('btn-right').dataset.side || 'right'));
  $('btn-card-map').addEventListener('click', () => { applyThen(); step = null; pickToken++; window.RPG.stop(); showMap(); });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && window.Dex.isOpen()) window.Dex.close();
  });

  var pickToken = 0;   // 동작 재생 중 지도로 나가면 늦게 끝난 동작은 무시

  // ✋ 고른 뒤 학생이 직접 하는 일 (선택지의 task): 지도에서 걸어가 단추를 누르고, 다 하면 결과가 나온다
  let step = null;   // 지금 할 차례 (FIGHT.tasks 의 steps 한 줄)
  const tasksOf = () => { const F = window.FIGHT && window.FIGHT[state.islandId]; return (F && F.tasks) || {}; };
  function startTask(name, done) {
    const K = tasksOf()[name], token = ++pickToken;
    $('screen-card').classList.remove('acting', 'paging');
    talking = null; step = K.steps[0];
    window.RPG.task({ id: name, steps: K.steps,
      on: (i, s) => { step = K.steps[i] || null; if (step) seekText(); else $('seek').classList.add('hidden'); if (s.say) queueSay(s.who, s.say, null, true); },
      hint: () => queueSay('나', tasksOf().hint, null, true),
      cb: () => { step = null; if (token === pickToken) done(); } });
    showSeek(null);
  }
  function afterTask(side) {
    state.task = null;
    $('dpad').classList.add('hidden'); $('btn-fight').classList.add('hidden');
    $('btn-left').disabled = $('btn-right').disabled = false;
    pick(side, true);
  }

  function pick(side, did) {
    if ($('btn-left').disabled) return;
    $('btn-left').disabled = $('btn-right').disabled = true;
    const now = E.currentCard(state), btn = cardEl.querySelector(`.choices [data-side="${side}"]`);
    if (btn) btn.classList.add('picked');
    if (!did && now[side].task && view() === window.RPG) {   // 먼저 직접 해 본다
      window.Sound.play('tap');
      state.task = { id: now.id, side }; save();
      return startTask(now[side].task, () => afterTask(side));
    }
    $('screen-card').classList.add('acting');   // 가로 전체 화면: 동작이 보이게 대화창을 잠시 숨김
    window.Sound.play('tap');
    const res = E.choose(state, side);
    if (res.hunger) window.RPG.addHunger(res.hunger);   // 먹을 것을 나눠 줌 → 배부름 막대가 줄어듦
    // 마지막 카드였으면 바로 클리어를 기록한다 (동작·결과를 보는 중에 지도로 나가거나 새로고침해도 남도록)
    if (E.isIslandDone(state)) E.finishIsland(state);
    if (res.tax) { const L = natlog(); res.tax = Math.min(L.pouch, res.tax); L.pouch -= res.tax; }   // 🧺 세금: 식량 주머니에서 낸다
    if (res.over) res.then = null;   // 여기서 실패했으면 이어지는 일(주권자가 서는 것)은 일어나지 않는다
    if (res.then) thenSet = res.then.set;
    save();
    window.Dex.updateCount(state);

    // 섬 그림에서 선택 동작을 먼저 보여 주고, 끝나면 결과를 띄운다
    const token = ++pickToken;
    $('scene').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    view().play(res.act, () => { if (token === pickToken) showResult(res); }, did);
  }

  // 선택 결과: 대화창에서 한 장씩 넘겨 본다 (① 결과 → ② 💡 왜 그럴까?). 원전 카드를 얻었으면 마지막에 '획득!' 알림
  let pages = [], pageEnd = null;
  function showResult(res) {
    $('screen-card').classList.remove('acting');
    talking = null;
    if (res.dayCut && view() === window.RPG) window.RPG.spendDay(res.dayCut);   // ⏳ 성벽 공사로 그날 낮이 줄어든다
    // 섬 그림: 선택 결과가 반영된 모습 (이 카드의 인물은 그대로)
    updateScene(res.card);
    renderGauge();

    const data = E.island(state), g = data.gauge;
    const d = res.after - res.before;
    // 지킬 것(하트·자유)이 어떻게 바뀌었는지 한 줄로
    let chg, canChg = '';
    if (data.stake) {
      const dn = heartsLeft(data, res.after) - heartsLeft(data, res.before);
      chg = dn < 0 ? `<span class="chg down">${data.stake.name} ♥ ${fmtHearts(-dn)} 잃었어요</span>` : dn > 0 ? `<span class="chg up">${data.stake.name} ♥ ${fmtHearts(dn)} 되찾았어요</span>` : `<span class="chg">${data.stake.name} 그대로예요</span>`;
      const s2 = stake2Now(data);
      if (s2) { canChg = canChange(s2, state.snap ? state.snap.flags : [], res); chg += canChg; }
    } else chg = `${g.name} <b>${res.before} → ${res.after}</b> `
      + (d > 0 ? `<span class="chg down">▲ ${d} 커졌어요</span>` : d < 0 ? `<span class="chg up">▼ ${-d} 줄었어요</span>` : '<span class="chg">그대로예요</span>');
    // 결과 효과음: 잃으면 '쿵', 되찾으면 '띠링'
    {
      const dn = data.stake ? heartsLeft(data, res.after) - heartsLeft(data, res.before) : -d;
      window.Sound.play(dn < 0 ? 'hurt' : canChg.includes('chg down') ? 'free' : dn > 0 ? 'heal' : 'same');
    }

    const done = !res.over && E.isIslandDone(state);
    const finish = () => {
      if (res.over) return showGameOver();
      if (done) return showIslandEnd();
      // 🧩 생각 잇기: 정한 카드(chain.after) 뒤에 한 번
      if (res.card) missionStep('meet:' + res.card.id);   // 📋 오늘의 ❗ 인물을 만났다
      if (data.chain && res.card && res.card.id === data.chain.after) return showChain(data, () => { missionStep('chain'); renderCard(); });
      renderCard();
    };
    pages = [{ who: res.label, text: res.result, chg, face: '나' }];
    if (res.gaugeWhy) pages.push({ who: '💡 왜 그럴까?', text: res.gaugeWhy, face: data.thinker });
    // 이어지는 일(then): 결과를 다 읽은 뒤에 일어나고, 그때 섬 그림과 '할 수 있는 일'이 바뀐다
    if (res.then) pages.push({ who: '그 뒤…', text: res.then.text, face: '나', go() {
      const was = state.flags.slice(), s2 = stake2Now(data);
      applyThen(); updateScene(res.card); renderGauge();
      this.chg = s2 ? canChange(s2, was, res) : '';
    } });
    pages[pages.length - 1].last = res.over ? '왜 실패했을까? ▶' : done ? '섬 결과 보기 ▶' : '▼ 닫기';
    pageEnd = () => res.quote ? showQuotePop(res.quote, finish) : finish();
    nextPage();
  }
  // 대화창 얼굴 그림: 모든 말에 말하는 사람의 얼굴 (상황 설명·내 선택 결과는 나, 💡 왜 그럴까? 는 그 섬의 사상가)
  function setFace(name) {
    const ok = window.RPG.portrait(name, $('card-face'));
    $('card-face').classList.toggle('hidden', !ok);
    cardEl.classList.toggle('has-face', !!ok);
  }
  function nextPage() {
    const pg = pages.shift();
    if (!pg) { $('btn-next').classList.add('hidden'); $('screen-card').classList.remove('paging'); const f = pageEnd; pageEnd = null; if (f) f(); return; }
    if (pg.go) pg.go();
    cardEl.classList.remove('hidden');
    cardEl.querySelector('.choices').classList.add('hidden');
    $('screen-card').classList.add('paging');   // 결과를 넘기는 동안에는 💬 말 걸기 버튼을 숨긴다
    $('card-speaker').textContent = pg.who;
    setFace(pg.face);
    typeText($('card-text'), pg.text);
    $('card-chg').innerHTML = pg.chg || '';
    $('card-chg').classList.toggle('hidden', !pg.chg);
    $('btn-next').textContent = pg.last || '▼ 계속';
    $('btn-next').classList.remove('hidden');
    cardEl.classList.remove('enter'); void cardEl.offsetWidth; cardEl.classList.add('enter');
  }
  $('btn-next').addEventListener('click', () => nextPage());
  // 대화창을 넘기는 중이면 스페이스·엔터로도 넘긴다 (글자가 다 나오기 전이면 먼저 다 보여 줌)
  document.addEventListener('keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && !$('btn-next').classList.contains('hidden') && !$('screen-card').classList.contains('hidden')
      && $('quote-pop').classList.contains('hidden') && !e.target.closest('button, input, textarea, select, a')) {
      e.preventDefault();
      $('card-text').onclick();
    }
  });
  // X 키(ㅌ)로도 '계속': 원전 카드 알림 → 생각 잇기 끝 버튼 → 대화 넘기기 순서로 (도장 알림은 저절로 사라지고, X는 그대로 공격), 보이는 것 하나만 누른다
  document.addEventListener('keydown', e => {
    const xKey = e.code === 'KeyX' || ['x', 'X', 'ㅌ'].includes(e.key);
    if (!xKey || e.repeat || (e.target.closest && e.target.closest('input, textarea, select'))) return;
    const vis = id => $(id) && !$(id).classList.contains('hidden') && $(id).offsetParent !== null;
    let act = null;
    if (vis('quote-pop')) act = () => $('btn-quote-ok').click();
    else if (vis('chain')) { if (vis('btn-chain')) act = () => $('btn-chain').click(); else return; }
    else if (vis('btn-next') && !$('screen-card').classList.contains('hidden')) act = () => $('card-text').onclick();
    if (act) { e.preventDefault(); e.stopImmediatePropagation(); act(); }
  }, true);
  // 원전 카드 획득 알림 (사상가다운 선택을 했을 때만)
  function showQuotePop(id, then) {
    const q = window.QUOTES[id];
    $('quote-pop-body').innerHTML = `<b>${q.concept}</b><br>${q.text}<br><small>${q.source}</small>`;
    $('quote-pop').classList.remove('hidden');
    window.Sound.play('quote');
    $('btn-quote-ok').focus();
    $('btn-quote-ok').onclick = () => { $('quote-pop').classList.add('hidden'); then(); };
  }

  // ---------- 🧩 생각 잇기: 섞인 생각을 바른 순서대로 눌러 잇는다 ----------
  function showChain(data, then) {
    const C = data.chain, order = C.steps.map((_, i) => i);
    let next = 0;
    $('chain-title').textContent = C.title;
    $('chain-intro').innerHTML = `<span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span>${esc(C.intro)}`;
    $('chain-done').innerHTML = '';
    $('btn-chain').classList.add('hidden');
    const opts = $('chain-opts');
    opts.innerHTML = '';
    const mixed = order.slice().sort(() => Math.random() - 0.5);
    if (mixed[0] === 0 && mixed.length > 1) mixed.push(mixed.shift());   // 첫 칸에 정답이 오지 않게
    mixed.forEach(i => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = C.steps[i]; b.dataset.i = i;
      b.addEventListener('click', () => {
        if (+b.dataset.i !== next) {
          b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
          window.Sound.play('wrong');
          $('chain-intro').innerHTML = `<span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span>${esc(C.hint)}`;
          return;
        }
        next += 1;
        window.Sound.play('chain');
        const li = document.createElement('li'); li.textContent = C.steps[i]; $('chain-done').appendChild(li);
        b.remove();
        if (next === C.steps.length) {
          window.Sound.play('good');
          $('chain-intro').innerHTML = `<span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span>${esc(C.done)}`;
          $('btn-chain').textContent = C.button;
          $('btn-chain').classList.remove('hidden');
          $('btn-chain').focus();
        }
      });
      opts.appendChild(b);
    });
    $('btn-chain').onclick = () => { $('chain').classList.add('hidden'); then(); };
    $('chain').classList.remove('hidden');
  }

  // ---------- 섬 처음 안내 ----------
  let howHTML = null;   // '이렇게 해요' 원래 모양 (다른 섬에서 되돌릴 때)
  function showIntro(data) {
    $('intro-island').textContent = `${data.name} · ${data.emoji} ${data.thinker}`;
    $('intro-text').textContent = data.intro;
    // 홉스 섬처럼 짧은 안내(FIGHT.how)가 있으면: 사상가 얼굴 + 한마디, 목표 한 줄, 지킬 것 짧게, 조작 네 칸
    const F = window.FIGHT && window.FIGHT[state.islandId], howBox = $('intro-how1').closest('.intro-rule') || $('intro').querySelector('.how-rule');
    if (howHTML === null) { howBox.classList.add('how-rule'); howHTML = howBox.innerHTML; }
    $('intro').classList.toggle('compact', !!(F && F.how));
    if (F && F.how) {
      $('intro-island').textContent = data.name;   // '홉스 섬 · 홉스'는 같은 말이라 섬 이름만
      $('intro-text').innerHTML = `<img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}"><span>${esc(data.intro)}</span>`;
      const st = data.stake, s2 = data.stake2, row = (ic, name, txt) => `<dt>${ic} ${name}</dt><dd>${txt}</dd>`;
      $('intro-label').innerHTML = `<span class="intro-goal">${F.goal || ''}</span>`;
      $('intro-stakes').innerHTML = row('♥', st.name, st.short || st.desc) + (s2 && !s2.from ? row('🕊', s2.name, s2.short || s2.desc) : '');   // 나중에 나타나는 자유는 처음 안내에 넣지 않는다
      // 📖 한 장씩 넘겨 본다 (선생님: 한 번에 다 보여 주지 말고 뒷장을 넘기듯): 1 홉스 한마디 → 2 목표·지킬 것 → 3·4 이렇게 해요 두 칸씩
      const card = ([ic, b, t]) => `<div class="how-card"><span class="ic">${ic}</span><b>${b}</b><span>${t}</span></div>`;
      const half = Math.ceil(F.how.length / 2);
      introPages = [
        { show: ['intro-text'] },
        { show: ['stakes'] },
        { show: ['how'], how: F.how.slice(0, half).map(card).join('') },
        { show: ['how'], how: F.how.slice(half).map(card).join('') }];
      introBox = howBox;
      introPage(0);
      $('intro').classList.remove('hidden');
      $('btn-intro').focus();
      return;
    }
    introPages = null; introNav();
    howBox.innerHTML = howHTML;
    // 1) 지킬 것: 한 줄에 하나씩 (이름 + 뜻풀이)
    const st = data.stake, s2 = st && data.stake2;
    $('intro-label').textContent = st ? '이 섬에서 지킬 것' : '이 섬의 문제';
    const row = (name, desc) => `<dt>${name}</dt><dd>${desc}</dd>`;
    $('intro-stakes').innerHTML = st ? row(`♥ ${st.name}`, st.desc) + (s2 ? row(`🕊 ${s2.name}`, s2.desc) : '') : row(data.gauge.name, data.gauge.desc);
    // 2) 이렇게 해요: 하는 순서대로 세 줄
    const rpg = window.RPG.has(state.islandId);
    $('intro-how1').innerHTML = rpg ? '섬을 돌아다니며 <b>❗ 사람에게 💬 말을 걸어요.</b>' + (window.FIGHT && window.FIGHT[state.islandId] && window.FIGHT[state.islandId].intro ? ' ' + window.FIGHT[state.islandId].intro : '') : '상황을 읽고 <b>두 선택지 중 하나를 골라요.</b>';
    $('intro-how2').innerHTML = (rpg ? '두 선택 중 하나를 고르면 ' : '선택에 따라 ') + (st ? `<b>섬의 모습과 ♥${s2 ? '·🕊' : ''}</b>가 바뀌어요.` : '<b>섬의 모습과 게이지</b>가 바뀌어요.');
    $('intro-how3').innerHTML = (s2 ? '<b>♥나 🕊 중 하나라도 0칸이 되면</b>' : st ? '<b>♥가 모두 사라지면</b>' : '게이지가 <b>100</b>이 되면') + ` 실패! ${data.thinker}가 이유를 알려 줘요.`;
    $('intro').classList.remove('hidden');
    $('btn-intro').focus();
  }
  // 처음 안내를 장으로 나눠 볼 때 (홉스 섬): introPages 가 있으면 '다음 ▶'으로 넘기고, 마지막 장에서 '시작하기'
  let introPages = null, introPg = 0, introBox = null;
  function introPage(i) {
    introPg = Math.max(0, Math.min(introPages.length - 1, i));
    const P = introPages[introPg], stakesBox = $('intro-stakes').closest('.intro-rule');
    $('intro-text').classList.toggle('hidden', !P.show.includes('intro-text'));
    stakesBox.classList.toggle('hidden', !P.show.includes('stakes'));
    introBox.classList.toggle('hidden', !P.show.includes('how'));
    if (P.how) introBox.innerHTML = `<p class="intro-head">이렇게 해요 (${introPg - 1}/2)</p><div class="how-grid">${P.how}</div>`;
    introNav();
    $('btn-intro').focus();
  }
  function introNav() {
    const on = !!introPages, last = !on || introPg >= introPages.length - 1;
    $('btn-intro').textContent = last ? '시작하기' : '다음 ▶';
    $('btn-intro-prev').classList.toggle('hidden', !on || introPg === 0);
    $('intro-dots').classList.toggle('hidden', !on);
    if (on) $('intro-dots').textContent = introPages.map((_, k) => (k === introPg ? '●' : '○')).join(' ');
    if (!on) ['intro-text'].forEach(id => $(id).classList.remove('hidden'));
    if (!on) $('intro-stakes').closest('.intro-rule').classList.remove('hidden');
    if (!on && introBox) introBox.classList.remove('hidden');
  }
  $('btn-intro').addEventListener('click', () => {
    if (introPages && introPg < introPages.length - 1) { introPage(introPg + 1); window.Sound.play('tap'); return; }
    $('intro').classList.add('hidden');
  });
  $('btn-intro-prev').addEventListener('click', () => { if (introPages) introPage(introPg - 1); });
  document.addEventListener('keydown', e => {   // 화살표로도 넘김
    if ($('intro').classList.contains('hidden') || !introPages) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); $('btn-intro').click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); introPage(introPg - 1); }
  });

  // ---------- 게임 오버 ----------
  function showGameOver() {
    // 지도를 보고 있었으면: 그 자리에서 주인공이 쓰러지고, 화면이 붉게 어두워진 뒤 같은 화면 위에 실패 창이 뜬다 (메뉴 화면으로 튕기지 않게)
    const onMap = !$('screen-card').classList.contains('hidden');
    window.Sound.music(null);
    if (onMap) {
      window.RPG.faint(); cardEl.classList.add('hidden'); $('btn-next').classList.add('hidden');
      $('screen-card').classList.add('fainted');
      setTimeout(() => window.Sound.play('hurt'), 80);
      setTimeout(() => overPanel(true), 2300);
      return;
    }
    window.RPG.stop();
    overPanel(false);
  }
  function overPanel(pop) {
    hideSay();   // 쓰러진 까닭을 보여 주던 말풍선은 실패 창이 뜰 때 닫는다 (떠 있으면 버튼 누르기를 가로챔)
    const data = E.island(state);
    $('over-emoji').textContent = data.emoji;
    const byOrder = state.overBy === 'order' && data.stake2;
    $('over-title').textContent = byOrder ? data.stake2.overTitle : data.stake ? (data.stake.overTitle || `${data.stake.name}(♥)을 모두 잃었어요`) : `${data.gauge.name} 게이지가 100이 되었어요`;
    $('over-text').innerHTML = `<span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span>${byOrder ? data.stake2.gameOver : data.gameOver}`;
    const from = E.retryFrom(state);
    $('btn-retry').classList.toggle('hidden', !from);
    $('btn-retry').textContent = from === 'day' ? '오늘 아침부터 다시 하기' : '이 장면부터 다시 하기';
    setTimeout(() => window.Sound.play('over'), 120);
    $('retry-hint').textContent = from && data.stake ? '다시 하면 부족한 목숨을 3칸까지 채워 줘요. 원전 카드는 그대로 남아요.' : '지금까지 얻은 원전 카드는 그대로 남아요.';
    $('screen-over').classList.toggle('as-pop', pop);
    if (pop) { $('screen-over').classList.remove('hidden'); $('btn-retry').focus(); }
    else show('screen-over');
  }

  // 실패한 카드 직전으로 돌아가 다시 고른다
  $('btn-retry').addEventListener('click', () => {
    $('screen-card').classList.remove('fainted');
    E.retryCard(state);
    forceInstant = true;
    save();
    enterCards();
  });
  $('btn-retry-island').addEventListener('click', () => {
    $('screen-card').classList.remove('fainted');
    E.startIsland(state, state.islandId);
    save();
    enterCards();
  });

  // ---------- 섬 결과 ----------
  // 홉스 섬: 무엇을 할 자유를 내려놓고 목숨을 얼마나 얻었는지
  function tradeText(data) {
    const s2 = data.stake2, gave = s2.can.filter(c => ['off', 'part'].includes(canState(c, state.flags))).map(c => `${c.icon} ${c.name}${canState(c, state.flags) === 'part' ? ' 일부' : ''}`);
    const dh = heartsLeft(data, state.gauge) - heartsLeft(data, data.gauge.start);
    const h = dh > 0 ? `목숨 ${fmtHearts(dh)}을 얻었어요` : dh < 0 ? `목숨은 ${fmtHearts(-dh)} 잃었어요` : '목숨은 그대로예요';
    const safe = s2.can.filter(c => c.off && canState(c, state.flags) === 'off' && c.gain).map(c => c.gain + ' · ').join('');
    return `⚖️ 내려놓은 자유: <b>${gave.join(', ') || '없음'}</b><br>얻은 것: <b>${safe}${h}</b><br>${s2.trade || ''}`;
  }

  function showIslandEnd() {
    window.RPG.stop(); window.Sound.music('calm');
    const data = E.island(state);
    $('end-title').textContent = `${data.emoji} ${data.name} 클리어!`;
    setTimeout(() => window.Sound.play('clear'), 120);

    // 나의 자연상태 기록: 걸어 다니며 한 일을 세어 보여 주고, 사상가의 눈으로 한 줄씩 풀어 준다 (FIGHT[섬].log 가 있는 섬만)
    const LG = window.FIGHT && window.FIGHT[state.islandId] && window.FIGHT[state.islandId].log;
    $('end-log-panel').classList.toggle('hidden', !LG);
    if (LG) {
      const L = natlog(), M = window.FIGHT[state.islandId].misery;
      const row = k => `<div class="log-item"><span class="log-ico">${LG.items[k][0]}</span><span class="log-name">${LG.items[k][1]}</span><b class="log-n">${L[k] || 0}${k === 'dead' || k === 'killed' ? '명' : '번'}</b></div>`;
      // 📜 다섯 도장과 원전 문장 (data/quotes.js 의 hobbes-1 보충 문장)
      const q = window.QUOTES['hobbes-1'];
      const stamps = M ? `<p><b>📜 ${M.title}: 도장 ${Object.keys(L.stamps).length} / 5</b></p><div class="end-stamps">${['lonely', 'poor', 'nasty', 'brute', 'short'].map(k => `<span class="st ${L.stamps[k] ? 'got' : ''}">${M[k].word}</span>`).join('')}</div>`
        + (q && q.extra ? `<p class="hint">“${esc(q.extra)}” — ${q.source}</p>` : '') : '';
      const say = Object.keys(LG.read).filter(k => k === 'end' || (k.endsWith('0') ? !L[k.slice(0, -1)] : L[k]) ).map(k => `<li>${withWeapon(LG.read[k].replace('{n}', L[k.replace(/0$/, '')]))}</li>`);
      $('end-log').innerHTML = stamps + `<div class="log-grid">${Object.keys(LG.items).map(row).join('')}</div>
        <div class="speech"><span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span><ul class="log-read">${say.join('')}</ul></div>`;
    }
    // 화면에 보이는 칸만 차례로 번호를 붙인다
    let pn = 0;
    document.querySelectorAll('#screen-island-end .panel').forEach(p => { if (!p.classList.contains('hidden')) { const h = p.querySelector('h3'); h.textContent = `${++pn}. ${h.dataset.t || (h.dataset.t = h.textContent.replace(/^\d+\.\s*/, ''))}`; } });

    // 계약 정리
    const c = data.contract;
    $('end-contract').innerHTML = `
      <p class="speech"><span class="speaker"><img class="face" alt="" src="${window.RPG.faceURL(data.thinker)}">${data.emoji} ${data.thinker}</span>${c.speech}</p>
      <dl class="contract">
        ${data.stake2 ? `</dl><p class="trade">${tradeText(data)}</p><dl class="contract">` : ''}
        <dt>누구에게</dt><dd>${c.who}</dd>
        <dt>얼마나</dt><dd>${c.how}</dd>
        <dt>계약 목적</dt><dd>${c.goal}</dd>
        <dt>저항권</dt><dd>${c.resist}</dd>
      </dl>`;

    // 2. 이해도와 다르게 고른 선택
    $('end-score').textContent = `${data.thinker} 이해도 ${E.score(state)}%`;
    const misses = E.misses(state);
    $('end-misses').innerHTML = misses.length
      ? `<p><b>🤔 ${data.thinker}라면 다르게 골랐을 선택</b></p>` + misses.map(card =>
          `<div class="miss"><p class="miss-q">${card.emoji} ${card.text}</p>
           <p>${data.thinker}의 선택: <b>${card[card.thinker].label}</b></p>
           <p class="why">${card.why}</p></div>`).join('')
      : `<p>모든 선택이 ${data.thinker}다웠어요! 🎉</p>`;

    // 3. 확인 문제
    const next = $('btn-end-next');
    next.disabled = true;
    $('end-hint').classList.remove('hidden');
    window.Checks.render($('end-check'), state.islandId, () => {
      next.disabled = false;
      $('end-hint').classList.add('hidden');
    });

    // 4. 원전 카드
    const mine = state.quotes.filter(id => window.QUOTES[id] && window.QUOTES[id].island === state.islandId);
    const all = Object.keys(window.QUOTES).filter(id => window.QUOTES[id].island === state.islandId).length;
    $('end-quotes').innerHTML = (mine.length
      ? mine.map(id => window.UI.quoteHTML(window.QUOTES[id])).join('')
      : '<p>아직 없어요.</p>')
      + (mine.length < all ? `<p class="hint">${all - mine.length}장을 더 얻을 수 있어요. 섬을 다시 하면서 ${data.thinker}다운 선택을 해 보세요.</p>` : '');

    next.textContent = E.allCleared(state) && !state.quiz.result ? '종합 퀴즈로 ▶' : '지도로 ▶';
    show('screen-island-end');
  }

  $('btn-end-next').addEventListener('click', () => {
    if (E.allCleared(state) && !state.quiz.result) return showQuiz();
    showMap();
  });

  // ---------- 종합 퀴즈 → 성찰 → 최종 결과 ----------
  function goFinalStep() {
    if (!state.quiz.result) return showQuiz();
    if (!state.essaysDone) return showEssay();
    showFinal();
  }

  function showQuiz() {
    window.FinalQuiz.init(state, save, () => {});
    if (!state.quiz.result) {
      $('btn-grade').classList.remove('hidden');
      $('quiz-result').classList.add('hidden');
      $('btn-to-essay').classList.add('hidden');
    }
    show('screen-quiz');
  }

  window.FinalQuiz.bindTable();
  $('btn-grade').addEventListener('click', () => window.FinalQuiz.grade());
  $('btn-to-essay').addEventListener('click', showEssay);

  function showEssay() {
    $('essay-list').innerHTML = window.QUIZ.essays.map((q, i) => `
      <label class="essay">
        <span class="check-q">${i + 1}. ${q}</span>
        <textarea data-i="${i}" rows="6" placeholder="두세 문장 이상 써 주세요.">${esc(state.essays[i] || '')}</textarea>
      </label>`).join('');
    $('essay-msg').textContent = '';
    show('screen-essay');
  }

  $('essay-list').addEventListener('input', e => {
    if (e.target.tagName !== 'TEXTAREA') return;
    state.essays[Number(e.target.dataset.i)] = e.target.value;
    save();
  });

  $('btn-essay-done').addEventListener('click', () => {
    const short = state.essays.findIndex(t => (t || '').trim().length < 10);
    if (short !== -1) {
      $('essay-msg').textContent = `${short + 1}번 문항을 조금 더 써 주세요. (10자 이상)`;
      return;
    }
    state.essaysDone = true;
    save();
    showFinal();
  });

  function showFinal() {
    const v = window.Submit.values(state, player);
    $('final-summary').innerHTML = `
      <p><b>${esc(v.studentId)} ${esc(v.name)}</b></p>
      <dl class="contract">
        <dt>😰 홉스 이해도</dt><dd>${v.hobbes}</dd>
        <dt>🎩 로크 이해도</dt><dd>${v.locke}</dd>
        <dt>🌿 루소 이해도</dt><dd>${v.rousseau}</dd>
        <dt>📝 종합 퀴즈</dt><dd>${v.quizScore}</dd>
        <dt>❌ 틀린 문항</dt><dd>${esc(v.wrong)}</dd>
        <dt>📜 원전 카드</dt><dd>${state.quotes.length}/${window.Dex.total()}</dd>
      </dl>
      <p><b>성찰 1.</b> ${esc(window.QUIZ.essays[0])}</p><p class="essay-text">${esc(v.essay1)}</p>
      <p><b>성찰 2.</b> ${esc(window.QUIZ.essays[1])}</p><p class="essay-text">${esc(v.essay2)}</p>`;
    show('screen-final');
    if (state.submitted) {
      setStatus('ok', '✅ 이미 구글 폼으로 제출했어요.');
      $('btn-resubmit').classList.remove('hidden');
    } else {
      doSubmit();
    }
  }

  function setStatus(kind, text) {
    const box = $('submit-status');
    box.className = 'status ' + kind;
    box.textContent = text;
  }

  async function doSubmit() {
    $('btn-resubmit').classList.add('hidden');
    if (player && player.test) return setStatus('ok', '🧪 선생님 시험 모드라 구글 폼으로 보내지 않았어요.');
    setStatus('wait', '⏳ 결과를 선생님께 제출하는 중이에요…');
    const result = await window.Submit.send(window.Submit.values(state, player));
    if (result === 'ok') {
      state.submitted = true;
      save();
      setStatus('ok', '✅ 제출했어요! 수고했어요.');
    } else if (result === 'not-configured') {
      setStatus('bad', '📸 아직 제출 기능이 연결되지 않았어요. 이 화면을 캡처해서 선생님께 보여 주세요.');
      $('btn-resubmit').classList.remove('hidden');
    } else {
      setStatus('bad', '❌ 제출하지 못했어요. 인터넷 연결을 확인하고 "다시 제출하기"를 누르세요. 그래도 안 되면 이 화면을 캡처해서 선생님께 보여 주세요.');
      $('btn-resubmit').classList.remove('hidden');
    }
  }

  $('btn-resubmit').addEventListener('click', doSubmit);

  // ---------- 원전 카드 도감 ----------
  document.addEventListener('click', e => {
    if (e.target.closest('.dex-open')) window.Dex.open(state);
  });
  $('dex-close').addEventListener('click', () => window.Dex.close());
  $('dex').addEventListener('click', e => { if (e.target.id === 'dex') window.Dex.close(); });

  window.Dex.updateCount(state);
  show('screen-start');
})();
