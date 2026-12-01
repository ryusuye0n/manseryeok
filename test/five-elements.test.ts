import { describe, expect, it } from 'vitest'
import {
  analyzePillars,
  EARTHLY_BRANCHES,
  type EarthlyBranch,
  ELEMENTS,
  type FiveElement,
  type FourPillars,
  getBranchElement,
  getHiddenStems,
  getMainStem,
  getStemElement,
  getStemPolarity,
  getTenGod,
  HEAVENLY_STEMS,
  type HeavenlyStem,
  type Pillar,
  TEN_GODS,
  type TenGod,
} from '../src/index'

const STEM_ORDER = '갑을병정무기경신임계'
const pillar = (text: string): Pillar => {
  const stem = text[0] as HeavenlyStem
  const branch = text[1] as EarthlyBranch
  const stemIndex = HEAVENLY_STEMS.indexOf(stem)
  const branchIndex = EARTHLY_BRANCHES.indexOf(branch)
  for (let index = 0; index < 60; index++) {
    if (index % 10 === stemIndex && index % 12 === branchIndex) return { stem, branch, index }
  }
  throw new Error(`없는 간지: ${text}`)
}

// 독립 계산 표본: 외부 라이브러리(lunar-javascript 1.7.8)의 표(LunarUtil)와 8자 계산 결과에서 가져왔다.
// 1. 일간(줄)과 천간(갑을병정무기경신임계 순서)의 십성 100가지
const TEN_GOD_TABLE: Readonly<Record<string, string>> = {
  갑: '비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인',
  을: '겁재 비견 상관 식신 정재 편재 정관 편관 정인 편인',
  병: '편인 정인 비견 겁재 식신 상관 편재 정재 편관 정관',
  정: '정인 편인 겁재 비견 상관 식신 정재 편재 정관 편관',
  무: '편관 정관 편인 정인 비견 겁재 식신 상관 편재 정재',
  기: '정관 편관 정인 편인 겁재 비견 상관 식신 정재 편재',
  경: '편재 정재 편관 정관 편인 정인 비견 겁재 식신 상관',
  신: '정재 편재 정관 편관 정인 편인 겁재 비견 상관 식신',
  임: '식신 상관 편재 정재 편관 정관 편인 정인 비견 겁재',
  계: '상관 식신 정재 편재 정관 편관 정인 편인 겁재 비견',
}

// 2. 천간과 지지의 오행
const STEM_ELEMENTS = '갑:목 을:목 병:화 정:화 무:토 기:토 경:금 신:금 임:수 계:수'
const BRANCH_ELEMENTS = '자:수 축:토 인:목 묘:목 진:토 사:화 오:화 미:토 신:금 유:금 술:토 해:수'

// 3. 라이브러리의 지장간(첫째가 정기). 라이브러리는 자 묘 유를 한 글자로 줄인 표기를 써서 우리 값이 이것을 포함해야 한다.
const LIBRARY_HIDDEN =
  '자:계 축:기계신 인:갑병무 묘:을 진:무을계 사:병경무 오:정기 미:기정을 신:경임무 유:신 술:무신정 해:임갑'

