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
| `full-run.js` | 카드 12장을 처음부터 끝까지 걸어 다니며 진행 (`node tests/full-run.js rrrrrrrrrrrr`처럼 고르는 쪽 지정 가능) |
| `qa-hobbes.js` | 홉스 섬 여러 경우 검사(물·주머니, 굶주림, 사냥, 주민 싸움, 집 지키기, 잠, 무기 4종, 대화창, 다시 하기). `node tests/qa-hobbes.js iphone drink`처럼. 사진은 `qa/`. run-all 에는 안 들어감(약 8분) |
| `caps.js` | 사냥·채집 한도가 하루마다 다시 채워지는지, 새로 고침해도 같은 날 한도가 유지되는지 (시험에서만 한도를 2로 낮춤). 약 1분 |
| `sim-hobbes.js` | 홉스 섬 모의 플레이: 학생 한 명이 끝까지 해 보며 걷기·대화창·카드·기다림에 든 시간을 잰다. `node tests/sim-hobbes.js ipad r sleep` (약 20분). 결과 `qa/sim-report.md` |
| `day4-food.js` | 먹을 것이 줄어든 4일째에 '먹을 것' 할 일이 몇 초 걸리는지만 짧게 잰다. `node tests/day4-food.js see` (약 1분, 여러 판 동시에 돌려도 됨) |
| `after-contract.js` | 계약 뒤 6일째: 사냥은 되고 주민은 안 다치는지, 습격·도둑·배고픔이 없는지, 곡식을 한 번만 받는지 (`free-lib.js` 사용). 약 1분 |
| `night-hint.js` | 밤에 '오두막 문 앞에서 자면 바로 아침'이 띠에 보이는지. `DEV='iPad Pro 11 landscape'`로 기기 바꿈. 약 30초 |
| `interact.js` | 상호작용이 이야기와 어긋나는 곳(연못 막는 사람, 다시 하기, 쫓기며 자기, 새로 고침 등). 약 1분. 결과 `qa/play-review.md` |
| `sim-fun.js` | 모의 플레이 기록에서 직접 움직인 비율·읽기만 이어진 시간·되풀이된 글을 잰다 |

## 필요한 것
- Playwright(브라우저 자동 조작 도구)와 Chromium. Claude Code 클라우드 환경에는 이미 깔려 있다.
- 공통 부분은 `lib.js`.

### 5일째 계약을 직접 하기 (QA)
- `DAY5=1 node tests/sim-hobbes.js ipad r sleep`: 5일째만 떼어 실제 속도로 해 본다 (약 4분). `READ=60`을 붙이면 읽는 시간을 줄여 멈춤만 빨리 찾는다 (약 2분). 고르기 순서는 `rlrlrlllrlrr`처럼 카드마다 적을 수 있다
- `node tests/day5-odd.js`: 하던 중에 새로 고침·지도로 나가기·멀리 가기·가만히 있기 (약 1분)
