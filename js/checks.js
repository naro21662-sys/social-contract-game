// 섬 결과 화면의 확인 문제 (오답이면 이유 설명)
window.Checks = {
  render(container, islandId, onAllAnswered) {
    const list = (window.QUIZ.check && window.QUIZ.check[islandId]) || [];
    let answered = 0;

    container.innerHTML = list.map((item, qi) => `
      <div class="check" data-q="${qi}">
        <p class="check-q">Q${qi + 1}. ${item.q}</p>
        <div class="opts">
          ${item.options.map((o, oi) => `<button type="button" class="opt" data-o="${oi}">${oi + 1}. ${o.text}</button>`).join('')}
        </div>
        <p class="feedback hidden"></p>
      </div>`).join('');

    container.querySelectorAll('.check').forEach(box => {
      box.addEventListener('click', e => {
        const btn = e.target.closest('.opt');
        if (!btn || box.classList.contains('done')) return;
        const item = list[Number(box.dataset.q)];
        const chosen = item.options[Number(btn.dataset.o)];
        box.classList.add('done');

        // 정답 보기는 초록, 고른 오답은 빨강
        box.querySelectorAll('.opt').forEach(b => {
          b.disabled = true;
          if (item.options[Number(b.dataset.o)].correct) b.classList.add('right');
        });
        if (!chosen.correct) btn.classList.add('wrong');

        const fb = box.querySelector('.feedback');
        fb.textContent = (chosen.correct ? '⭕ ' : '❌ ') + chosen.why;
        fb.classList.toggle('bad', !chosen.correct);
        fb.classList.remove('hidden');

        answered += 1;
        if (answered === list.length) onAllAnswered();
      });
    });

    if (!list.length) onAllAnswered();
  }
};
