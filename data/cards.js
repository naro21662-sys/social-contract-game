/*
  섬별 카드 데이터
  ─────────────────────────────────────────────
  선생님이 직접 고치는 파일입니다. 따옴표(' ')와 쉼표(,)만 지켜 주세요.

  지표 이름: safety(🛡️안전) freedom(🕊️자유) equality(⚖️평등) property(🌾재산)
  effects   : 그 선택을 했을 때 지표가 얼마나 바뀌는지 (+는 오름, -는 내림)
  result    : 선택 후 보여 줄 한 줄 결과
  outcomes  : 결과가 무작위일 때 사용. chance(확률)의 합이 1이 되게 적어 주세요.
  thinker   : 사상가다운 선택 ('left' 또는 'right')
  quote     : 사상가다운 선택을 하면 얻는 원전 카드 id (data/quotes.js), 없으면 null
  why       : 사상가라면 왜 그렇게 골랐을지 (섬 결과 화면에서 보여 줌)
*/
window.CARDS = {
  hobbes: {
    name: '홉스 섬',
    thinker: '홉스',
    emoji: '😰',
    intro: '여긴 법도, 경찰도, 왕도 없는 섬이야… 누가 날 해칠지 몰라. 문 잠갔어? 진짜로? 두 번 확인해.',
    start: { safety: 30, freedom: 80, equality: 60, property: 30 },

    // 지표가 0이 되었을 때 사상가의 설명
    gameOver: {
      safety: '거봐, 내가 뭐랬어… 법과 국가가 없는 자연상태는 "만인의 만인에 대한 투쟁" 상태야. 인간은 자기보존을 최우선으로 하니까, 서로 믿을 수 없어. 그래서 생명을 지키려면 모두를 누를 힘, 곧 국가가 필요해.',
      property: '가진 걸 지킬 힘이 없으면 언제든 빼앗겨. 자연상태에서는 내 것을 보장해 줄 법도 재판관도 없거든. 생명과 안전부터 지켜 줄 국가가 있어야 해.',
      freedom: '자유가 하나도 남지 않았네… 내 생각에도 계약의 목적은 생명 보존과 안전이야. 그래도 자연권을 넘기는 건 살아남기 위해서지, 아무 이유 없이 모든 걸 잃으려는 게 아니야.',
      equality: '모두가 무너졌어. 자연상태에서는 누구도 안전하지 않아. 다 함께 살아남으려면 계약을 맺고 주권자를 세워야 해.'
    },

    cards: [
      {
        id: 'h1', stage: '자연상태', emoji: '🌙',
        text: '밤에 낯선 사람이 오두막 문을 두드린다. "먹을 것 좀 나눠 주세요…"',
        left:  { label: '문 열고 나눠 준다', effects: { property: -10, safety: -5 }, result: '음식을 받은 그는 오두막 안을 한참 둘러보고 갔다. 불안하다.' },
        right: { label: '문 잠그고 숨는다', effects: { safety: 5, freedom: -5 }, result: '숨죽인 채 밤을 넘겼다. 무사하긴 한데, 갇혀 사는 기분이다.' },
        thinker: 'right', quote: null,
        why: '홉스는 인간이 자기보존을 최우선으로 한다고 봐요. 법이 없는 자연상태에서 낯선 사람을 믿는 건 목숨을 거는 일이에요.'
      },
      {
        id: 'h2', stage: '자연상태', emoji: '🏹',
        text: '이웃이 말한다. "같이 사냥하자. 잡으면 반씩 나누는 거야!"',
        left: {
          label: '믿고 함께 간다',
          outcomes: [
            { chance: 0.6, effects: { property: -10, safety: -10 }, result: '사슴을 잡자마자 이웃이 고기를 들고 사라졌다. 배신이다!' },
            { chance: 0.4, effects: { property: 10, safety: -5 }, result: '이번엔 약속을 지켰다. 하지만 다음에도 그럴까?' }
          ]
        },
        right: { label: '혼자 사냥한다', effects: { property: 5, safety: -5 }, result: '작은 토끼 한 마리. 적지만 빼앗길 걱정은 없다.' },
        thinker: 'right', quote: null,
        why: '자연상태에서는 약속을 어겨도 처벌할 힘이 없어요. 홉스는 협력해도 배신당할 수 있으니 서로 믿지 못한다고 봐요.'
      },
      {
        id: 'h3', stage: '자연상태', emoji: '⚔️',
        text: '멀리 무기를 든 사람들이 모여 있다. 누가 적이고 누가 친구일까?',
        left:  { label: '"나쁜 사람만 조심하면 돼"', effects: { safety: -10 }, result: '방심한 사이 누군가 울타리를 넘어왔다.' },
        right: { label: '"누구든 나를 해칠 수 있어" 경계한다', effects: { safety: 10, freedom: -10 }, result: '밤낮으로 망을 본다. 살아는 있지만 마음 편할 날이 없다.' },
        thinker: 'right', quote: 'hobbes-1',
        why: '홉스는 자연상태를 "만인의 만인에 대한 투쟁" 상태로 봐요. 특정한 나쁜 사람이 아니라 모두가 서로에게 위협이 돼요.'
      },
      {
        id: 'h4', stage: '자연상태', emoji: '🌾',
        text: '누군가 내 밭을 빼앗았다. 법도 재판관도 없다.',
        left:  { label: '쳐들어가 되찾는다', effects: { property: 10, safety: -15 }, result: '밭은 되찾았지만, 그 사람이 복수를 다짐했다.' },
        right: { label: '물러나 목숨부터 지킨다', effects: { property: -10, safety: 5 }, result: '밭은 잃었다. 그래도 살아 있다.' },
        thinker: 'right', quote: null,
        why: '홉스에게 가장 중요한 건 생명 보존이에요. 재산을 지키려다 목숨을 잃으면 아무 소용이 없어요.'
      },
      {
        id: 'h5', stage: '자연상태', emoji: '😩',
        text: '매일 밤 잠 못 자고, 늘 배고프다. 이렇게 계속 살 수 있을까?',
        left:  { label: '지금처럼 각자 알아서 산다', effects: { safety: -15 }, result: '오늘도 누군가 습격당했다는 소문이 들린다.' },
        right: { label: '모두를 누를 강한 힘이 필요하다', effects: { safety: 5, freedom: -5 }, result: '다른 사람들도 같은 생각을 하기 시작했다.' },
        thinker: 'right', quote: null,
        why: '홉스는 자연상태의 공포에서 벗어나려면 모두를 누를 강한 힘, 곧 국가(주권자)가 필요하다고 봐요.'
      },
      {
        id: 'h6', stage: '계약', emoji: '🤝',
        text: '마을 사람들이 모였다. "이 싸움을 어떻게 멈추지?"',
        left:  { label: '각자 무기를 들고 서로 감시한다', effects: { freedom: 5, safety: -10 }, result: '감시는 또 다른 싸움을 불렀다.' },
        right: { label: '모두 자연권을 내려놓기로 약속한다', effects: { safety: 15, freedom: -15 }, result: '처음으로 마음 놓고 잠든 사람들이 생겼다.' },
        thinker: 'right', quote: null,
        why: '홉스는 생명 보존과 안전을 위해 사람들이 서로 계약을 맺고 자연권을 내려놓는다고 봐요.'
      },
      {
        id: 'h7', stage: '계약', emoji: '📜',
        text: '계약서를 쓴다. 내 권리를 얼마나 넘길까?',
        left:  { label: '일부만 넘기고 나머지는 내가 갖는다', effects: { freedom: 5, safety: -10 }, result: '"그럼 나도 일부만!" 다들 조금씩 남기자 다툼이 다시 시작됐다.' },
        right: { label: '전부 넘긴다', effects: { safety: 20, freedom: -15 }, result: '모두가 똑같이 전부 넘겼다. 이제 아무도 함부로 싸울 수 없다.' },
        thinker: 'right', quote: 'hobbes-2',
        why: '홉스는 자연권을 주권자에게 전부 양도해야 한다고 봐요. 일부만 남기면 다시 투쟁 상태로 돌아갈 수 있어요. (일부만 맡기는 건 로크의 생각이에요!)'
      },
      {
        id: 'h8', stage: '계약', emoji: '👑',
        text: '넘긴 권리를 누구에게 맡길까?',
        left:  { label: '마을 사람 모두에게', effects: { equality: 10, safety: -10 }, result: '모두가 결정하려니 의견이 갈려 다시 시끄러워졌다.' },
        right: { label: '한 명의 주권자에게', effects: { safety: 15, equality: -10 }, result: '거대한 그림자가 섬을 덮는다. 리바이어던이 태어났다!' },
        thinker: 'right', quote: 'hobbes-3',
        why: '홉스는 권리를 특정한 주권자에게 넘긴다고 봐요. 공동체 전체에 넘기는 건 루소의 생각이에요.'
      },
      {
        id: 'h9', stage: '리바이어던', emoji: '💰',
        text: '주권자가 성벽과 군대를 위해 세금을 걷는다.',
        left:  { label: '거부한다', effects: { property: 5, safety: -15 }, result: '나 같은 사람이 늘자 성벽 공사가 멈췄다.' },
        right: { label: '낸다', effects: { property: -10, safety: 10 }, result: '아깝지만, 성벽이 올라가는 걸 보니 마음이 놓인다.' },
        thinker: 'right', quote: null,
        why: '홉스에게 주권자는 절대적이에요. 주권자의 명령에 따르는 것이 모두의 안전을 지키는 길이에요.'
      },
      {
        id: 'h10', stage: '리바이어던', emoji: '📢',
        text: '광장에서 누군가 외친다. "주권자가 틀렸다! 끌어내리자!"',
        left:  { label: '동참한다', effects: { freedom: 10, safety: -20 }, result: '광장이 아수라장이 됐다. 자연상태의 냄새가 난다…' },
        right: { label: '거절하고 주권자를 따른다', effects: { safety: 10, freedom: -5 }, result: '소동은 금방 가라앉았다.' },
        thinker: 'right', quote: null,
        why: '홉스는 원칙적으로 저항권을 인정하지 않아요. 주권자를 무너뜨리면 다시 만인의 투쟁으로 돌아가기 때문이에요.'
      },
      {
        id: 'h11', stage: '리바이어던', emoji: '🧱',
        text: '주권자가 성벽 공사에 나오라고 명령한다. 힘들지만 목숨이 위험한 일은 아니다.',
        left:  { label: '부당하니 거부한다', effects: { freedom: 5, safety: -10 }, result: '명령을 어긴 사람들 때문에 성벽에 구멍이 났다.' },
        right: { label: '명령을 따른다', effects: { safety: 5, freedom: -10 }, result: '허리가 아프다. 그래도 성벽은 튼튼해졌다.' },
        thinker: 'right', quote: null,
        why: '생명이 위협받는 것이 아니라면, 홉스는 주권자의 명령에 따라야 한다고 봐요.'
      },
      {
        id: 'h12', stage: '리바이어던', emoji: '⚠️',
        text: '주권자가 아무 죄 없는 나를 처형하라고 명령했다!',
        left:  { label: '순순히 따른다', effects: { safety: -30 }, result: '…정말 이게 맞는 걸까?' },
        right: { label: '도망쳐 목숨을 지킨다', effects: { safety: 5, freedom: 5 }, result: '숲으로 몸을 피했다. 살았다!' },
        thinker: 'right', quote: null,
        why: '반전! 홉스도 주권자가 내 생명을 위협할 때는 자기보존을 위해 저항할 수 있다고 봐요. 계약의 목적이 생명 보존이기 때문이에요.'
      }
    ]
  }
};
