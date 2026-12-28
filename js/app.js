// 시작점: 화면 전환과 버튼 연결
(function () {
  const $ = id => document.getElementById(id);
  const statsEl = $('stats');
  const cardEl = $('card');

  let state = window.Storage.load();
  let player = null;          // 학번·이름은 메모리에만 (기기에 저장 안 함)
  let afterOverlay = null;    // 결과 창의 '다음' 버튼이 할 일

  // ---------- 화면 전환 ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    $(id).classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function save() { window.Storage.save(state); }

  // ---------- 시작 화면 ----------
  function hasProgress(s) {
    return s && (s.islandId || Object.keys(s.cleared || {}).length || (s.quotes || []).length);
  }

  if (hasProgress(state)) {
    $('btn-start').textContent = '이어서 하기';
    $('btn-reset').classList.remove('hidden');
  }

  // 실수로 누르지 않게 두 번 눌러야 지워짐 (일부 환경에서는 confirm 창이 막혀 있음)
  let resetArmed = false;
  $('btn-reset').addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      $('btn-reset').textContent = '원전 카드까지 모두 지워져요. 한 번 더 누르면 처음부터!';
      return;
    }
    resetArmed = false;
    $('btn-reset').textContent = '처음부터 다시 하기';
    window.Storage.clear();
    state = null;
    $('btn-start').textContent = '시작하기';
    $('btn-reset').classList.add('hidden');
  });

  $('start-form').addEventListener('submit', e => {
    e.preventDefault();
    player = { id: $('input-id').value.trim(), name: $('input-name').value.trim() };
    if (!state) state = window.Engine.newState();

    if (isPlaying()) route(); else showMap();
  });

  // 섬을 진행하는 중인가 (첫 카드를 고른 뒤부터 섬 결과 전까지)
  function isPlaying() {
    return !!state.islandId && state.phase !== 'end' && !(state.phase === 'cards' && state.index === 0);
  }

  // 저장된 단계에 맞는 화면을 연다
  function route() {
    ({ cards: enterCards, contract: showContract, crisis: showCrisis, broken: showVerdict,
       survived: showVerdict, predict: showPredict, end: showIslandEnd })[state.phase]();
  }

  // ---------- 지도 ----------
  function showMap() {
    const E = window.Engine;
    $('island-list').innerHTML = E.ISLAND_ORDER.map(id => {
      const ready = !!window.CARDS[id];
      const open = ready && E.isUnlocked(state, id);
      const cleared = state.cleared[id];
      let status = '🔒 앞 섬을 클리어하면 열려요';
      if (!ready && E.isUnlocked(state, id)) status = '🚧 준비 중';
      else if (state.islandId === id && isPlaying()) status = '▶ 이어서 하기';
      else if (cleared) status = `✅ 클리어 · ${window.CARDS[id].thinker} 이해도 ${cleared.score}%`;
      else if (open) status = '▶ 출발!';
      return `<button class="island ${open ? '' : 'locked'}" data-id="${id}" ${open ? '' : 'disabled'}>
        <span class="island-name">${E.ISLAND_LABELS[id]}</span>
        <span class="island-status">${status}</span>
      </button>`;
    }).join('');
    show('screen-map');
  }

  $('island-list').addEventListener('click', e => {
    const btn = e.target.closest('.island');
    if (!btn || btn.disabled) return;
    const id = btn.dataset.id;
    if (state.islandId === id && isPlaying()) return route();
    window.Engine.startIsland(state, id);
    save();
    enterCards();
    openOverlay({ comment: window.CARDS[id].intro, btn: '시작 ▶' });
  });

  // ---------- 1막 카드 ----------
  function enterCards() {
    window.Stats.build(statsEl);
    window.Stats.update(statsEl, state.stats);
    show('screen-card');
    renderCard();
  }

  function renderCard() {
    const E = window.Engine;
    const card = E.currentCard(state);
    const total = E.island(state).cards.length;
    $('card-count').textContent = `${state.index + 1} / ${total}`;
    $('card-stage').textContent = card.stage;
    $('card-emoji').textContent = card.emoji;
    $('card-text').textContent = card.text;

    ['left', 'right'].forEach(side => {
      const btn = $('btn-' + side);
      const arrow = side === 'left' ? '◀ ' : '';
      const arrowR = side === 'right' ? ' ▶' : '';
      btn.innerHTML = `<span class="choice-label">${arrow}${card[side].label}${arrowR}</span>
        <span class="choice-dots">${window.Stats.dotsText(E.previewKeys(card, side))}</span>`;
      btn.disabled = false;
    });

    cardEl.className = 'card enter';
    cardEl.style.transform = '';
    setLean(null);
  }

  function setLean(side) {
    cardEl.classList.toggle('lean-l', side === 'left');
    cardEl.classList.toggle('lean-r', side === 'right');
    const card = window.Engine.currentCard(state);
    const label = $('lean-label');
    label.textContent = side && card ? (side === 'left' ? '◀ ' + card.left.label : card.right.label + ' ▶') : '';
    label.classList.toggle('show', !!(side && card));
    window.Stats.preview(statsEl, side && card ? window.Engine.previewKeys(card, side) : null);
  }

  // 등장 애니메이션이 끝나면 끌기 변형이 바로 보이게 함
  cardEl.addEventListener('animationend', () => cardEl.classList.remove('enter'));
  cardEl.addEventListener('pointerdown', () => cardEl.classList.remove('enter'));

  window.Swipe.attach(cardEl, {
    onMove: side => setLean(side),
    onRelease: side => { if (side) pick(side); else setLean(null); }
  });

  $('btn-left').addEventListener('click', () => pick('left'));
  $('btn-right').addEventListener('click', () => pick('right'));

  document.addEventListener('keydown', e => {
    const onCard = !$('screen-card').classList.contains('hidden') && $('result').classList.contains('hidden');
    if (!onCard) return;
    if (e.key === 'ArrowLeft') pick('left');
    if (e.key === 'ArrowRight') pick('right');
  });

  function pick(side) {
    if (cardEl.classList.contains('locked')) return;
    cardEl.classList.add('locked', 'fly-' + side);
    $('btn-left').disabled = $('btn-right').disabled = true;
    window.Stats.preview(statsEl, null);

    const res = window.Engine.choose(state, side);
    save();
    window.Stats.update(statsEl, state.stats, res.changes);

    setTimeout(() => {
      openOverlay({ text: res.result, changes: res.changes, comment: res.comment, next: () => {
        if (!res.done) return renderCard();
        openOverlay({ comment: window.Engine.island(state).outro, quote: res.quote, btn: '계약서 쓰러 가기 ▶', next: showContract });
      } });
    }, 250);
  }

  // ---------- 결과 창 ----------
  // head: 맨 위 한 줄, text: 상황, changes: 지표 변화, comment: 사상가의 말, quote: 원전 카드 id
  function openOverlay({ head, text, changes, comment, quote, btn, next }) {
    const fill = (id, html) => { $(id).innerHTML = html || ''; $(id).classList.toggle('hidden', !html); };
    fill('result-head', head);
    fill('result-text', text);
    fill('result-changes', changes && window.Stats.changesHTML(changes));
    fill('result-comment', comment && speakerHTML() + comment);
    const q = quote && window.QUOTES[quote];
    fill('result-quote', q && `<b>🃏 원전 카드 획득! · ${q.concept}</b><br>${q.text}<br><small>${q.source}</small>`);
    $('btn-next').textContent = btn || '다음 ▶';
    $('result').classList.remove('hidden');
    afterOverlay = next || null;
    $('btn-next').focus();
  }

  function speakerHTML() {
    const data = window.Engine.island(state);
    return `<span class="speaker">${data.emoji} ${data.thinker}</span>`;
  }

  $('btn-next').addEventListener('click', () => {
    $('result').classList.add('hidden');
    const next = afterOverlay;
    afterOverlay = null;
    if (next) next();
  });

  // ---------- 2막 계약서 ----------
  let draft = {};

  function showContract() {
    const again = !!state.previous;
    draft = Object.assign({}, state.previous);
    $('contract-title').textContent = again ? '조항 하나만 고쳐 봐요' : '우리 섬의 계약서';
    $('contract-sub').textContent = again
      ? '다른 조항을 누르면 앞서 바꾼 것은 원래대로 돌아가요.'
      : '정답은 없어요. 이 계약으로 위기 3개를 버텨야 해요.';
    renderClauses();
    show('screen-contract');
  }

  function renderClauses() {
    $('clauses').innerHTML = window.CLAUSES.map(c => {
      const changed = state.previous && state.previous[c.id] !== draft[c.id];
      return `<div class="clause ${changed ? 'changed' : ''}">
        <h3>${c.no} ${c.title}${changed ? ' <span class="tag">바꿈</span>' : ''}</h3>
        ${c.options.map(o => `<button type="button" class="option" data-clause="${c.id}" data-option="${o.id}" aria-pressed="${draft[c.id] === o.id}">
          <b>${o.label}</b><small>${o.desc}</small></button>`).join('')}
      </div>`;
    }).join('');
    $('btn-sign').disabled = !window.Engine.canSign(state, draft);
  }

  $('clauses').addEventListener('click', e => {
    const btn = e.target.closest('.option');
    if (!btn) return;
    const { clause, option } = btn.dataset;
    if (state.previous) draft = Object.assign({}, state.previous); // 한 번에 하나만 바꾸기
    draft[clause] = option;
    renderClauses();
    const again = $('clauses').querySelector(`[data-clause="${clause}"][data-option="${option}"]`);
    again.focus({ preventScroll: true });
  });

  $('btn-sign').addEventListener('click', () => {
    const res = window.Engine.sign(state, draft);
    save();
    showCrisis();
    openOverlay({ head: '✍️ 계약 성립!', text: res.result, changes: res.changes, btn: '첫 번째 위기 ▶' });
  });

  // ---------- 3막 위기 ----------
  function showCrisis() {
    const E = window.Engine;
    const crisis = E.currentCrisis(state);
    window.Stats.build($('crisis-stats'));
    window.Stats.update($('crisis-stats'), state.stats);
    $('crisis-count').textContent = `3막 · 위기 ${state.index + 1} / ${E.rules(state).crises.length}`;
    $('crisis-title').textContent = crisis.title;
    $('crisis-emoji').textContent = crisis.emoji;
    $('crisis-text').textContent = E.fill(state, crisis.text);
    $('crisis-contract').innerHTML = '<b>내 계약서</b>' + window.CLAUSES.map(c =>
      `<div>${c.no} ${E.option(c.id, state.contract[c.id]).label}</div>`).join('');
    $('btn-face').disabled = false;
    show('screen-crisis');
  }

  $('btn-face').addEventListener('click', () => {
    const E = window.Engine;
    $('btn-face').disabled = true;
    const res = E.face(state);
    save();
    window.Stats.update($('crisis-stats'), state.stats, res.changes);
    const clause = E.clause(res.clause);
    openOverlay({
      head: `조항 ${clause.no} ‘${E.option(clause.id, state.contract[clause.id]).label}’ 때문에…`,
      text: res.result + (res.neighbor ? `<br><br>${res.neighbor}` : ''),
      changes: res.changes, comment: res.comment, next: route
    });
  });

  function showVerdict() {
    const E = window.Engine;
    const rules = E.rules(state);
    const broken = state.phase === 'broken';
    $('verdict-emoji').textContent = broken ? '💥' : '🏰';
    $('verdict-title').textContent = broken
      ? `계약이 무너졌어요 (${window.Stats.INFO[state.over].emoji} ${window.Stats.INFO[state.over].name} 0)`
      : `${state.tries}번째 계약으로 버텼어요!`;
    $('verdict-log').innerHTML = rules.crises.map((c, i) => {
      const entry = state.log[i];
      const clause = E.clause(c.clause);
      return `<div>${entry ? (entry.ok ? '✅' : '💥') : '▫️'} ${c.title} <small>${clause.no} ${E.option(clause.id, state.contract[clause.id]).label}</small></div>`;
    }).join('');
    $('verdict-text').innerHTML = speakerHTML() + (broken ? rules.broken[state.over] : rules.survived);
    $('btn-verdict').textContent = broken ? '조항 하나 고쳐 다시 도전 ▶' : `${E.island(state).thinker}의 계약서 예측하기 ▶`;
    $('btn-experiment').classList.toggle('hidden', broken);
    show('screen-verdict');
  }

  function rewrite() {
    window.Engine.reopen(state);
    save();
    showContract();
  }

  $('btn-verdict').addEventListener('click', () => {
    if (state.phase === 'broken') return rewrite();
    window.Engine.startPredict(state);
    save();
    showPredict();
  });
  $('btn-experiment').addEventListener('click', rewrite);

  // ---------- 4막 예측 ----------
  function showPredict() {
    const E = window.Engine;
    const q = E.currentQuestion(state);
    $('predict-count').textContent = `4막 · 예측 ${state.answers.length + 1} / ${E.questions(state).length}`;
    $('predict-emoji').textContent = E.island(state).emoji;
    $('predict-question').textContent = q.question;
    $('predict-options').innerHTML = E.questionView(state, q).options.map((label, i) =>
      `<button type="button" class="option" data-i="${i}"><b>${label}</b></button>`).join('');
    show('screen-predict');
  }

  $('predict-options').addEventListener('click', e => {
    const btn = e.target.closest('.option');
    if (!btn || btn.disabled) return;
    $('predict-options').querySelectorAll('.option').forEach(b => { b.disabled = true; });
    const res = window.Engine.answer(state, Number(btn.dataset.i));
    save();
    openOverlay({
      head: res.ok ? '⭕ 예측 성공!' : `❌ 아쉬워요. 답은 <b>${res.right}</b>`,
      text: res.explain, quote: res.quote, next: route
    });
  });

  // ---------- 섬 결과 ----------
  function showIslandEnd() {
    const E = window.Engine;
    const data = E.island(state);
    const answer = E.rules(state).answer;
    const notes = E.rules(state).answerNotes || {};
    $('end-title').textContent = `${data.emoji} ${data.name} 클리어!`;
    $('end-score').textContent = `${data.thinker} 이해도 ${E.score(state)}%`;

    const same = window.CLAUSES.filter(c => state.contract[c.id] === answer[c.id]).length;
    $('end-compare').innerHTML = `<table class="compare">
      <tr><th>조항</th><th>나</th><th>${data.thinker}</th></tr>
      ${window.CLAUSES.map(c => `<tr class="${state.contract[c.id] === answer[c.id] ? 'same' : ''}">
        <th>${c.no} ${c.title}</th>
        <td>${E.option(c.id, state.contract[c.id]).label}</td>
        <td>${E.option(c.id, answer[c.id]).label}${notes[c.id] ? `<br><small>${notes[c.id]}</small>` : ''}</td></tr>`).join('')}
    </table><p class="hint">조항 3개 중 ${same}개가 같아요. 다르다고 틀린 것은 아니에요. 나는 무엇을 더 중요하게 여겼나요?</p>`;

    $('end-quotes').innerHTML = state.quotes
      .map(id => window.QUOTES[id])
      .filter(q => q && q.island === state.islandId)
      .map(q => `<div class="quote-card"><b>${q.concept}</b><p>${q.text}</p>${q.extra ? `<p class="extra">${q.extra}</p>` : ''}<small>${q.source}</small></div>`)
      .join('');
    show('screen-island-end');
  }

  $('btn-to-map').addEventListener('click', showMap);

  show('screen-start');
})();
