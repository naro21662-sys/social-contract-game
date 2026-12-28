// 진행 규칙: 1막 카드 → 2막 계약서 → 3막 위기 → 4막 예측
// phase(현재 단계): cards → contract → crisis → (broken → contract) → survived → predict → end
window.Engine = {
  ISLAND_ORDER: ['hobbes', 'locke', 'rousseau'],
  ISLAND_LABELS: { hobbes: '홉스 섬 😰', locke: '로크 섬 🎩', rousseau: '루소 섬 🌿' },
  FLOOR: 10, // 1막에서 지표가 내려갈 수 있는 최솟값

  newState() {
    return { islandId: null, phase: null, quotes: [], cleared: {} };
  },

  island(state) { return window.CARDS[state.islandId]; },
  rules(state) { return window.CONTRACTS[state.islandId]; },
  questions(state) { return window.PREDICT[state.islandId]; },
  clause(id) { return window.CLAUSES.find(c => c.id === id); },
  option(clauseId, optionId) { return this.clause(clauseId).options.find(o => o.id === optionId); },

  // 섬을 처음부터 시작 (원전 카드와 클리어 기록은 유지)
  startIsland(state, islandId) {
    Object.assign(state, {
      islandId, phase: 'cards', index: 0,
      stats: Object.assign({}, window.CARDS[islandId].start),
      bond: 0,           // 이웃 사냥꾼과의 사이
      base: null,        // 1막이 끝났을 때의 지표 (3막을 다시 할 때 여기서 출발)
      contract: null, previous: null, tries: 0,
      log: [], over: null, answers: []
    });
  },

  // 섬이 열려 있는가: 첫 섬이거나 앞 섬을 클리어했을 때
  isUnlocked(state, islandId) {
    const i = this.ISLAND_ORDER.indexOf(islandId);
    return i === 0 || !!state.cleared[this.ISLAND_ORDER[i - 1]];
  },

  // 지표를 바꾸고, 실제로 바뀐 만큼을 돌려준다
  apply(state, effects, floor) {
    const changes = {};
    Object.keys(effects).forEach(k => {
      const before = state.stats[k];
      const after = Math.max(floor, Math.min(100, before + effects[k]));
      state.stats[k] = after;
      if (after !== before) changes[k] = after - before;
    });
    return changes;
  },

  gainQuote(state, id) {
    if (!id || state.quotes.includes(id)) return null;
    state.quotes.push(id);
    return id;
  },

  // ---------- 1막 ----------
  currentCard(state) { return this.island(state).cards[state.index] || null; },

  // 그 선택이 움직일 수 있는 지표 목록 (무작위 결과는 모두 합침)
  previewKeys(card, side) {
    const choice = card[side];
    const list = choice.outcomes ? choice.outcomes.map(o => o.effects) : [choice.effects];
    return window.Stats.KEYS.filter(k => list.some(eff => eff[k]));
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

  choose(state, side) {
    const card = this.currentCard(state);
    const outcome = this.resolve(card[side]);
    const changes = this.apply(state, outcome.effects, this.FLOOR);
    state.bond += outcome.bond || 0;
    state.index += 1;

    const done = state.index >= this.island(state).cards.length;
    let quote = null;
    if (done) {
      state.phase = 'contract';
      state.base = Object.assign({}, state.stats);
      quote = this.gainQuote(state, this.island(state).outroQuote);
    }
    return { result: outcome.result, comment: card.comment, changes, done, quote };
  },

  neighborKind(state) {
    if (state.bond < 0) return 'enemy';
    return state.bond >= 2 ? 'friend' : 'neutral';
  },

  // ---------- 2막 ----------
  // 앞 계약과 달라진 조항 수
  changedCount(previous, contract) {
    return window.CLAUSES.filter(c => previous[c.id] !== contract[c.id]).length;
  },

  // 서명할 수 있는가: 처음엔 조항 3개를 모두 고르고, 다시 쓸 때는 딱 하나만 바꾼다
  canSign(state, draft) {
    if (!window.CLAUSES.every(c => draft[c.id])) return false;
    return !state.previous || this.changedCount(state.previous, draft) === 1;
  },

  sign(state, draft) {
    const sign = this.rules(state).sign;
    state.contract = Object.assign({}, draft);
    state.stats = Object.assign({}, state.base);
    state.phase = 'crisis';
    state.index = 0;
    state.log = [];
    state.over = null;
    state.tries += 1;
    return { result: sign.result, changes: this.apply(state, sign.effects, 1) };
  },

  // 계약서 고치러 가기
  reopen(state) {
    state.previous = Object.assign({}, state.contract);
    state.phase = 'contract';
  },

  // ---------- 3막 ----------
  currentCrisis(state) { return this.rules(state).crises[state.index] || null; },

  // {ruler}를 학생이 고른 통치 주체 이름으로 바꾼다
  fill(state, text) {
    return text.replace(/\{ruler\}/g, this.option('holder', state.contract.holder).ruler);
  },

  face(state) {
    const crisis = this.currentCrisis(state);
    const outcome = crisis.outcomes[state.contract[crisis.clause]];
    const near = crisis.neighbor ? crisis.neighbor[this.neighborKind(state)] : null;

    const total = Object.assign({}, outcome.effects);
    if (near) Object.keys(near.effects).forEach(k => { total[k] = (total[k] || 0) + near.effects[k]; });
    const changes = this.apply(state, total, 0);

    state.over = window.Stats.KEYS.find(k => state.stats[k] <= 0) || null;
    state.log.push({ id: crisis.id, ok: !state.over });
    state.index += 1;
    if (state.over) state.phase = 'broken';
    else if (state.index >= this.rules(state).crises.length) state.phase = 'survived';

    return {
      result: this.fill(state, outcome.result), comment: outcome.comment,
      neighbor: near && near.result, clause: crisis.clause, changes
    };
  },

  // ---------- 4막 ----------
  startPredict(state) { state.phase = 'predict'; state.answers = []; },

  currentQuestion(state) { return this.questions(state)[state.answers.length] || null; },

  // 조항 문제는 계약서 데이터에서 선택지와 정답을 가져온다
  questionView(state, q) {
    if (!q.clause) return { options: q.options, answer: q.answer };
    const options = this.clause(q.clause).options;
    return {
      options: options.map(o => o.label),
      answer: options.findIndex(o => o.id === this.rules(state).answer[q.clause])
    };
  },

  answer(state, picked) {
    const q = this.currentQuestion(state);
    const view = this.questionView(state, q);
    const ok = picked === view.answer;
    state.answers.push(ok);
    const quote = this.gainQuote(state, q.quote);
    if (state.answers.length >= this.questions(state).length) {
      state.phase = 'end';
      state.cleared[state.islandId] = { score: this.score(state) };
    }
    return { ok, right: view.options[view.answer], explain: q.explain, quote };
  },

  // 사상가 이해도(%): 예측 문제를 맞힌 비율
  score(state) {
    return Math.round(state.answers.filter(Boolean).length / this.questions(state).length * 100);
  }
};
