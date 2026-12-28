/*
  2막 계약서 조항, 3막 위기 데이터
  ─────────────────────────────────────────────
  선생님이 직접 고치는 파일입니다. 따옴표(' ')와 쉼표(,)만 지켜 주세요.

  CLAUSES   : 세 섬에서 함께 쓰는 계약서 조항 3개
  CONTRACTS : 섬별 위기와 결과
    answer   : 사상가의 계약서 (4막에서 공개)
    crises   : 위기 3개. clause에 적힌 조항이 결과를 정합니다.
    outcomes : 조항 선택지별 결과. 이름은 CLAUSES의 id와 같아야 합니다.
    {ruler}  : 학생이 고른 '누구에게'에 따라 주권자 / 정부 / 공동체로 바뀝니다.

  [검수 필요] 표시: 사상가와 다른 조항을 골랐을 때의 결과입니다. 원전에 있는 주장이
  아니라 사상가의 논리로 추론한 게임용 상황이므로, 검수 후 표시를 지워 주세요.
*/
window.CLAUSES = [
  {
    id: 'amount', no: '①', title: '내 권리를 얼마나 넘길까?',
    options: [
      { id: 'part', label: '처벌하고 집행할 권리만', desc: '나머지 권리는 내가 그대로 갖는다' },
      { id: 'all', label: '전부', desc: '모두가 똑같이 전부 내려놓는다' }
    ]
  },
  {
    id: 'holder', no: '②', title: '누구에게 넘길까?',
    options: [
      { id: 'everyone', label: '공동체 전체', desc: '우리 모두가 함께 결정한다', ruler: '공동체' },
      { id: 'one', label: '한 명의 주권자', desc: '한 사람이 결정하고 책임진다', ruler: '주권자' },
      { id: 'gov', label: '믿고 맡긴 정부', desc: '정해진 일만 맡긴다', ruler: '정부' }
    ]
  },
  {
    id: 'breach', no: '③', title: '맡은 쪽이 잘못하면?',
    options: [
      { id: 'obey', label: '그래도 따른다', desc: '함부로 끌어내리지 않는다' },
      { id: 'change', label: '바꿀 수 있다', desc: '믿음을 어기면 갈아 치운다' }
    ]
  }
];

window.CONTRACTS = {
  hobbes: {
    answer: { amount: 'all', holder: 'one', breach: 'obey' },
    answerNotes: { breach: '단, 내 생명이 위협받을 때는 예외' }, // 비교표에 덧붙일 설명
    sign: {
      result: '모두가 서명했다. 섬이 처음으로 조용해졌다. 이 계약, 얼마나 버틸까?',
      effects: { safety: 10, freedom: -5 }
    },

    crises: [
      {
        id: 'raid', clause: 'amount', emoji: '🔥', title: '습격',
        text: '한밤중에 비명이 들린다. 계약에 서명했던 한 무리가 약속을 깨고 창고를 덮쳤다!',
        outcomes: {
          all:  { effects: { safety: 15, freedom: -20 }, result: '모두가 힘을 넘겨 둔 덕분에 {ruler}가 곧바로 제압했다. 대신 나도 무기를 전부 내놓아야 했다.', comment: '무기 내놓으니까 불안하다고? 남들도 다 내놨잖아. 그게 안심이지.' },
          part: { effects: { safety: -30, freedom: 5 }, result: '[검수 필요] {ruler}가 나섰지만, 저마다 "그건 내 권리야"라며 맞섰다. 진압이 늦어져 창고가 다 탔다.', comment: '다들 조금씩 남겨 두니까 또 싸우잖아…' }
        },
        // 1막에서 이웃 사냥꾼을 어떻게 대했는지에 따라 덧붙는 결과
        neighbor: {
          friend:  { effects: { safety: 5 }, result: '🏹 이웃 사냥꾼이 달려와 내 집 앞을 지켜 줬다. "은혜 갚으러 왔어!"' },
          neutral: { effects: {}, result: '🏹 이웃 사냥꾼은 자기 집 문을 걸어 잠갔다.' },
          enemy:   { effects: { safety: -5 }, result: '🏹 이웃 사냥꾼은 나를 보고도 등을 돌렸다. "그 멧돼지, 맛있었어?"' }
        }
      },
      {
        id: 'rule', clause: 'holder', emoji: '📢', title: '새 규칙',
        text: '가뭄이 들었다. 하나뿐인 우물을 누가 언제 쓸지 오늘 안에 정해야 한다.',
        outcomes: {
          one:      { effects: { safety: 10, equality: -25 }, result: '주권자가 한마디로 정했다. 다툼은 바로 끝났다. 그런데 내 차례는 맨 끝이고, 이유는 듣지 못했다.', comment: '마음에 안 들어? 그래도 아무도 안 다쳤잖아.' },
          gov:      { effects: { safety: -20, property: 5 }, result: '[검수 필요] 정부가 절차를 지켜 순서를 정했다. 내 밭의 물은 지켰지만, 기다리던 사람들이 그사이 우물가에서 싸웠다.', comment: '맡긴 힘이 작으니까 다들 겁을 안 내…' },
          everyone: { effects: { safety: -35, equality: 10 }, result: '[검수 필요] 모두가 한마디씩 했다. 공평했지만 서로를 의심하느라 결론이 나지 않았고, 우물가에서 칼부림이 났다.', comment: '서로 못 믿는 사람들끼리 모여서 뭘 정해?' }
        }
      },
      {
        id: 'land', clause: 'breach', emoji: '🧱', title: '밭 빼앗기',
        text: '{ruler}가 성벽을 쌓겠다며 내 밭을 내놓으라고 한다. 보상은 없다. 부당하다!',
        outcomes: {
          obey:   { effects: { safety: 5, property: -20 }, result: '밭을 내놓았다. 억울해서 잠이 안 온다. 그래도 성벽은 올라갔고, 마을은 조용하다.', comment: '밭은 잃어도 살아. 싸움이 다시 나면 못 살고.' },
          change: { effects: { safety: -25, property: 10 }, result: '[검수 필요] "약속이 다르잖아!" 사람들이 {ruler}를 바꾸자고 일어섰다. 밭은 지켰지만, 마을이 두 편으로 갈라져 싸웠다.', comment: '끌어내리고 나면? 그다음엔 누가 우릴 말려?' }
        }
      }
    ],

    // 지표가 0이 되어 계약이 무너졌을 때 사상가의 설명
    broken: {
      safety: '거봐… 다시 "만인의 만인에 대한 투쟁"이야. 자연상태에서는 누구나 자기보존을 최우선으로 하니까, 모두를 누를 힘이 없으면 약속은 금방 깨져. 계약서에서 싸움을 못 막은 조항이 뭐였는지 봐.',
      property: '가진 걸 다 잃었네. 생명과 안전을 지킬 힘이 없으면 재산도 지킬 수 없어. 계약서를 다시 보자.',
      freedom: '자유가 하나도 남지 않았네… 권리를 넘기는 건 살아남기 위해서야. 계약서를 다시 보자.',
      equality: '한쪽으로 완전히 기울었어. 계약서를 다시 보자.'
    },
    survived: '버텼네? 네 계약, 생각보다 튼튼한데… 그런데 나라면 어떻게 썼을 것 같아?'
  }
};
