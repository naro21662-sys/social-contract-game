// 종합 퀴즈: 1) 비교표 끌어다 놓기(또는 카드 탭 → 칸 탭)  2) 객관식
window.FinalQuiz = {
  state: null,
  save: null,
  selected: null,        // 탭으로 고른 카드 { a: 비교 축 번호, v: 카드 번호 }
  draggedChip: null,     // 방금 끌기를 마친 카드 (끌기 뒤 따라오는 클릭은 무시)

  init(state, save, onGraded) {
    this.state = state;
    this.save = save;
    this.onGraded = onGraded;
    this.selected = null;

    const T = window.QUIZ.table;
    if (!state.quiz.draft) {
      state.quiz.draft = {
        placed: T.axes.map(() => [null, null, null]),
        order: T.axes.map(ax => window.UI.shuffle(ax.answers.map((_, i) => i))),
        mcq: window.QUIZ.final.map(() => null)
      };
    }
    this.renderTable();
    this.renderMCQ();
    if (state.quiz.result) this.showGraded();
  },

  // ---------- 비교표 ----------
  renderTable() {
    const T = window.QUIZ.table;
    window.UI.$('quiz-table').innerHTML = T.axes.map((_, a) => `<div class="axis" data-a="${a}">${this.axisHTML(a)}</div>`).join('');
  },

  axisHTML(a) {
    const T = window.QUIZ.table;
    const d = this.state.quiz.draft;
    const chip = v => `<button type="button" class="chip${this.isSel(a, v) ? ' sel' : ''}" data-a="${a}" data-v="${v}">${T.axes[a].answers[v]}</button>`;
    const slots = T.thinkers.map((name, t) => {
      const v = d.placed[a][t];
      return `<div class="slot" data-a="${a}" data-t="${t}"><span class="slot-name">${name}</span>${v === null ? '<span class="slot-empty">여기에 놓기</span>' : chip(v)}<span class="slot-answer hidden"></span></div>`;
    }).join('');
    const pool = d.order[a].filter(v => !d.placed[a].includes(v)).map(chip).join('');
    return `<p class="axis-name">${T.axes[a].name}</p><div class="slots">${slots}</div><div class="pool" data-a="${a}">${pool || '<span class="hint">모두 놓았어요</span>'}</div>`;
  },

  isSel(a, v) { return this.selected && this.selected.a === a && this.selected.v === v; },

  refreshAxis(a) {
    const box = document.querySelector(`.axis[data-a="${a}"]`);
    box.innerHTML = this.axisHTML(a);
    box.classList.toggle('picking', !!this.selected && this.selected.a === a);
  },

  // 카드를 칸에 놓기 (칸에 이미 카드가 있으면 그 카드는 아래로 돌아감)
  place(a, v, t) {
    const row = this.state.quiz.draft.placed[a];
    const from = row.indexOf(v);
    if (from !== -1) row[from] = null;
    row[t] = v;
    this.after(a);
  },

  unplace(a, v) {
    const row = this.state.quiz.draft.placed[a];
    const from = row.indexOf(v);
    if (from !== -1) row[from] = null;
    this.after(a);
  },

  after(a) {
    const prev = this.selected;
    this.selected = null;
    if (prev && prev.a !== a) this.refreshAxis(prev.a);
    this.refreshAxis(a);
    this.save();
  },

  bindTable() {
    const root = window.UI.$('quiz-table');

    // 탭(클릭): 카드 고르기 → 칸 누르기
    root.addEventListener('click', e => {
      if (this.state.quiz.result) return;
      const chip = e.target.closest('.chip');
      if (chip && chip === this.draggedChip) { this.draggedChip = null; return; }
      this.draggedChip = null;
      const slot = e.target.closest('.slot');
      const pool = e.target.closest('.pool');

      if (chip) {
        const a = Number(chip.dataset.a), v = Number(chip.dataset.v);
        if (slot && !this.selected) return this.unplace(a, v);           // 칸에 놓인 카드를 누르면 빠짐
        if (slot && this.selected && this.selected.a === a && !this.isSel(a, v)) {
          return this.place(a, this.selected.v, Number(slot.dataset.t)); // 고른 카드와 자리 바꾸기
        }
        const prev = this.selected;
        this.selected = this.isSel(a, v) ? null : { a, v };
        if (prev && prev.a !== a) this.refreshAxis(prev.a);
        return this.refreshAxis(a);
      }
      if (slot && this.selected && this.selected.a === Number(slot.dataset.a)) {
        return this.place(this.selected.a, this.selected.v, Number(slot.dataset.t));
      }
      if (pool && this.selected && this.selected.a === Number(pool.dataset.a)) {
        return this.unplace(this.selected.a, this.selected.v);
      }
    });

    // 끌어다 놓기
    let drag = null;
    root.addEventListener('pointerdown', e => {
      const chip = e.target.closest('.chip');
      if (!chip || this.state.quiz.result) return;
      drag = { chip, a: Number(chip.dataset.a), v: Number(chip.dataset.v), x: e.clientX, y: e.clientY, ghost: null };
      chip.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.ghost = drag.chip.cloneNode(true);
        drag.ghost.classList.add('ghost');
        drag.ghost.style.width = drag.chip.offsetWidth + 'px';
        document.body.appendChild(drag.ghost);
        drag.chip.classList.add('dragging-src');
      }
      drag.ghost.style.left = (e.clientX - drag.ghost.offsetWidth / 2) + 'px';
      drag.ghost.style.top = (e.clientY - drag.ghost.offsetHeight / 2) + 'px';
      document.querySelectorAll('.slot.over').forEach(s => s.classList.remove('over'));
      const slot = this.slotAt(e.clientX, e.clientY, drag.a);
      if (slot) slot.classList.add('over');
    });
    const end = e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.ghost) return; // 움직이지 않았으면 탭으로 처리 (click 이벤트)
      d.ghost.remove();
      d.chip.classList.remove('dragging-src');
      document.querySelectorAll('.slot.over').forEach(s => s.classList.remove('over'));
      this.draggedChip = d.chip;
      const slot = this.slotAt(e.clientX, e.clientY, d.a);
      if (slot) this.place(d.a, d.v, Number(slot.dataset.t));
      else {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const pool = el && el.closest('.pool');
        if (pool && Number(pool.dataset.a) === d.a) this.unplace(d.a, d.v);
      }
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
  },

  slotAt(x, y, a) {
    const el = document.elementFromPoint(x, y);
    const slot = el && el.closest('.slot');
    return slot && Number(slot.dataset.a) === a ? slot : null;
  },

  // ---------- 객관식 ----------
  renderMCQ() {
    const d = this.state.quiz.draft;
    const root = window.UI.$('quiz-mcq');
    root.innerHTML = window.QUIZ.final.map((item, i) => `
      <div class="mcq" data-q="${i}">
        <p class="check-q">Q${i + 1}. ${item.q}</p>
        ${item.options.map((o, k) => `
          <label class="mcq-opt" data-k="${k + 1}">
            <input type="radio" name="mcq-${i}" value="${k + 1}" ${d.mcq[i] === k + 1 ? 'checked' : ''}>
            <span>${k + 1}. ${o}</span>
          </label>`).join('')}
        <p class="feedback hidden"></p>
      </div>`).join('');
    root.onchange = e => {
      if (!e.target.name || this.state.quiz.result) return;
      d.mcq[Number(e.target.name.split('-')[1])] = Number(e.target.value);
      this.save();
    };
  },

  // ---------- 채점 ----------
  grade() {
    const d = this.state.quiz.draft;
    const T = window.QUIZ.table;
    const emptyCells = d.placed.flat().filter(v => v === null).length;
    const emptyMCQ = d.mcq.filter(v => v === null).length;
    if (emptyCells || emptyMCQ) {
      const parts = [];
      if (emptyCells) parts.push(`비교표 ${emptyCells}칸`);
      if (emptyMCQ) parts.push(`객관식 ${emptyMCQ}문항`);
      window.UI.$('quiz-msg').textContent = `아직 ${parts.join(', ')}이 남았어요.`;
      return;
    }

    let table = 0;
    const tableWrong = [];
    T.axes.forEach((ax, a) => {
      let ok = true;
      d.placed[a].forEach((v, t) => { if (v === t) table += 1; else ok = false; });
      if (!ok) tableWrong.push(ax.name);
    });
    const mcqWrong = [];
    window.QUIZ.final.forEach((item, i) => { if (d.mcq[i] !== item.answer) mcqWrong.push(i + 1); });

    this.state.quiz.result = {
      table, tableTotal: T.axes.length * 3,
      mcq: window.QUIZ.final.length - mcqWrong.length, mcqTotal: window.QUIZ.final.length,
      tableWrong, mcqWrong
    };
    this.save();
    this.showGraded();
    this.onGraded(this.state.quiz.result);
  },

  showGraded() {
    const d = this.state.quiz.draft;
    const r = this.state.quiz.result;
    const T = window.QUIZ.table;
    this.selected = null;
    T.axes.forEach((_, a) => this.refreshAxis(a));

    // 비교표: 칸마다 맞음/틀림, 틀린 칸에는 정답 표시
    document.querySelectorAll('#quiz-table .slot').forEach(slot => {
      const a = Number(slot.dataset.a), t = Number(slot.dataset.t);
      const ok = d.placed[a][t] === t;
      slot.classList.add(ok ? 'right' : 'wrong');
      if (!ok) {
        const ans = slot.querySelector('.slot-answer');
        ans.textContent = '정답: ' + T.axes[a].answers[t];
        ans.classList.remove('hidden');
      }
    });

    // 객관식: 정답 표시, 틀리면 해설
    window.QUIZ.final.forEach((item, i) => {
      const box = document.querySelector(`.mcq[data-q="${i}"]`);
      box.querySelectorAll('input').forEach(inp => { inp.disabled = true; });
      box.querySelector(`.mcq-opt[data-k="${item.answer}"]`).classList.add('right');
      const ok = d.mcq[i] === item.answer;
      if (!ok) {
        const chosen = box.querySelector(`.mcq-opt[data-k="${d.mcq[i]}"]`);
        if (chosen) chosen.classList.add('wrong');
        const fb = box.querySelector('.feedback');
        fb.textContent = '❌ ' + item.explain;
        fb.classList.add('bad');
        fb.classList.remove('hidden');
      }
    });

    window.UI.$('quiz-msg').textContent = '';
    window.UI.$('btn-grade').classList.add('hidden');
    if (window.Sound) setTimeout(() => window.Sound.play('good'), 120);
    const box = window.UI.$('quiz-result');
    box.innerHTML = `<h3>채점 결과</h3>
      <p class="score">비교표 ${r.table}/${r.tableTotal} · 객관식 ${r.mcq}/${r.mcqTotal}</p>
      <p class="hint">틀린 칸과 문항에 정답과 해설이 표시되어 있어요. 위로 올려 확인해 보세요.</p>`;
    box.classList.remove('hidden');
    window.UI.$('btn-to-essay').classList.remove('hidden');
  }
};
