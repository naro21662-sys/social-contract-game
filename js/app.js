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

    if (state.over) return showGameOver();
    if (state.islandId && state.index > 0 && !window.Engine.isIslandDone(state)) return enterCards();
    showMap();
  });

  // ---------- 지도 ----------
  function showMap() {
    const E = window.Engine;
    $('island-list').innerHTML = E.ISLAND_ORDER.map(id => {
      const ready = !!window.CARDS[id];
      const open = ready && E.isUnlocked(state, id);
      const cleared = state.cleared[id];
      let status = '🔒 앞 섬을 클리어하면 열려요';
      if (!ready && E.isUnlocked(state, id)) status = '🚧 준비 중';
      else if (cleared) status = `✅ 클리어 · ${window.CARDS[id].thinker} 이해도 ${cleared.score}%`;
      else if (open && state.islandId === id && state.index > 0) status = `▶ 이어서 하기 (${state.index}/${window.CARDS[id].cards.length})`;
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
    const E = window.Engine;
    const resuming = state.islandId === id && state.index > 0 && !E.isIslandDone(state) && !state.over;
    if (!resuming) {
      E.startIsland(state, id);
      save();
      enterCards();
      const data = window.CARDS[id];
      openOverlay(`<span class="speaker">${data.emoji} ${data.thinker}</span>${data.intro}`, '', '', '시작 ▶', null);
    } else {
      enterCards();
    }
  });

  // ---------- 카드 ----------
  function enterCards() {
    window.Stats.build(statsEl);
    window.Stats.update(statsEl, state.stats);
    $('island-name').textContent = window.Engine.island(state).name;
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

    let quoteHTML = '';
    if (res.quote) {
      const q = window.QUOTES[res.quote];
      quoteHTML = `<b>📜 원전 카드 획득! · ${q.concept}</b><br>${q.text}<br><small>${q.source}</small>`;
    }

    setTimeout(() => {
      openOverlay(res.result, window.Stats.changesHTML(res.changes), quoteHTML, '다음 ▶', () => {
        if (res.over) return showGameOver();
        if (window.Engine.isIslandDone(state)) {
          window.Engine.finishIsland(state);
          save();
          return showIslandEnd();
        }
        renderCard();
      });
    }, 250);
  }

  // ---------- 결과 창 ----------
  function openOverlay(text, changesHTML, quoteHTML, btnText, next) {
    $('result-text').innerHTML = text;
    $('result-changes').innerHTML = changesHTML;
    $('result-quote').innerHTML = quoteHTML;
    $('result-quote').classList.toggle('hidden', !quoteHTML);
    $('btn-next').textContent = btnText;
    $('result').classList.remove('hidden');
    afterOverlay = next;
    $('btn-next').focus();
  }

  $('btn-next').addEventListener('click', () => {
    $('result').classList.add('hidden');
    const next = afterOverlay;
    afterOverlay = null;
    if (next) next();
  });

  // ---------- 게임 오버 ----------
  function showGameOver() {
    const data = window.Engine.island(state);
    const info = window.Stats.INFO[state.over];
    $('over-emoji').textContent = data.emoji;
    $('over-title').textContent = `${info.emoji} ${info.name}이(가) 0이 되었어요`;
    $('over-text').innerHTML = `<span class="speaker">${data.emoji} ${data.thinker}</span>${data.gameOver[state.over]}`;
    show('screen-over');
  }

  $('btn-retry').addEventListener('click', () => {
    window.Engine.startIsland(state, state.islandId);
    save();
    enterCards();
  });

  // ---------- 섬 결과 (기본형, 2단계에서 계약 정리·확인 문제 추가) ----------
  function showIslandEnd() {
    const E = window.Engine;
    const data = E.island(state);
    $('end-title').textContent = `${data.emoji} ${data.name} 클리어!`;
    $('end-score').textContent = `${data.thinker} 이해도 ${E.score(state)}%`;

    const misses = E.misses(state);
    $('end-misses').innerHTML = misses.length
      ? `<h3>🤔 ${data.thinker}라면 다르게 골랐을 선택</h3>` + misses.map(c =>
          `<div class="miss"><p class="miss-q">${c.emoji} ${c.text}</p>
           <p>${data.thinker}의 선택: <b>${c[c.thinker].label}</b></p>
           <p class="why">${c.why}</p></div>`).join('')
      : `<p>모든 선택이 ${data.thinker}다웠어요! 🎉</p>`;

    const mine = state.quotes.filter(id => window.QUOTES[id] && window.QUOTES[id].island === state.islandId);
    $('end-quotes').innerHTML = mine.length
      ? mine.map(id => {
          const q = window.QUOTES[id];
          return `<div class="quote-card"><b>${q.concept}</b><p>${q.text}</p>${q.extra ? `<p class="extra">${q.extra}</p>` : ''}<small>${q.source}</small></div>`;
        }).join('')
      : '<p>아직 없어요. 다시 도전해 보세요!</p>';
    show('screen-island-end');
  }

  $('btn-to-map').addEventListener('click', showMap);

  show('screen-start');
})();
