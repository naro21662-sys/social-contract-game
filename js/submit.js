// 구글 폼 자동 제출 (주소와 entry ID는 data/config.js)
window.Submit = {
  isConfigured() {
    const c = window.CONFIG;
    return !!(c && c.formUrl && /formResponse/.test(c.formUrl) && c.entries && c.entries.studentId && c.entries.name);
  },

  // 제출할 값 정리
  values(state, player) {
    const r = state.quiz.result || { table: 0, tableTotal: 0, mcq: 0, mcqTotal: 0, tableWrong: [], mcqWrong: [] };
    const score = id => (state.cleared[id] ? state.cleared[id].score + '%' : '-');
    const wrong = [];
    if (r.mcqWrong.length) wrong.push('객관식 ' + r.mcqWrong.join(', ') + '번');
    if (r.tableWrong.length) wrong.push('비교표 ' + r.tableWrong.join(', '));
    return {
      studentId: player.id,
      name: player.name,
      hobbes: score('hobbes'),
      locke: score('locke'),
      rousseau: score('rousseau'),
      quizScore: `비교표 ${r.table}/${r.tableTotal}, 객관식 ${r.mcq}/${r.mcqTotal}`,
      wrong: wrong.join(' / ') || '없음',
      essay1: state.essays[0] || '',
      essay2: state.essays[1] || ''
    };
  },

  // 결과: Promise<'ok' | 'not-configured' | 'network-error'>
  async send(values) {
    if (!this.isConfigured()) return 'not-configured';
    const body = new URLSearchParams();
    Object.entries(window.CONFIG.entries).forEach(([key, entry]) => {
      if (entry) body.append(entry, values[key] == null ? '' : values[key]);
    });
    try {
      // 구글 폼은 다른 사이트에 응답 내용을 보여 주지 않으므로(no-cors) 전송 완료 여부만 알 수 있음
      await fetch(window.CONFIG.formUrl, { method: 'POST', mode: 'no-cors', body });
      return 'ok';
    } catch (e) {
      return 'network-error';
    }
  }
};