// 4. 8자 표본: 연 월 일 시주, 천간의 십성(일간은 -), 지지 정기의 십성, 지지 안의 모든 십성(정기부터)
const SAMPLES: readonly (readonly [string, string, string, string])[] = [
  [
    '무신 갑인 을해 임오',
    '정재 겁재 - 정인',
    '정관 겁재 정인 식신',
    '정관/정인/정재 겁재/상관/정재 정인/겁재 식신/편재',
  ],
  [
    '신미 임진 정해 경자',
    '편재 정관 - 정재',
    '식신 상관 정관 편관',
    '식신/비견/편인 상관/편인/편관 정관/정인 편관',
  ],
  [
    '무술 임술 경자 병술',
    '편인 식신 - 편관',
    '편인 편인 상관 편인',
    '편인/겁재/정관 편인/겁재/정관 상관 편인/겁재/정관',
  ],
  [
    '경진 무인 갑자 을해',
    '편관 편재 - 겁재',
    '편재 비견 정인 편인',
    '편재/겁재/정인 비견/식신/편재 정인 편인/비견',
  ],
  [
    '무인 갑인 무자 계축',
    '비견 편관 - 정재',
    '편관 편관 정재 겁재',
    '편관/편인/비견 편관/편인/비견 정재 겁재/정재/상관',
  ],
  [
    '계축 임술 갑오 갑술',
    '정인 편인 - 비견',
    '정재 편재 상관 편재',
    '정재/정인/정관 편재/정관/상관 상관/정재 편재/정관/상관',
  ],
  [
    '경술 계미 기유 기사',
    '상관 편재 - 비견',
    '겁재 비견 식신 정인',
    '겁재/식신/편인 비견/편인/편관 식신 정인/상관/겁재',
  ],
  [
    '계유 정사 병인 임진',
    '정관 겁재 - 편관',
    '정재 비견 편인 식신',
    '정재 비견/편재/식신 편인/비견/식신 식신/정인/정관',
  ],
  ['기유 병자 임자 계묘', '정관 편재 - 겁재', '정인 겁재 겁재 상관', '정인 겁재 겁재 상관'],
  [
    '기사 병인 무인 정사',
    '겁재 편인 - 정인',
    '편인 편관 편관 편인',
    '편인/식신/비견 편관/편인/비견 편관/편인/비견 편인/식신/비견',
  ],
  [
    '임신 계묘 계미 정사',
    '겁재 비견 - 편재',
    '정인 식신 편관 정재',
    '정인/겁재/정관 식신 편관/편재/식신 정재/정인/정관',
  ],
  [
    '계유 정사 경인 계미',
    '상관 정관 - 상관',
    '겁재 편관 편재 정인',
    '겁재 편관/비견/편인 편재/편관/편인 정인/정관/정재',
  ],
  [
    '무진 갑인 계미 갑인',
    '정관 상관 - 상관',
    '정관 상관 편관 상관',
    '정관/식신/비견 상관/정재/정관 편관/편재/식신 상관/정재/정관',
  ],
  [
    '병술 갑오 병술 병신',
    '비견 편인 - 비견',
    '식신 겁재 식신 편재',
    '식신/정재/겁재 겁재/상관 식신/정재/겁재 편재/편관/식신',
  ],
  [
    '임술 신해 정유 신축',
    '정관 편재 - 편재',
    '상관 정관 편재 식신',
    '상관/편재/비견 정관/정인 편재 식신/편관/편재',
  ],
  [
    '무자 을묘 신해 기해',
    '정인 편재 - 편인',
    '식신 편재 상관 상관',
    '식신 편재 상관/정재 상관/정재',
  ],
  [
    '무술 경신 기해 신미',
    '겁재 상관 - 식신',
    '겁재 상관 정재 비견',
    '겁재/식신/편인 상관/정재/겁재 정재/정관 비견/편인/편관',
  ],
  [
    '신미 경자 정유 신축',
    '편재 정재 - 편재',
    '식신 편관 편재 식신',
    '식신/비견/편인 편관 편재 식신/편관/편재',
  ],
  [
    '정축 을사 임자 무신',
    '정재 상관 - 편관',
    '정관 편재 겁재 편인',
    '정관/겁재/정인 편재/편인/편관 겁재 편인/비견/편관',
  ],
  [
    '병신 무술 병인 기축',
    '비견 식신 - 상관',
    '편재 식신 편인 상관',
    '편재/편관/식신 식신/정재/겁재 편인/비견/식신 상관/정관/정재',
  ],
  [
    '기축 임신 갑술 경오',
    '정재 편인 - 편관',
    '정재 편관 편재 상관',
    '정재/정인/정관 편관/편인/편재 편재/정관/상관 상관/정재',
  ],
  [
    '갑진 경오 기미 갑술',
    '정관 상관 - 정관',
    '겁재 편인 비견 겁재',
    '겁재/편관/편재 편인/비견 비견/편인/편관 겁재/식신/편인',
  ],
  [
    '갑자 병인 을해 정해',
    '겁재 상관 - 식신',
    '편인 겁재 정인 정인',
    '편인 겁재/상관/정재 정인/겁재 정인/겁재',
  ],
  [
    '기해 신미 병오 경인',
    '상관 정재 - 편재',
    '편관 상관 겁재 편인',
    '편관/편인 상관/겁재/정인 겁재/상관 편인/비견/식신',
  ],
  [
    '정묘 계축 기축 갑술',
    '편인 편재 - 정관',
    '편관 비견 비견 겁재',
    '편관 비견/편재/식신 비견/편재/식신 겁재/식신/편인',
  ],
  [
    '기묘 병인 기사 을해',
    '비견 정인 - 편관',
    '편관 정관 정인 정재',
    '편관 정관/정인/겁재 정인/상관/겁재 정재/정관',
  ],
  [
    '임술 경술 무오 정사',
    '편재 식신 - 정인',
    '비견 비견 정인 편인',
    '비견/상관/정인 비견/상관/정인 정인/겁재 편인/식신/비견',
  ],
  [
    '계사 신유 임진 계묘',
    '겁재 정인 - 겁재',
    '편재 정인 편관 상관',
    '편재/편인/편관 정인 편관/상관/겁재 상관',
  ],
  [
    '임술 경술 무진 신유',
    '편재 식신 - 상관',
    '비견 비견 비견 상관',
    '비견/상관/정인 비견/상관/정인 비견/정관/정재 상관',
  ],
  [
    '임오 정미 무술 경신',
    '편재 정인 - 식신',
    '정인 겁재 비견 식신',
    '정인/겁재 겁재/정인/정관 비견/상관/정인 식신/편재/비견',
  ],
]

