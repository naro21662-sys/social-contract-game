#!/bin/bash
# 모든 시험을 차례로 돌린다. 쓰는 법: bash tests/run-all.sh   (빠르게: bash tests/run-all.sh quick → 카드 12장 시험 빼고)
cd "$(dirname "$0")/.."
if ! curl -s -o /dev/null http://localhost:8766/; then
  python3 -m http.server 8766 >/dev/null 2>&1 &
  SERVER=$!; sleep 1
fi
FAIL=0
for t in start free law freeze sleep kill toast faint days pond react day5 day-done fixes full-run full-run-wrong; do
  [ "$1" = quick ] && [[ "$t" = full-run* ]] && continue
  echo "── $t"; node tests/$t.js || FAIL=1
done
[ -n "$SERVER" ] && kill $SERVER
echo; [ $FAIL = 0 ] && echo "모두 통과 ✅" || echo "실패한 시험이 있어요 ❌ (위 ❌ 줄 확인)"
exit $FAIL
