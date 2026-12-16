# 시험 도구

게임을 사람 대신 자동으로 눌러 보며 고장 난 곳이 없는지 확인한다. (게임 파일이 아니라 학생에게는 보이지 않음)

## 돌리는 법 (Claude가 돌림)
```bash
bash tests/run-all.sh          # 전부 (약 5분)
bash tests/run-all.sh quick    # 빠르게 (약 1분, 카드 12장 시험 빼고)
node tests/freeze.js           # 하나만
```
결과는 시험마다 `[통과]` 또는 `[실패]`, 항목마다 ✅/❌로 나온다. 찍힌 화면은 `tests/out/`.

## 시험 목록
| 파일 | 확인하는 것 |
|---|---|
| `start.js` | 시작 → 캐릭터 → 섬 고르기. 학번 칸이 `askStudent` 설정과 맞는지 |
| `freeze.js` | 대화창이 뜨면 세상이 멈추고, X로 닫으면 다시 움직이는지 |
| `sleep.js` | 밤에 오두막에서 자면 다음 날 아침이 되는지 (화면 `sleep-a~e.png`) |
| `kill.js` | 주민을 계속 치면 쓰러지는지 (도공·농부) |
| `faint.js` | 내 캐릭터가 쓰러지면 끝 안내가 나오는지 |
| `toast.js` | 사람을 칠 때 말풍선이 저절로 사라지고 세상이 멈추지 않는지 (화면 `toast.png`) |
| `days.js` | 하루 목표 미션: 날마다 미션 줄, ❗ 못 만나면 해가 안 짐, 2일째 연못·3일째 이웃 (화면 `days-1~3.png`) |
| `day-done.js` | 그날 할 일(물·열매·❗)을 다 하면 곧 해가 지는지 |
| `fixes.js` | 검사 보고서 고침: 물 마신 뒤 식량 말풍선은 "🧺 식량 주머니"로 3초 뒤에, 말풍선 중 미니맵 보임, 무기 이름 글, 자는 동안 배고픔 멈춤·버튼 숨김, 창끝이 상대 몸에서 멈춤, 굶주려 쓰러짐, 계약 전 잡초밭 (화면 `fixes-drink`·`spear`·`starve`·`weeds.png`) |
| `full-run.js` | 카드 12장을 처음부터 끝까지 걸어 다니며 진행 (`node tests/full-run.js rrrrrrrrrrrr`처럼 고르는 쪽 지정 가능) |

## 필요한 것
- Playwright(브라우저 자동 조작 도구)와 Chromium. Claude Code 클라우드 환경에는 이미 깔려 있다.
- 공통 부분은 `lib.js`.