describe('오행과 음양', () => {
  it('천간 10개의 오행이 독립 표와 같다', () => {
    for (const entry of STEM_ELEMENTS.split(' ')) {
      const [stem, element] = entry.split(':') as [HeavenlyStem, FiveElement]
      expect(getStemElement(stem)).toBe(element)
    }
  })

  it('지지 12개의 오행이 독립 표와 같다', () => {
    for (const entry of BRANCH_ELEMENTS.split(' ')) {
      const [branch, element] = entry.split(':') as [EarthlyBranch, FiveElement]
      expect(getBranchElement(branch)).toBe(element)
    }
  })

  it('천간의 음양: 갑 병 무 경 임은 양, 을 정 기 신 계는 음이다', () => {
    expect(HEAVENLY_STEMS.map((stem) => getStemPolarity(stem)).join('')).toBe(
      '양음양음양음양음양음',
    )
  })

  it('오행은 목 화 토 금 수 순서로 상생한다', () => {
    expect([...ELEMENTS]).toEqual(['목', '화', '토', '금', '수'])
  })
})

describe('십성', () => {
  it('십성 10가지가 모두 정의되어 있다', () => {
    expect(TEN_GODS).toHaveLength(10)
    expect(new Set(TEN_GODS).size).toBe(10)
  })

  it.each(Object.entries(TEN_GOD_TABLE))(
    '일간 %s 기준 천간 열 개의 십성이 독립 표와 같다',
    (day, row) => {
      const expected = row.split(' ')
      for (const [index, stem] of [...STEM_ORDER].entries()) {
        expect(getTenGod(day as HeavenlyStem, stem as HeavenlyStem), `${day} -> ${stem}`).toBe(
          expected[index],
        )
      }
    },
  )

  it('규칙: 같은 오행은 비견/겁재, 생하면 식신/상관, 극하면 편재/정재', () => {
    expect(getTenGod('갑', '갑')).toBe('비견')
    expect(getTenGod('갑', '을')).toBe('겁재')
    expect(getTenGod('갑', '병')).toBe('식신')
    expect(getTenGod('갑', '정')).toBe('상관')
    expect(getTenGod('갑', '무')).toBe('편재')
    expect(getTenGod('갑', '기')).toBe('정재')
    expect(getTenGod('갑', '경')).toBe('편관')
    expect(getTenGod('갑', '신')).toBe('정관')
    expect(getTenGod('갑', '임')).toBe('편인')
    expect(getTenGod('갑', '계')).toBe('정인')
  })

  it('각 일간마다 십성이 열 가지 모두 한 번씩 나온다', () => {
    for (const day of HEAVENLY_STEMS) {
      const gods = HEAVENLY_STEMS.map((stem) => getTenGod(day, stem))
      expect(new Set(gods).size).toBe(10)
    }
  })
})

