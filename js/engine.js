// 카드 진행 규칙: 카드 순서, 게이지 계산, 게임 오버, 사상가 이해도, 원전 카드, 섬 그림 변화
window.Engine = {
  ISLAND_ORDER: ['hobbes', 'locke', 'rousseau'],
  ISLAND_LABELS: { hobbes: '홉스 섬 😰', locke: '로크 섬 🎩', rousseau: '루소 섬 🌿' },

  newState() {
    return {
      islandId: null, index: 0, gauge: 0, flags: [], choices: [], quotes: [], cleared: {}, over: false, overBy: null, snap: null, morn: null, task: null,
      quiz: { draft: null, result: null },   // 종합 퀴즈 (풀던 중인 답, 채점 결과)
      essays: ['', ''],                      // 성찰 서술형
      submitted: false                       // 구글 폼 제출 여부
    };
  },

  // 예전 버전에서 저장된 진행 상황에 빠진 칸을 채움
  normalize(state) {
    const base = this.newState();
    Object.keys(base).forEach(k => { if (state[k] === undefined) state[k] = base[k]; });
    return state;
  },

  allCleared(state) {
    return this.ISLAND_ORDER.every(id => state.cleared[id]);
  },

  island(state) {
    return window.CARDS[state.islandId];
  },

  // 섬을 처음부터 시작 (원전 카드와 클리어 기록은 유지)
  startIsland(state, islandId) {
    state.islandId = islandId;
    state.index = 0;
    const data = window.CARDS[islandId];
    state.gauge = data.gauge.start;
    state.flags = [];
    state.choices = [];
    state.over = false;
    state.overBy = null;
    state.snap = null;
    state.morn = null;
    state.task = null;   // ✋ 고른 뒤 직접 하는 중인 일 { id: 카드, side: 고른 쪽 }
  },

  // 🌅 그날 아침 상태를 기억해 둔다: 카드가 아니라 지도에서(싸움·굶주림) 쓰러지면 여기로 되돌린다
  saveMorning(state) {
    state.morn = JSON.parse(JSON.stringify({ index: state.index, gauge: state.gauge, flags: state.flags, choices: state.choices, natlog: state.natlog || null }));
  },
  // 쓰러졌을 때 되돌아갈 곳: 'day' 오늘 아침 / 'card' 실패한 카드 직전 / null 없음
  retryFrom(state) { return state.overBy === 'map' && state.morn ? 'day' : state.snap ? 'card' : null; },

  currentCard(state) {
    return this.island(state).cards[state.index] || null;
  },

  // 섬이 열려 있는가: 첫 섬이거나 앞 섬을 클리어했을 때
  isUnlocked(state, islandId) {
    const i = this.ISLAND_ORDER.indexOf(islandId);
    return i === 0 || !!state.cleared[this.ISLAND_ORDER[i - 1]];
  },

  // 무작위 결과가 있으면 확률에 따라 하나를 고른다
  resolve(choice) {
    if (!choice.outcomes) return choice;
    let r = Math.random();
    for (const o of choice.outcomes) {
      if (r < o.chance) return o;
      r -= o.chance;
    }
    return choice.outcomes[choice.outcomes.length - 1];
  },

  // 섬 그림에 남는 표시를 더하거나 지운다 (앞에 - 가 붙으면 지움)
  setFlags(state, list) {
    (list || []).forEach(f => {
      if (f[0] === '-') state.flags = state.flags.filter(x => x !== f.slice(1));
      else if (!state.flags.includes(f)) state.flags.push(f);
    });
  },

  // 선택을 처리하고 결과를 돌려준다
  choose(state, side) {
    const card = this.currentCard(state);
    const choice = card[side];
    const outcome = this.resolve(choice);

    // 실패했을 때 이 카드부터 다시 할 수 있게, 고르기 직전 상태를 기억해 둔다
    state.snap = JSON.parse(JSON.stringify({ index: state.index, gauge: state.gauge, flags: state.flags, choices: state.choices }));

    const before = state.gauge;
    state.gauge = Math.max(0, Math.min(100, before + (outcome.gauge || 0)));

    // 섬 그림에 남는 변화
    this.setFlags(state, outcome.set || choice.set);

    const isThinker = side === card.thinker;
    state.choices.push({ id: card.id, side, thinker: isThinker });

    let quote = null;
    if (isThinker && card.quote && !state.quotes.includes(card.quote)) {
      state.quotes.push(card.quote);
      quote = card.quote;
    }

    state.overBy = choice.over ? 'order' : state.gauge >= 100 ? 'gauge' : null;   // order: 목숨까지 내놓으라는 명령을 따름 (선택지의 over)
    state.over = !!state.overBy;
    state.index += 1;

    return { label: choice.label, act: outcome.act || choice.act, result: outcome.result, gaugeWhy: outcome.gaugeWhy || choice.gaugeWhy, hunger: outcome.hunger || choice.hunger || 0, before, after: state.gauge, tax: choice.tax || 0, dayCut: choice.dayCut || 0, then: choice.then || null, quote, over: state.over, card };
  },

  // 지도에서 사냥·싸움·굶주림으로 하트가 바뀔 때 (하트 칸 수). 목숨은 0까지 줄 수 있다(선생님 결정: 자연상태에서는 죽을 수 있다)
  // 돌려주는 값: 실제로 바뀐 칸 수 { hearts }
  adjust(state, hearts) {
    const before = state.gauge;
    if (hearts > 0) state.gauge = Math.max(0, state.gauge - hearts * 10);
    if (hearts < 0) state.gauge = Math.max(state.gauge, Math.min(100, state.gauge - hearts * 10));
    return { hearts: (before - state.gauge) / 10 };
  },

  // 실패한 카드 직전으로 되돌린다 (원전 카드는 그대로)
  retryCard(state) {
    const from = this.retryFrom(state);
    if (!from) return this.startIsland(state, state.islandId);
    Object.assign(state, JSON.parse(JSON.stringify(from === 'day' ? state.morn : state.snap)));
    state.snap = null;
    state.task = null;
    // 다시 해도 또 실패만 하지 않게, 하트를 최소 3칸까지 채워 준다 (하트 1칸 = 게이지 10)
    state.gauge = Math.min(state.gauge, 70);
    state.over = false;
    state.overBy = null;
  },

  isIslandDone(state) {
    return !state.over && state.index >= this.island(state).cards.length;
  },

  // 사상가 이해도(%): 사상가다운 선택을 고른 비율
  score(state) {
    if (!state.choices.length) return 0;
    const hit = state.choices.filter(c => c.thinker).length;
    return Math.round(hit / state.choices.length * 100);
  },

  // 사상가답지 않았던 선택 최대 2개
  misses(state) {
    const cards = this.island(state).cards;
    return state.choices
      .filter(c => !c.thinker)
      .slice(0, 2)
      .map(c => cards.find(card => card.id === c.id));
  },

  finishIsland(state) {
    state.cleared[state.islandId] = { score: this.score(state) };
  }
};
