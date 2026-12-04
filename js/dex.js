// 원전 카드 도감: 9칸 중 얻은 카드만 열리고, 못 얻은 카드는 개념 이름만 보임
window.Dex = {
  total() { return Object.keys(window.QUOTES).length; },

  // 화면 곳곳의 "n/9" 숫자 갱신
  updateCount(state) {
    const n = state ? state.quotes.length : 0;
    document.querySelectorAll('.dex-count').forEach(el => { el.textContent = `${n}/${this.total()}`; });
  },

  open(state) {
    const owned = state ? state.quotes : [];
    const html = window.Engine.ISLAND_ORDER.map(island => {
      const ids = Object.keys(window.QUOTES).filter(id => window.QUOTES[id].island === island);
      return `<h3>${window.Engine.ISLAND_LABELS[island]}</h3>` + ids.map(id => {
        const q = window.QUOTES[id];
        return owned.includes(id)
          ? window.UI.quoteHTML(q)
          : `<div class="quote-card locked"><b>🔒 ${q.concept}</b><p class="hint">아직 얻지 못했어요. ${window.CARDS[island].thinker}다운 선택을 해 보세요.</p></div>`;
      }).join('');
    }).join('');
    window.UI.$('dex-list').innerHTML = html;
    this.updateCount(state);
    window.UI.$('dex').classList.remove('hidden');
    window.UI.$('dex-close').focus();
  },

  close() {
    window.UI.$('dex').classList.add('hidden');
  },

  isOpen() {
    return !window.UI.$('dex').classList.contains('hidden');
  }
};