describe('지장간', () => {
  it('지지 12개 모두 정기가 마지막이고 독립 표의 정기와 같다', () => {
    for (const entry of LIBRARY_HIDDEN.split(' ')) {
      const [branch, stems] = entry.split(':') as [EarthlyBranch, string]
      const hidden = getHiddenStems(branch)
      expect(hidden[hidden.length - 1]?.role, branch).toBe('정기')
      expect(getMainStem(branch), branch).toBe(stems[0])
    }
  })

  it('독립 표의 지장간이 모두 우리 값에 포함된다 (우리는 자 묘 유의 여기도 둔다)', () => {
    for (const entry of LIBRARY_HIDDEN.split(' ')) {
      const [branch, stems] = entry.split(':') as [EarthlyBranch, string]
      const ours = getHiddenStems(branch).map((hidden) => hidden.stem)
      for (const stem of stems) expect(ours, `${branch} ${stem}`).toContain(stem)
    }
  })

  it('지장간 전체 표 (여기, 중기, 정기 순서). 한국 만세력에서 흔히 쓰는 표이고 일수는 다루지 않는다', () => {
    const table = EARTHLY_BRANCHES.map(
      (branch) =>
        `${branch}:${getHiddenStems(branch)
          .map((hidden) => hidden.stem)
          .join('')}`,
    ).join(' ')
    expect(table).toBe(
      '자:임계 축:계신기 인:무병갑 묘:갑을 진:을계무 사:무경병 오:병기정 미:정을기 신:무임경 유:경신 술:신정무 해:무갑임',
    )
  })

  it('여기, 중기, 정기 순서이고 자 묘 유는 중기가 없다', () => {
    expect(getHiddenStems('인').map((hidden) => `${hidden.stem}${hidden.role}`)).toEqual([
      '무여기',
      '병중기',
      '갑정기',
    ])
    for (const branch of ['자', '묘', '유'] as const) {
      expect(getHiddenStems(branch).map((hidden) => hidden.role)).toEqual(['여기', '정기'])
    }
    for (const branch of EARTHLY_BRANCHES.filter((candidate) => !'자묘유'.includes(candidate))) {
      expect(getHiddenStems(branch).map((hidden) => hidden.role)).toEqual(['여기', '중기', '정기'])
    }
  })

  it('정기는 지지와 같은 오행이다 (자 계수, 묘 을목, 오 정화, 유 신금 ...)', () => {
    for (const branch of EARTHLY_BRANCHES) {
      if (branch === '자' || branch === '오' || branch === '사' || branch === '해') continue
      expect(getStemElement(getMainStem(branch)), branch).toBe(getBranchElement(branch))
    }
  })

  it('호출마다 새 배열이다 (바꿔도 다음 조회가 달라지지 않는다)', () => {
    const first = getHiddenStems('인')
    first.pop()
    expect(getHiddenStems('인')).toHaveLength(3)
  })
})

