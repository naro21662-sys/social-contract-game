// 지표 4개를 화면에 그림
window.Stats = {
  INFO: {
    safety:   { emoji: '🛡️', name: '안전' },
    freedom:  { emoji: '🕊️', name: '자유' },
    equality: { emoji: '⚖️', name: '평등' },
    property: { emoji: '🌾', name: '재산' }
  },
  KEYS: ['safety', 'freedom', 'equality', 'property'],

  // 처음 한 번 지표 칸을 만든다
  build(container) {
    container.innerHTML = this.KEYS.map(k => `
      <div class="stat" data-key="${k}">
        <div class="stat-head">
          <span class="stat-emoji" aria-hidden="true">${this.INFO[k].emoji}</span>
          <span class="stat-name">${this.INFO[k].name}</span>
          <span class="dot" aria-hidden="true"></span>
        </div>
        <div class="bar"><div class="fill"></div></div>
      </div>`).join('');
  },

  // 지표 값을 막대에 반영한다
  update(container, values, changes) {
    this.KEYS.forEach(k => {
      const el = container.querySelector(`[data-key="${k}"]`);
      const v = values[k];
      el.querySelector('.fill').style.width = v + '%';
      el.classList.toggle('low', v <= 20);
      el.setAttribute('aria-label', `${this.INFO[k].name} ${v}`);
      el.classList.remove('up', 'down');
      if (changes && changes[k]) {
        void el.offsetWidth; // 애니메이션 다시 시작
        el.classList.add(changes[k] > 0 ? 'up' : 'down');
      }
    });
  },

  // 선택 전: 움직일 지표에만 점(●) 표시 (오르는지 내리는지는 숨김)
  preview(container, keys) {
    this.KEYS.forEach(k => {
      container.querySelector(`[data-key="${k}"]`).classList.toggle('will-move', !!keys && keys.includes(k));
    });
  },

  // 버튼 아래에 붙일 작은 점 표시
  dotsText(keys) {
    return keys.map(k => `${this.INFO[k].emoji}●`).join(' ');
  },

  // 선택 후: 실제 변화 공개
  changesHTML(changes) {
    const items = this.KEYS.filter(k => changes[k]).map(k => {
      const d = changes[k];
      const cls = d > 0 ? 'up' : 'down';
      return `<span class="chg ${cls}">${this.INFO[k].emoji} ${this.INFO[k].name} ${d > 0 ? '▲ +' + d : '▼ ' + d}</span>`;
    });
    return items.join('') || '<span class="chg">변화 없음</span>';
  }
};
