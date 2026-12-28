// 틀린 쪽을 많이 골라 목숨이 0이 되는 길(rlrlrlllrlrr)도 다시 하기로 끝까지 가는지. 이웃이 배신하는 경우로 정해 놓고 돌린다
process.argv[2] = 'rlrlrlllrlrr'; process.env.H2 = process.env.H2 || 'h2-betray'; process.env.WRONG = '1';
require('./full-run');
