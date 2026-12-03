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
  badge     : 선택지에 붙는 특별 표시 (예: '🔓 새 선택지'), 없으면 생략
  contract  : 섬 결과 화면에서 사상가가 정리하는 계약 방식
*/
window.CARDS = {
  hobbes: {
    name: '홉스 섬',
    thinker: '홉스',
    emoji: '😰',
    intro: '여긴 법도, 경찰도, 왕도 없는 섬이야… 누가 날 해칠지 몰라. 문 잠갔어? 진짜로? 두 번 확인해.',
    start: { safety: 30, freedom: 80, equality: 60, property: 30 },

    // 섬 결과 화면 1: 사상가가 정리하는 계약 방식
    contract: {
      speech: '살아남으려면 어쩔 수 없었어. 우리는 서로 계약을 맺고 자연권을 주권자에게 전부 넘겼지. 덕분에 이제 밤에 잠을 잘 수 있어!',
      who: '주권자(절대군주)',
      how: '자연권을 전부 양도',
      goal: '생명 보존과 안전',
      resist: '원칙적으로 불인정 (단, 주권자가 내 생명을 위협하면 자기보존을 위해 저항 가능)'
    },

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
  },

  /* ───────────────────────── 로크 섬 ───────────────────────── */
  locke: {
    name: '로크 섬',
    thinker: '로크',
    emoji: '🎩',
    intro: '어서 오게. 이 섬은 대체로 평화롭다네. 다들 이성이 있어서 자연법을 알고 따르거든. 다만… 다툼이 생기면 누가 공정하게 판결해 주겠나?',
    start: { safety: 60, freedom: 60, equality: 50, property: 60 },

    contract: {
      speech: '우리는 생명·자유·재산을 지키려고 정부를 세웠다네. 하지만 자연권까지 넘긴 건 아니야. 자연법을 집행하고 처벌할 권리만 믿고 맡긴(신탁) 것이지. 정부가 그 믿음을 어기면? 국민이 바꿀 수 있다네.',
      who: '정부 (국민의 신탁을 받음, 입법권 우위)',
      how: '자연법을 집행·처벌할 권리만 일부 위임(신탁). 생명·자유·재산이라는 자연권은 그대로 가짐',
      goal: '생명·자유·재산(소유권) 보호',
      resist: '인정 (정부가 신탁을 어기면 저항하고 교체할 수 있음)'
    },

    gameOver: {
      safety: '자네, 자연상태는 자연법이 있어 대체로 평화롭지만, 분쟁을 공정하게 판결해 줄 재판관이 없어 불안정하다네. 그래서 사람들은 정부를 세워 생명·자유·재산을 지키려 하지.',
      freedom: '자유를 모두 잃고 말았군. 정부는 국민의 신탁을 받아 생명·자유·재산을 보호하는 존재라네. 정부가 신탁을 어기면 국민은 저항하고 정부를 바꿀 수 있지. 참기만 할 필요는 없었다네.',
      property: '자네 땀 흘려 얻은 건 자네 것이라네. 생명·자유·재산(소유권)을 보호하는 것, 그게 바로 정부를 세우는 목적이지.',
      equality: '저마다 자기 사건을 스스로 판결하니 불공정이 쌓였다네. 자연상태에는 공정한 재판관이 없어. 그래서 공정한 법과 재판관을 둔 정부가 필요하지.'
    },

    cards: [
      {
        id: 'l1', stage: '자연상태', emoji: '🍎',
        text: '숲에서 내가 땀 흘려 딴 사과 한 바구니. 이웃이 말한다. "그거 그냥 나랑 반씩 나누자."',
        left:  { label: '그냥 반을 준다', effects: { property: -10, equality: 5 }, result: '이웃은 고맙다는 말도 없이 사과를 가져갔다.' },
        right: { label: '"내가 일해서 얻은 거야" 정중히 거절한다', effects: { property: 10 }, result: '이웃도 고개를 끄덕였다. "하긴, 네가 딴 거지."' },
        thinker: 'right', quote: null,
        why: '로크는 생명·자유·재산(소유권)을 자연권으로 봐요. "자네 땀 흘려 얻은 건 자네 것이라네."'
      },
      {
        id: 'l2', stage: '자연상태', emoji: '🌙',
        text: '아무도 보지 않는 밤. 옆집 밭의 곡식을 몰래 가져갈 수 있다. 법도 경찰도 없다.',
        left:  { label: '아무도 모르니 가져간다', effects: { property: 10, safety: -10 }, result: '다음 날, 옆집 사람이 몽둥이를 들고 범인을 찾아다닌다.' },
        right: { label: '남의 재산은 건드리지 않는다', effects: { safety: 5 }, result: '편안하게 잠들었다. 이 섬은 원래 이렇게 평화롭다.' },
        thinker: 'right', quote: 'locke-1',
        why: '로크에게 자연상태는 자유의 상태지만 방종의 상태는 아니에요. 이성이 알려 주는 자연법은 "남의 생명·자유·재산을 해치지 말라"고 해요.'
      },
      {
        id: 'l3', stage: '자연상태', emoji: '🐄',
        text: '이웃의 소가 내 밭을 망쳤다. 재판관이 없으니 내가 직접 판결해야 한다.',
        left:  { label: '화가 나니 소를 끌고 와 버린다', effects: { property: 10, safety: -10, equality: -5 }, result: '이웃은 "도둑이야!"라고 소리쳤다. 둘 사이에 원한이 생겼다.' },
        right: { label: '망친 만큼만 보상받는다', effects: { property: 5, equality: -5 }, result: '이웃은 보상했지만 "네 맘대로 정한 값이잖아"라며 투덜댔다.' },
        thinker: 'right', quote: null,
        why: '로크는 인간이 이성적이어서 자연법을 알고 따를 수 있다고 봐요. 하지만 내가 내 일을 직접 판결하면, 아무리 조심해도 불공정하다는 말을 듣게 돼요.'
      },
      {
        id: 'l4', stage: '자연상태', emoji: '⚖️',
        text: '비슷한 다툼이 섬 곳곳에서 생긴다. 다들 자기 일은 자기가 판결하니 불만이 쌓여 간다.',
        left:  { label: '힘 센 쪽이 이기면 그만이다', effects: { safety: -15, equality: -10 }, result: '다툼이 싸움으로 번졌다.' },
        right: { label: '공정한 재판관과 법이 필요하다', effects: { safety: 5 }, result: '"맞아, 우리에겐 공정한 심판이 필요해!" 사람들이 모이기 시작했다.' },
        thinker: 'right', quote: null,
        why: '로크의 자연상태는 대체로 평화롭지만 불안정해요. 분쟁을 해결할 공정한 재판관이 없기 때문이에요.'
      },
      {
        id: 'l5', stage: '계약', emoji: '🤝',
        text: '마을 회의. "우리끼리 약속하고 정부를 세우자!"',
        left:  { label: '귀찮아, 지금처럼 각자 알아서', effects: { safety: -10, equality: -5 }, result: '불만은 계속 쌓여 간다.' },
        right: { label: '정부를 세우는 데 동의한다', effects: { safety: 10, freedom: -5 }, result: '모두가 손을 들었다. 새로운 약속이 시작된다.' },
        thinker: 'right', quote: null,
        why: '로크는 생명·자유·재산을 더 확실히 보호하려고 사람들이 동의하여 정부를 세운다고 봐요.'
      },
      {
        id: 'l6', stage: '계약', emoji: '📜',
        text: '정부에 무엇을 맡길까?',
        left:  { label: '생명·자유·재산까지 모든 권리를 맡긴다', effects: { safety: 10, freedom: -20, property: -10 }, result: '정부가 너무 커졌다. 어딘가 홉스 섬 냄새가 난다…' },
        right: { label: '자연법을 집행하고 처벌할 권리만 맡긴다', effects: { safety: 10, freedom: -5 }, result: '생명·자유·재산은 그대로 내 것. 재판과 처벌만 정부가 맡는다.' },
        thinker: 'right', quote: 'locke-2',
        why: '로크는 권리를 전부 넘기지 않아요. 생명·자유·재산이라는 자연권은 그대로 가지고, 자연법을 집행·처벌할 권리만 정부에 맡겨요(신탁).'
      },
      {
        id: 'l7', stage: '계약', emoji: '🏛️',
        text: '정부를 어떻게 꾸릴까?',
        left:  { label: '왕 한 명에게 모든 권력을 준다', effects: { safety: 5, freedom: -15 }, result: '왕의 말 한마디로 모든 게 정해진다.' },
        right: { label: '대표를 뽑고, 법을 만드는 권력과 집행하는 권력을 나눈다', effects: { freedom: 5, equality: 5 }, result: '입법부와 집행부가 생겼다. 서로 견제한다.' },
        thinker: 'right', quote: null,
        why: '로크는 대의제와 권력분립(입법권·집행권·동맹권)을 선호해요. 그리고 법을 만드는 입법권이 우위에 있다고 봐요.'
      },
      {
        id: 'l8', stage: '정부', emoji: '💰',
        text: '국민이 뽑은 대표들이 재판소와 경비대를 운영할 세금을 정했다.',
        left:  { label: '내 재산이니 안 낸다', effects: { property: 5, safety: -10 }, result: '재판소 문이 닫혔다. 다시 각자 판결해야 하나?' },
        right: { label: '대표들이 정한 세금이니 낸다', effects: { property: -5, safety: 5 }, result: '재판소가 문을 열었다. 이제 공정한 판결을 받을 수 있다.' },
        thinker: 'right', quote: null,
        why: '로크에게 정부는 국민의 신탁을 받아 생명·자유·재산을 보호하는 존재예요. 국민의 대표가 만든 법을 따르는 것은 그 약속을 지키는 일이에요.'
      },
      {
        id: 'l9', stage: '정부', emoji: '👨‍⚖️',
        text: '이웃과 다시 다툼이 생겼다. 이번엔 재판소가 판결을 내렸다. 그런데 결과가 좀 아쉽다.',
        left:  { label: '마음에 안 드니 직접 복수한다', effects: { safety: -10, equality: -5 }, result: '자연상태로 되돌아가는 길이다…' },
        right: { label: '공정한 재판소의 판결을 따른다', effects: { safety: 5, equality: 5 }, result: '다툼이 깔끔하게 끝났다.' },
        thinker: 'right', quote: null,
        why: '사람들은 자연법을 집행·처벌할 권리를 정부에 맡겼어요. 그러니 이제는 직접 처벌하지 않고 공정한 재판에 따라요.'
      },
      {
        id: 'l10', stage: '정부', emoji: '😠',
        text: '그런데 집행부의 왕이 법을 무시하고 사람들의 재산을 마음대로 빼앗기 시작했다.',
        left:  { label: '정부가 하는 일이니 참는다', effects: { property: -20, freedom: -10 }, result: '왕은 더 많은 것을 가져갔다.' },
        right: { label: '법에 따라 바로잡으라고 항의한다', effects: { property: -10, safety: -5 }, result: '항의는 무시당했다. 상황이 심상치 않다.' },
        thinker: 'right', quote: null,
        why: '로크에게 정부는 국민의 재산을 보호하라고 신탁받은 존재예요. 재산을 마음대로 빼앗는 것은 그 신탁을 어기는 일이에요.'
      },
      {
        id: 'l11', stage: '정부', emoji: '🔥',
        text: '왕이 국민의 대표들을 쫓아내고 재산을 계속 빼앗는다. 사람들이 웅성거린다.',
        left:  { label: '그래도 정부에 복종한다', effects: { property: -20, freedom: -15 }, result: '이제 내 것이라 부를 수 있는 게 거의 없다.' },
        right: { label: '신탁을 어긴 정부에 저항하고 새 정부를 세운다', badge: '🔓 새 선택지: 저항권', effects: { safety: -15, freedom: 10, property: 10 }, result: '사람들이 함께 일어섰다. 신탁을 어긴 정부는 물러났다!' },
        thinker: 'right', quote: 'locke-3',
        why: '로크는 저항권을 인정해요. 정부가 신탁을 어기면 국민은 저항하고 정부를 바꿀 수 있어요. 최고 권력은 여전히 국민에게 있기 때문이에요.'
      },
      {
        id: 'l12', stage: '새 정부', emoji: '🗳️',
        text: '새 정부를 세운다. 최종 권력은 누구에게 있어야 할까?',
        left:  { label: '새 왕에게 다시 모두 맡긴다', effects: { safety: 5, freedom: -15 }, result: '같은 일이 또 생기지 않을까?' },
        right: { label: '국민에게 있다. 정부는 국민의 신탁을 받을 뿐', effects: { freedom: 10, equality: 5 }, result: '국민이 뽑은 대표들이 다시 모였다. 섬에 평화가 돌아왔다.' },
        thinker: 'right', quote: null,
        why: '로크에게 주권은 국민에게 있어요. 정부는 국민의 신탁을 받아 권력을 맡아 둘 뿐이에요.'
      }
    ]
  },

  /* ───────────────────────── 루소 섬 ───────────────────────── */
  rousseau: {
    name: '루소 섬',
    thinker: '루소',
    emoji: '🌿',
    intro: '아, 이 숲의 바람… 여기서는 모두가 자유롭고 평등해. 사람은 본래 선하거든. 그런데 왜 이렇게 불안한 예감이 들지?',
    start: { safety: 60, freedom: 100, equality: 100, property: 40 },

    contract: {
      speech: '울타리 이전으로 돌아갈 수는 없어. 대신 우리는 각자 모든 권리를 공동체 전체에 넘겼어. 나를 포함한 모두에게 넘겼으니, 결국 누구에게도 예속되지 않지. 이제 공동선을 향한 일반의지에 따라 함께 법을 만들어!',
      who: '공동체 전체 (나를 포함한 모두)',
      how: '모든 권리를 공동체 전체에 양도',
      goal: '자유와 평등 회복',
      resist: '일반의지에 어긋나는 정부는 인민이 바꿀 수 있음 (주권은 인민에게 있고, 양도·분할·대표할 수 없음)'
    },

    gameOver: {
      equality: '그 울타리만 없었어도… 사유재산이 생기면서 불평등과 예속이 시작됐어. 사회계약으로 자유와 평등을 되찾아야 해. 공동체 전체에 권리를 넘기고, 공동선을 향한 일반의지에 따라 함께 법을 만드는 거야.',
      freedom: '자유를 몽땅 잃어버렸어… 특정한 누군가에게 권리를 넘기면 그 사람에게 예속될 뿐이야. 나를 포함한 공동체 전체에 넘겨야 계약 후에도 자유로울 수 있어.',
      safety: '다툼이 끝없이 이어졌어. 저마다 사적 이익만 좇으면 공동체가 무너져. 공동선을 향하는 일반의지가 필요해.',
      property: '가진 것이 다 사라졌어. 불평등이 커지면 많은 사람이 남에게 기대어 살게 돼. 사회계약의 목적은 자유와 평등을 회복하는 거야.'
    },

    cards: [
      {
        id: 'r1', stage: '자연상태', emoji: '🦌',
        text: '숲에서 다리를 다친 사람을 만났다. 아는 사이는 아니다.',
        left:  { label: '내 일이 아니니 지나간다', effects: { equality: -5 }, result: '뒤를 돌아보니 그 사람이 혼자 절뚝거리고 있다.' },
        right: { label: '안쓰러워서 열매를 나눠 주고 돕는다', effects: { property: -5 }, result: '그 사람이 활짝 웃었다. 마음이 따뜻해진다.' },
        thinker: 'right', quote: null,
        why: '루소는 인간이 본래 선하다고 봐요. 자기를 아끼는 마음(자기애)과 남의 고통을 안타까워하는 마음(연민)을 함께 지니고 있어요.'
      },
      {
        id: 'r2', stage: '자연상태', emoji: '🍓',
        text: '올해는 열매가 풍성하다. 얼마나 딸까?',
        left:  { label: '최대한 많이 따서 쌓아 둔다', effects: { property: 10, equality: -10 }, result: '내 창고는 가득 찼다. 다른 사람들이 힐끔힐끔 쳐다본다.' },
        right: { label: '오늘 필요한 만큼만 딴다', effects: { property: 5 }, result: '숲에는 아직 모두가 먹을 열매가 남아 있다.' },
        thinker: 'right', quote: null,
        why: '루소의 자연상태는 자유롭고 평등한 상태예요. 남보다 많이 가지려는 마음이 생기면서 불평등이 시작돼요.'
      },
      {
        id: 'r3', stage: '울타리', emoji: '🚧',
        text: '누군가 땅에 울타리를 치고 외쳤다. "이건 내 땅이야!" 사람들은 그 말을 믿었다.',
        left:  { label: '좋은 생각이다, 나도 울타리를 친다', effects: { property: 20, equality: -20, freedom: -5 }, result: '섬 곳곳에 울타리가 생겼다. 땅이 없는 사람들도 생겼다.' },
        right: { label: '"땅은 원래 모두의 것인데…" 문제를 느낀다', effects: { equality: -5 }, result: '하지만 울타리는 이미 세워졌다. 평등이 조금씩 줄어든다.' },
        thinker: 'right', quote: 'rousseau-1',
        why: '루소는 사유재산이 생기면서 불평등과 예속이 나타났다고 봐요. 울타리를 친 최초의 사람이 그 시작이에요.'
      },
      {
        id: 'r4', stage: '울타리', emoji: '⛓️',
        text: '땅이 없는 사람들은 울타리 주인 밑에서 일해야 먹고살 수 있게 됐다.',
        left:  { label: '"능력껏 가진 건데 뭐가 문제야?"', effects: { equality: -20, freedom: -15 }, result: '부자는 더 부자가 되고, 땅 없는 사람은 주인의 눈치를 본다.' },
        right: { label: '"사유재산이 불평등과 예속을 낳았어"', effects: { equality: -10, freedom: -5 }, result: '문제를 알아차렸다. 하지만 어떻게 바꿀 수 있을까?' },
        thinker: 'right', quote: null,
        why: '루소는 사유재산이 생기면서 사람들 사이에 불평등이 생기고, 가난한 사람이 가진 사람에게 기대어 사는 예속이 나타났다고 봐요.'
      },
      {
        id: 'r5', stage: '울타리', emoji: '🌲',
        text: '친구가 말한다. "울타리를 다 부수고 옛날 숲으로 돌아가자!"',
        left:  { label: '그래, 옛날로 돌아가자', effects: { safety: -15, property: -10, equality: -5, freedom: -5 }, result: '울타리 하나를 부쉈지만 싸움만 커졌다. 시간은 되돌릴 수 없었다.' },
        right: { label: '돌아갈 순 없어. 새로운 약속으로 자유와 평등을 되찾자', effects: { safety: 5, equality: -5, freedom: -5 }, result: '사람들이 고개를 끄덕였다. "새로운 약속이라고?"' },
        thinker: 'right', quote: null,
        why: '루소는 사유재산 이전으로 돌아가자고 하지 않았어요. 『사회계약론』의 목표는 사회계약을 통해 자유와 평등을 회복하는 거예요.'
      },
      {
        id: 'r6', stage: '계약', emoji: '🤝',
        text: '모두가 광장에 모였다. "어떻게 해야 자유와 평등을 되찾을 수 있을까?"',
        left:  { label: '가장 힘센 사람에게 권리를 다 맡기자', effects: { safety: 10, freedom: -20, equality: -15 }, result: '힘센 사람이 왕이 됐다. 다들 그의 눈치를 본다.' },
        right: { label: '각자 모든 권리를 공동체 전체에 내놓자', effects: { freedom: 5, equality: 10, property: -10 }, result: '모두가 똑같은 조건으로 계약했다. 누구도 누구의 주인이 아니다.' },
        thinker: 'right', quote: 'rousseau-2',
        why: '루소는 모든 권리를 특정한 사람이 아니라 공동체 전체에 양도한다고 봐요.'
      },
      {
        id: 'r7', stage: '계약', emoji: '🤔',
        text: '누군가 묻는다. "권리를 전부 넘기면 홉스 섬이랑 똑같은 거 아냐?"',
        left:  { label: '맞아, 결국 똑같아', effects: { freedom: -10 }, result: '사람들이 불안해하기 시작했다.' },
        right: { label: '아니, 나를 포함한 모두에게 넘기니 계약 후에도 자유로워', effects: { freedom: 5 }, result: '"아하! 내가 나에게 넘기는 거구나." 사람들의 표정이 밝아졌다.' },
        thinker: 'right', quote: null,
        why: '홉스는 특정 주권자에게, 루소는 공동체 전체(나를 포함한 모두)에게 넘겨요. 그래서 루소는 계약 후에도 자유를 유지할 수 있다고 봐요.'
      },
      {
        id: 'r8', stage: '공동체', emoji: '🗳️',
        text: '마을의 법은 어떻게 만들까?',
        left:  { label: '대표 몇 명을 뽑아 맡기자', effects: { freedom: -15, equality: -5 }, result: '대표들끼리 법을 정했다. 다른 사람들은 구경만 한다.' },
        right: { label: '모든 인민이 직접 모여 함께 정하자', effects: { equality: 5 }, result: '광장에 모두가 모였다. 시끄럽지만 모두의 목소리가 들린다.' },
        thinker: 'right', quote: null,
        why: '루소에게 주권은 인민에게 있고, 양도하거나 나누거나 대표할 수 없어요. 그래서 루소는 직접민주주의를 선호해요.'
      },
      {
        id: 'r9', stage: '공동체', emoji: '💧',
        text: '우물 쓰는 규칙을 정한다. 다들 "내 밭에 물을 더!"라고 외친다.',
        left:  { label: '각자 원하는 것을 모아서 합친다', effects: { equality: -15, property: 10 }, result: '목소리 큰 사람들이 물을 더 가져갔다.' },
        right: { label: '모두에게 좋은 것(공동선)이 무엇인지 묻는다', effects: { equality: 5 }, result: '모든 밭에 고르게 물이 돌아가는 규칙이 생겼다.' },
        thinker: 'right', quote: 'rousseau-3',
        why: '일반의지는 공동체 전체의 공동선을 지향하는 의지예요. 개인의 사적 이익을 단순히 합한 것은 전체의지로, 일반의지와 달라요.'
      },
      {
        id: 'r10', stage: '공동체', emoji: '✋',
        text: '투표 결과 51 대 49. "부자 가족들만 우물을 더 쓴다"로 정해졌다. 이것이 일반의지일까?',
        left:  { label: '다수결로 정했으니 일반의지다', effects: { equality: -15 }, result: '가난한 가족들의 밭이 말라 간다.' },
        right: { label: '공동선을 향하지 않으면 일반의지가 아니다', effects: { safety: 5 }, result: '사람들이 다시 모여 모두를 위한 규칙을 찾기로 했다.' },
        thinker: 'right', quote: null,
        why: '일반의지는 다수결이 아니에요. 공동선을 향한 의지예요. 사적 이익을 합한 전체의지와도 달라요.'
      },
      {
        id: 'r11', stage: '공동체', emoji: '📜',
        text: '모두가 함께 만든 법이 오늘 내 이익과는 조금 다르다.',
        left:  { label: '내 이익과 다르니 무시한다', effects: { property: 10, equality: -10, safety: -10 }, result: '다른 사람들도 하나둘 법을 무시하기 시작했다.' },
        right: { label: '우리가 함께 만든 법이니 따른다', effects: { safety: 5, property: -5 }, result: '공동체가 단단해졌다.' },
        thinker: 'right', quote: null,
        why: '루소는 공동체 전체(나를 포함한 모두)에게 권리를 넘기고 일반의지에 따라 함께 법을 만들기 때문에, 그 법을 따르면서도 자유를 유지할 수 있다고 봐요.'
      },
      {
        id: 'r12', stage: '공동체', emoji: '🏛️',
        text: '법을 집행하는 정부가 일반의지와 어긋나게 몇몇 사람에게만 유리한 일을 한다.',
        left:  { label: '정부가 정했으니 따른다', effects: { freedom: -15, equality: -15 }, result: '몇몇 사람만 점점 더 힘이 세진다.' },
        right: { label: '인민이 정부를 바꾼다', effects: { safety: -5, property: 5 }, result: '인민이 모여 정부를 새로 세웠다. 주인은 인민이다!' },
        thinker: 'right', quote: null,
        why: '루소에게 주권은 인민에게 있어요. 일반의지에 어긋나는 정부는 인민이 바꿀 수 있어요.'
      }
    ]
  }
};
