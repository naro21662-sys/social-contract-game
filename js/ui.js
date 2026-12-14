// 여러 화면이 같이 쓰는 작은 도구들
window.UI = {
  $(id) { return document.getElementById(id); },

  // 한 화면만 보이게 전환
  show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
    document.body.classList.toggle('on-title', id === 'screen-start');
    // 타이틀·지도·플레이 화면은 밤하늘 배경 (게임 화면 느낌)
    document.body.classList.toggle('on-night', ['screen-start', 'screen-me', 'screen-map', 'screen-card'].includes(id));
    window.scrollTo(0, 0);
  },

  // 학생이 쓴 글을 화면에 보여 줄 때 HTML로 해석되지 않게 바꿈
  esc(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  // 순서 섞기
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  // 원전 카드 한 장 그리기
  quoteHTML(q) {
    return `<div class="quote-card"><b>${q.concept}</b><p>${q.text}</p>${q.extra ? `<p class="extra">${q.extra}</p>` : ''}<small>${q.source}</small></div>`;
  }
};
