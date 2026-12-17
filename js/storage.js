// 게임 진행 저장 (기기 안 localStorage에만 저장, 학번·이름은 저장하지 않음)
window.Storage = {
  KEY: 'scg-progress-v2',   // 게임 규칙이 바뀌면 숫자를 올려 예전 저장을 쓰지 않게 함

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  save(state) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(state));
    } catch (e) {
      // 저장 공간이 막힌 기기(사생활 보호 모드 등)에서도 게임은 계속되게 함
    }
  },

  clear() {
    try { localStorage.removeItem(this.KEY); } catch (e) {}
  }
};
