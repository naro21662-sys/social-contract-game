// 카드 진행 규칙: 카드 순서, 지표 계산, 게임 오버, 사상가 이해도, 원전 카드
window.Engine = {
  ISLAND_ORDER: ['hobbes', 'locke', 'rousseau'],
  ISLAND_LABELS: { hobbes: '홉스 섬 😰', locke: '로크 섬 🎩', rousseau: '루소 섬 🌿' },

  newState() {
    return {
      islandId: null, index: 0, stats: null, choices: [], quotes: [], cleared: {}, over: null,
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
    const data = window.CARDS[islandId];
    state.islandId = islandId;
    state.index = 0;
    state.stats = Object.assign({}, data.start);
    state.choices = [];
    state.over = null;
  },

  currentCard(state) {
    return this.island(state).cards[state.index] || null;
  },

  // 섬이 열려 있는가: 첫 섬이거나 앞 섬을 클리어했을 때
  isUnlocked(state, islandId) {
    const i = this.ISLAND_ORDER.indexOf(islandId);
    return i === 0 || !!state.cleared[this.ISLAND_ORDER[i - 1]];
  },

  // 그 선택이 움직일 수 있는 지표 목록 (무작위 결과는 모두 합침)
  previewKeys(card, side) {
    const choice = card[side];
    const list = choice.outcomes ? choice.outcomes.map(o => o.effects) : [choice.effects];
    const keys = new Set();
    list.forEach(eff => Object.keys(eff).forEach(k => { if (eff[k]) keys.add(k); }));
    return window.Stats.KEYS.filter(k => keys.has(k));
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

  // 선택을 처리하고 결과를 돌려준다
  choose(state, side) {
    const card = this.currentCard(state);
    const outcome = this.resolve(card[side]);
    const changes = {};

    Object.keys(outcome.effects).forEach(k => {
      const before = state.stats[k];
      const after = Math.max(0, Math.min(100, before + outcome.effects[k]));
      state.stats[k] = after;
      if (after !== before) changes[k] = after - before;
    });

    const isThinker = side === card.thinker;
    state.choices.push({ id: card.id, side, thinker: isThinker });

    let quote = null;
    if (isThinker && card.quote && !state.quotes.includes(card.quote)) {
      state.quotes.push(card.quote);
      quote = card.quote;
    }

    const zero = window.Stats.KEYS.find(k => state.stats[k] <= 0) || null;
    state.over = zero;
    state.index += 1;

    return { result: outcome.result, changes, quote, over: zero };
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