describe('analyzePillars', () => {
  const four = (year: string, month: string, day: string, hour: string | null): FourPillars => ({
    year: pillar(year),
    month: pillar(month),
    day: pillar(day),
    hour: hour === null ? null : pillar(hour),
  })

  it.each(SAMPLES)(
    '%s 8자의 십성이 독립 계산과 같다',
    (pillars, stemGods, branchGods, allBranchGods) => {
      const [year, month, day, hour] = pillars.split(' ') as [string, string, string, string]
      const analysis = analyzePillars(four(year, month, day, hour))
      const stems = [
        analysis.pillars.year,
        analysis.pillars.month,
        analysis.pillars.day,
        analysis.pillars.hour,
      ]
      expect(stems.map((item) => item?.stem.tenGod ?? '-').join(' ')).toBe(stemGods)
      expect(stems.map((item) => item?.branch.tenGod).join(' ')).toBe(branchGods)
      // 지지 안의 모든 십성은 독립 표가 정기부터 늘어놓은 것이라 같은 것들을 가진다
      const ours = stems.map((item) =>
        [...(item?.branch.hiddenStems ?? [])]
          .reverse()
          .map((hidden) => hidden.tenGod)
          .join('/'),
      )
      const theirs = allBranchGods.split(' ').map((group) => group.split('/'))
      ours.forEach((group, index) => {
        const own = group.split('/')
        for (const god of theirs[index] ?? []) expect(own).toContain(god)
      })
      expect(analysis.dayMaster).toBe(day[0])
    },
  )

  it('알려진 8자: 갑진 병인 무술 신유 (2024-02-04 17:27, 무토 일간)', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', '기유'))
    expect(analysis.dayMaster).toBe('무')
    expect(analysis.pillars.year.stem).toEqual({
      stem: '갑',
      element: '목',
      polarity: '양',
      tenGod: '편관',
    })
    expect(analysis.pillars.month.stem.tenGod).toBe('편인')
    expect(analysis.pillars.day.stem.tenGod).toBeNull()
    expect(analysis.pillars.hour?.stem.tenGod).toBe('겁재')
    expect(analysis.pillars.month.branch).toMatchObject({
      branch: '인',
      element: '목',
      tenGod: '편관',
    })
    expect(analysis.pillars.month.branch.hiddenStems.map((hidden) => hidden.stem)).toEqual([
      '무',
      '병',
      '갑',
    ])
  })

  it('오행 개수: 8글자는 모두 합쳐 8이다 (지장간은 세지 않는다)', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', '기유'))
    expect(Object.values(analysis.elementCounts).reduce((sum, count) => sum + count, 0)).toBe(8)
    expect(analysis.elementCounts).toEqual({ 목: 2, 화: 1, 토: 4, 금: 1, 수: 0 })
  })

  it('지장간 포함 개수는 오행과 십성이 같은 규칙이다: 천간 + 지지 속 지장간 (지지 글자는 세지 않는다)', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', '기유'))
    // 천간 4개(갑 병 무 기), 지장간 11개(진 을계무, 인 무병갑, 술 신정무, 유 경신)
    expect(analysis.elementCountsWithHidden).toEqual({ 목: 3, 화: 3, 토: 5, 금: 3, 수: 1 })
    expect(
      Object.values(analysis.elementCountsWithHidden).reduce((sum, count) => sum + count, 0),
    ).toBe(4 + 11)
    // 십성은 일간(무)을 뺀 천간 3개와 같은 지장간 11개다
    expect(
      Object.values(analysis.tenGodCountsWithHidden).reduce((sum, count) => sum + count, 0),
    ).toBe(3 + 11)
  })

  it('지장간 포함 십성 분포: 천간은 자기 십성, 지장간은 각자의 십성으로 센다 (일간 무)', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', '기유'))
    // 천간: 갑 편관, 병 편인, 기 겁재
    // 지장간: 진(을 정관, 계 정재, 무 비견), 인(무 비견, 병 편인, 갑 편관), 술(신 상관, 정 정인, 무 비견), 유(경 식신, 신 상관)
    expect(analysis.tenGodCountsWithHidden).toEqual({
      비견: 3,
      겁재: 1,
      식신: 1,
      상관: 2,
      편재: 0,
      정재: 1,
      편관: 2,
      정관: 1,
      편인: 2,
      정인: 1,
    })
  })

  it('지장간 포함 개수의 합이 60갑자 어디서나 천간 수 + 지장간 수와 같다', () => {
    for (let index = 0; index < 60; index++) {
      const analysis = analyzePillars({
        year: pillar(`${HEAVENLY_STEMS[index % 10]}${EARTHLY_BRANCHES[index % 12]}`),
        month: pillar(`${HEAVENLY_STEMS[(index + 2) % 10]}${EARTHLY_BRANCHES[(index + 2) % 12]}`),
        day: pillar(`${HEAVENLY_STEMS[(index + 4) % 10]}${EARTHLY_BRANCHES[(index + 4) % 12]}`),
        hour: pillar(`${HEAVENLY_STEMS[(index + 6) % 10]}${EARTHLY_BRANCHES[(index + 6) % 12]}`),
      })
      const hidden = [
        analysis.pillars.year,
        analysis.pillars.month,
        analysis.pillars.day,
        analysis.pillars.hour,
      ].reduce((sum, item) => sum + (item?.branch.hiddenStems.length ?? 0), 0)
      const sum = (counts: Record<string, number>): number =>
        Object.values(counts).reduce((total, count) => total + count, 0)
      expect(sum(analysis.elementCountsWithHidden), `${index}`).toBe(4 + hidden)
      expect(sum(analysis.tenGodCountsWithHidden), `${index}`).toBe(3 + hidden)
    }
  })

  it('십성 개수: 일간을 뺀 7글자(천간 3 + 지지 정기 4)다', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', '기유'))
    expect(Object.values(analysis.tenGodCounts).reduce((sum, count) => sum + count, 0)).toBe(7)
  })

  it('시각을 모르면 시주를 건너뛰고 6글자로 센다', () => {
    const analysis = analyzePillars(four('갑진', '병인', '무술', null))
    expect(analysis.pillars.hour).toBeNull()
    expect(Object.values(analysis.elementCounts).reduce((sum, count) => sum + count, 0)).toBe(6)
    expect(Object.values(analysis.tenGodCounts).reduce((sum, count) => sum + count, 0)).toBe(5)
  })

  it('일간 자신은 십성에서 빠지고 일주의 지지만 센다', () => {
    const analysis = analyzePillars(four('갑자', '갑자', '갑자', '갑자'))
    // 일간 갑목: 천간 3개는 비견, 지지는 모두 정기 계수(정인) 4개
    expect(analysis.tenGodCounts.비견).toBe(3)
    expect(analysis.tenGodCounts.정인).toBe(4)
  })

  it('모든 60갑자에서 동작하고 개수가 항상 맞는다', () => {
    for (let index = 0; index < 60; index++) {
      for (const day of [0, 17, 41]) {
        const analysis = analyzePillars({
          year: pillar(`${HEAVENLY_STEMS[index % 10]}${EARTHLY_BRANCHES[index % 12]}`),
          month: pillar(`${HEAVENLY_STEMS[(index + 2) % 10]}${EARTHLY_BRANCHES[(index + 2) % 12]}`),
          day: pillar(`${HEAVENLY_STEMS[day % 10]}${EARTHLY_BRANCHES[day % 12]}`),
          hour: pillar(`${HEAVENLY_STEMS[(index + 4) % 10]}${EARTHLY_BRANCHES[(index + 4) % 12]}`),
        })
        expect(Object.values(analysis.elementCounts).reduce((sum, count) => sum + count, 0)).toBe(8)
        expect(Object.values(analysis.tenGodCounts).reduce((sum, count) => sum + count, 0)).toBe(7)
      }
    }
  })

  it('결과는 호출마다 새 객체다', () => {
    const first = analyzePillars(four('갑진', '병인', '무술', '기유'))
    first.pillars.year.branch.hiddenStems.pop()
    first.elementCounts.목 = 99
    const second = analyzePillars(four('갑진', '병인', '무술', '기유'))
    expect(second.pillars.year.branch.hiddenStems).toHaveLength(3)
    expect(second.elementCounts.목).toBe(2)
  })
})

describe('TenGod 타입 확인', () => {
  it('십성 목록이 일관된 순서다', () => {
    const order: TenGod[] = [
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
    ]
    expect([...TEN_GODS]).toEqual(order)
  })
})
