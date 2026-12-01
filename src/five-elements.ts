// 오행, 음양, 십성, 지장간. 8자를 해석할 때 쓰는 기본 정보를 계산한다.

import type { EarthlyBranch, HeavenlyStem } from './ganzhi'

export type FiveElement = '목' | '화' | '토' | '금' | '수'

export type Polarity = '양' | '음'

export type TenGod =
  | '비견'
  | '겁재'
  | '식신'
  | '상관'
  | '편재'
  | '정재'
  | '편관'
  | '정관'
  | '편인'
  | '정인'

export const TEN_GODS: readonly TenGod[] = Object.freeze([
  '비견',
  '겁재',
  '식신',
  '상관',
  '편재',
  '정재',
  '편관',
  '정관',
  '편인',
  '정인',
])

// 오행의 상생 순서: 목 -> 화 -> 토 -> 금 -> 수 -> 목. 목은 토를, 토는 수를, 수는 화를, 화는 금을, 금은 목을 극한다.
export const ELEMENTS: readonly FiveElement[] = Object.freeze(['목', '화', '토', '금', '수'])

const STEM_ELEMENTS: Readonly<Record<HeavenlyStem, FiveElement>> = Object.freeze({
  갑: '목',
  을: '목',
  병: '화',
  정: '화',
  무: '토',
  기: '토',
  경: '금',
  신: '금',
  임: '수',
  계: '수',
})

const BRANCH_ELEMENTS: Readonly<Record<EarthlyBranch, FiveElement>> = Object.freeze({
  자: '수',
  축: '토',
  인: '목',
  묘: '목',
  진: '토',
  사: '화',
  오: '화',
  미: '토',
  신: '금',
  유: '금',
  술: '토',
  해: '수',
})

// 천간의 음양. 갑 병 무 경 임이 양이고 을 정 기 신 계가 음이다.
const YANG_STEMS: ReadonlySet<HeavenlyStem> = new Set<HeavenlyStem>(['갑', '병', '무', '경', '임'])

export function getStemElement(stem: HeavenlyStem): FiveElement {
  return STEM_ELEMENTS[stem]
}

export function getBranchElement(branch: EarthlyBranch): FiveElement {
  return BRANCH_ELEMENTS[branch]
}

export function getStemPolarity(stem: HeavenlyStem): Polarity {
  return YANG_STEMS.has(stem) ? '양' : '음'
}

// 일간을 기준으로 다른 천간이 무엇(십성)인지 정한다.
//   같은 오행: 같은 음양이면 비견, 다르면 겁재
//   내가 생하는 오행: 식신(같은 음양), 상관(다른 음양)
//   내가 극하는 오행: 편재(같은 음양), 정재(다른 음양)
//   나를 극하는 오행: 편관(같은 음양), 정관(다른 음양)
//   나를 생하는 오행: 편인(같은 음양), 정인(다른 음양)
const TEN_GODS_BY_RELATION: readonly (readonly [TenGod, TenGod])[] = [
  ['비견', '겁재'],
  ['식신', '상관'],
  ['편재', '정재'],
  ['편관', '정관'],
  ['편인', '정인'],
]

export function getTenGod(dayStem: HeavenlyStem, stem: HeavenlyStem): TenGod {
  const relation =
    (ELEMENTS.indexOf(getStemElement(stem)) - ELEMENTS.indexOf(getStemElement(dayStem)) + 5) % 5
  const pair = TEN_GODS_BY_RELATION[relation]
  if (pair === undefined) throw new Error(`십성을 정할 수 없다: ${dayStem} ${stem}`)
  return getStemPolarity(stem) === getStemPolarity(dayStem) ? pair[0] : pair[1]
}

export type HiddenStemRole = '여기' | '중기' | '정기'

export interface HiddenStem {
  stem: HeavenlyStem
  // 여기는 앞 계절의 기운이 남은 것, 중기는 중간, 정기는 그 지지의 주된 기운(본기)이다.
  role: HiddenStemRole
}

// 지지 속에 숨은 천간 (여기, 중기, 정기 순서). 자 묘 유는 중기가 없다.
// 각 천간이 주도하는 일수는 학파마다 달라서 제공하지 않는다.
const HIDDEN_STEMS: Readonly<Record<EarthlyBranch, readonly HiddenStem[]>> = Object.freeze({
  자: [
    { stem: '임', role: '여기' },
    { stem: '계', role: '정기' },
  ],
  축: [
    { stem: '계', role: '여기' },
    { stem: '신', role: '중기' },
    { stem: '기', role: '정기' },
  ],
  인: [
    { stem: '무', role: '여기' },
    { stem: '병', role: '중기' },
    { stem: '갑', role: '정기' },
  ],
  묘: [
    { stem: '갑', role: '여기' },
    { stem: '을', role: '정기' },
  ],
  진: [
    { stem: '을', role: '여기' },
    { stem: '계', role: '중기' },
    { stem: '무', role: '정기' },
  ],
  사: [
    { stem: '무', role: '여기' },
    { stem: '경', role: '중기' },
    { stem: '병', role: '정기' },
  ],
  오: [
    { stem: '병', role: '여기' },
    { stem: '기', role: '중기' },
    { stem: '정', role: '정기' },
  ],
  미: [
    { stem: '정', role: '여기' },
    { stem: '을', role: '중기' },
    { stem: '기', role: '정기' },
  ],
  신: [
    { stem: '무', role: '여기' },
    { stem: '임', role: '중기' },
    { stem: '경', role: '정기' },
  ],
  유: [
    { stem: '경', role: '여기' },
    { stem: '신', role: '정기' },
  ],
  술: [
    { stem: '신', role: '여기' },
    { stem: '정', role: '중기' },
    { stem: '무', role: '정기' },
  ],
  해: [
    { stem: '무', role: '여기' },
    { stem: '갑', role: '중기' },
    { stem: '임', role: '정기' },
  ],
})

// 지지의 지장간을 여기, 중기, 정기 순서로 돌려준다. 호출마다 새 배열이다.
export function getHiddenStems(branch: EarthlyBranch): HiddenStem[] {
  return HIDDEN_STEMS[branch].map((hidden) => ({ ...hidden }))
}

// 지지의 정기(본기). 지지를 십성으로 읽을 때 이 천간을 쓴다.
export function getMainStem(branch: EarthlyBranch): HeavenlyStem {
  const main = HIDDEN_STEMS[branch].find((hidden) => hidden.role === '정기')
  if (main === undefined) throw new Error(`정기가 없다: ${branch}`)
  return main.stem
}
