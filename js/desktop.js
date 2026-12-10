// 데스크톱 앱 설치 (Claude 데스크톱 앱에서 열었을 때만 작동)
// GitHub Pages나 휴대폰에서는 window.claude가 없어서 아무것도 하지 않는다.
(async function () {
  if (!window.claude || !window.claude.use) return;
  let desktop = null;
  try { desktop = await window.claude.use('desktop'); } catch (e) { return; }
  if (!desktop) return;

  // 설치된 앱 창 안: 앱 아이콘을 그리고 휴대폰 화면 비율의 창으로 연다
  if (desktop.window) {
    desktop.app.dock.setIcon(drawIcon()).catch(() => {});
    desktop.window.setOptions({ width: 440, height: 900, minWidth: 360, minHeight: 600 }).catch(() => {});
    return;
  }

  // 일반 화면: 설치할 수 있으면 시작 화면에 설치 버튼을 보여 준다
  const btn = document.getElementById('btn-install');
  if (!btn || !desktop.install) return;
  const offer = state => {
    if (state === 'available') btn.textContent = '💻 데스크톱 앱으로 설치';
    else if (state === 'installed' && desktop.install.open) btn.textContent = '💻 데스크톱 앱 열기';
    else { btn.classList.add('hidden'); return; }
    btn.classList.remove('hidden');
    btn.dataset.state = state;
  };
  btn.addEventListener('click', async () => {
    try {
      const r = btn.dataset.state === 'installed' ? await desktop.install.open() : await desktop.install.request();
      if (r === 'installed') offer('installed');
    } catch (e) {}
  });
  try { offer(await desktop.install.state()); } catch (e) {}

  // 앱 아이콘: 밤바다 위 섬과 오두막 (256×256 도트 그림)
  function drawIcon() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * 16, y * 16, w * 16, h * 16); };
    R(0, 0, 16, 16, '#1d1f3f');            // 밤하늘
    R(0, 10, 16, 6, '#2b4c8c');            // 바다
    R(2, 3, 1, 1, '#fff'); R(13, 2, 1, 1, '#fff'); R(6, 1, 1, 1, '#fff');
    R(11, 3, 2, 2, '#f3efd2');             // 달
    R(2, 9, 12, 2, '#f0d9a0'); R(3, 8, 10, 2, '#5fae4a');   // 섬
    R(5, 5, 4, 1, '#c0503d'); R(4, 6, 6, 1, '#c0503d');     // 지붕
    R(5, 7, 4, 2, '#b07a4a'); R(6, 7, 1, 2, '#5a361f');     // 오두막 벽과 문
    R(11, 6, 2, 2, '#3e8e3a'); R(11.5, 8, 1, 1, '#6b4226');  // 나무
    R(2, 12, 3, 1, '#5d82c8'); R(10, 13, 4, 1, '#5d82c8');   // 물결
    return c.toDataURL('image/png');
  }
})();
