// 카드 끌기(스와이프) 감지: 터치와 마우스 모두 지원
window.Swipe = {
  attach(el, { onMove, onRelease }) {
    let startX = 0, dx = 0, dragging = false;

    const threshold = () => Math.max(70, el.offsetWidth * 0.25);

    el.addEventListener('pointerdown', e => {
      if (el.classList.contains('locked')) return;
      dragging = true;
      startX = e.clientX;
      dx = 0;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });

    el.addEventListener('pointermove', e => {
      if (!dragging) return;
      dx = e.clientX - startX;
      el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      const lean = Math.abs(dx) < 20 ? null : (dx < 0 ? 'left' : 'right');
      onMove(lean, Math.min(1, Math.abs(dx) / threshold()));
    });

    const end = () => {
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      if (Math.abs(dx) >= threshold()) {
        onRelease(dx < 0 ? 'left' : 'right');
      } else {
        el.style.transform = '';
        onRelease(null);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
};
