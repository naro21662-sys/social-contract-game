/*
  1막 자연상태 카드 데이터
  ─────────────────────────────────────────────
  선생님이 직접 고치는 파일입니다. 따옴표(' ')와 쉼표(,)만 지켜 주세요.

  지표 이름: safety(🛡️안전) freedom(🕊️자유) equality(⚖️평등) property(🌾재산)
  effects   : 그 선택을 했을 때 지표가 얼마나 바뀌는지 (+는 오름, -는 내림)
  result    : 선택 후 보여 줄 한 줄 결과
  comment   : 사상가의 한마디 (없으면 지움). 4막 예측 문제의 단서가 됩니다.
  bond      : 이웃과의 사이. +1은 가까워짐, -9는 배신. 3막 '습격' 위기에 영향을 줍니다.
  outcomes  : 결과가 무작위일 때 사용. chance(확률)의 합이 1이 되게 적어 주세요.

  1막의 선택은 채점하지 않습니다. 지표는 10 아래로 내려가지 않습니다.
*/
window.CARDS = {
  hobbes: {
    name: '홉스 섬',
    thinker: '홉스',
    emoji: '😰',
    intro: '여긴 법도, 경찰도, 왕도 없는 섬이야… 누가 날 해칠지 몰라. 문 잠갔어? 진짜로? 두 번 확인해.',
    start: { safety: 35, freedom: 80, equality: 60, property: 50 },

    // 1막이 끝났을 때 사상가의 말
    outro: '이제 알겠지? 특별히 나쁜 사람이 있어서가 아니야. 모두를 누를 힘이 없으니까 서로를 믿을 수 없는 거야. 마을 사람들도 지쳤어. 다 같이 모여서 계약서를 쓰재.',
    outroQuote: 'hobbes-1',

    cards: [
      {
        id: 'h1', stage: '자연상태', emoji: '🌙',
        text: '한밤중, 이웃 사냥꾼이 오두막 문을 두드린다. "사흘을 굶었어. 먹을 것 좀 나눠 줘…"',
        left:  { label: '문 열고 나눠 준다', effects: { property: -5, equality: 5 }, bond: 1, result: '이웃은 허겁지겁 먹고 고개를 숙였다. 그런데 나가면서 내 창고를 한참 쳐다봤다.' },
        right: { label: '없는 척 숨죽인다', effects: { safety: 5, freedom: -5 }, result: '발소리가 멀어졌다. 무사하긴 한데, 내 집에 내가 갇힌 기분이다.' }
      },
      {
        id: 'h2', stage: '자연상태', emoji: '🏹',
        text: '이웃 사냥꾼이 말한다. "같이 사냥하자. 잡으면 딱 반씩!"',
        left:  { label: '혼자 사냥한다', effects: { property: 5, safety: -5 }, result: '작은 토끼 한 마리. 빼앗길 걱정은 없지만, 숲에서 혼자는 무섭다.' },
        right: {
          label: '믿고 같이 간다',
          outcomes: [
            { chance: 0.5, effects: { property: 10 }, bond: 1, result: '사슴을 잡아 정말 반씩 나눴다! 다음에도 그럴까?' },
            { chance: 0.5, effects: { property: -5, safety: -5 }, result: '사슴을 잡자마자 이웃이 통째로 메고 달아났다. 따질 곳이 없다.' }
          ]
        },
        comment: '약속? 어겨도 벌줄 힘이 없는데, 그걸 어떻게 믿어?'
      },
      {
        id: 'h3', stage: '자연상태', emoji: '⚔️',
        text: '언덕 위에 창을 든 사람들이 모여 이쪽을 본다.',
        left:  { label: '숨어서 밤새 망을 본다', effects: { safety: 5, freedom: -10 }, result: '아무 일도 없었다. 하지만 한숨도 못 잤다.' },
        right: { label: '손을 흔들며 다가간다', effects: { safety: -10, equality: 5 }, result: '창끝이 내 코앞에 멈췄다. 알고 보니 그들도 내가 무서워서 창을 든 거였다.' },
        comment: '봤지? 저 사람들도 겁먹은 거야. 그래서 더 위험한 거라고.'
      },
      {
        id: 'h4', stage: '자연상태', emoji: '🩹',
        text: '이웃 사냥꾼이 다리를 다쳐 쓰러져 있다. 옆에는 막 잡은 멧돼지가 있다. 보는 사람은 없다.',
        left:  { label: '멧돼지만 챙겨 간다', effects: { property: 10, equality: -10 }, bond: -9, result: '오늘은 배부르다. 등 뒤에서 이웃이 내 이름을 외쳤다.' },
        right: { label: '업고 가서 치료해 준다', effects: { property: -5, equality: 5 }, bond: 1, result: '약초를 다 썼다. 이웃은 "이 은혜는 꼭 갚을게"라고 말했다.' }
      },
      {
        id: 'h5', stage: '자연상태', emoji: '🌾',
        text: '자고 일어나니 누군가 내 밭에 말뚝을 박고 "이제 내 밭"이란다. 재판관은 없다.',
        left:  { label: '쳐들어가 되찾는다', effects: { property: 5, safety: -10 }, result: '밭은 되찾았다. 그가 떠나며 말했다. "잘 때 조심해."' },
        right: { label: '물러나 목숨을 지킨다', effects: { property: -10, safety: 5 }, result: '밭 절반을 잃었다. 그래도 살아 있다.' },
        comment: '이겨도 못 자고, 져도 못 자. 이런 데서 어떻게 살아…'
      }
    ]
  }
};
