import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  analyzePillars,
  getAnnualLuck,
  getMajorLuck,
  getMonthlyLuck,
  getSaju,
  LUCK_YEARS,
  lunarToSolar,
  type Pillar,
  SOLAR_TERM_SUPPORTED_YEARS,
  SOLAR_TERM_YEARS,
  solarToLunar,
  toKoreaStandardTime,
} from '../src/index'

// README에 적은 예제의 결과와 숫자가 실제 계산과 같은지 확인한다. 문서가 코드와 어긋나면 실패한다.
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')

const name = (pillar: Pillar | null): string =>
  pillar === null ? 'null' : `${pillar.stem}${pillar.branch}`

const dateText = (time: { year: number; month: number; day: number }): string =>
  `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`

describe('README 예제', () => {
  it('빠른 시작: 2024-02-04 17:27의 8자', () => {
    const { pillars } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    const text = [pillars.year, pillars.month, pillars.day, pillars.hour].map(name).join(' ')
    expect(text).toBe('갑진 병인 무술 신유')
    expect(readme).toContain(text)
    expect(readme).toContain('연주 갑진, 월주 병인, 일주 무술, 시주 신유')
  })

  it('서머타임 시각의 표준시 변환', () => {
    const { standardTime } = getSaju({ year: 1988, month: 7, day: 7, hour: 6, minute: 40 })
    expect(standardTime).toEqual({ year: 1988, month: 7, day: 7, hour: 5, minute: 40 })
    expect(readme).toContain('{ year: 1988, month: 7, day: 7, hour: 5, minute: 40 }')
  })

  it('출생 시각을 모를 때', () => {
    const { pillars } = getSaju({ year: 1990, month: 6, day: 15 })
    expect([pillars.year, pillars.month, pillars.day].map(name).join(' ')).toBe('경오 임오 신해')
    expect(pillars.hour).toBeNull()
    expect(readme).toContain('연주 경오, 월주 임오, 일주 신해, 시주 null')
  })

  it('입춘 직전은 전해 (연주 계묘, 월주 을축)', () => {
    const { pillars } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 26 })
    expect(name(pillars.year)).toBe('계묘')
    expect(name(pillars.month)).toBe('을축')
    expect(readme).toContain('연주가 계묘, 월주가 을축')
  })

  it('자시 처리: 2000-01-01 23:30', () => {
    const birth = { year: 2000, month: 1, day: 1, hour: 23, minute: 30 }
    const midnight = getSaju(birth)
    const eleven = getSaju(birth, { dayChangeAt: '23:00' })
    expect(name(midnight.pillars.day)).toBe('무오')
    expect(name(eleven.pillars.day)).toBe('기미')
    expect(name(midnight.pillars.hour)).toBe('갑자')
    expect(name(eleven.pillars.hour)).toBe('갑자')
    expect(readme).toContain('일주가 무오이고')
    expect(readme).toContain('기미입니다')
    expect(readme).toContain('갑자')
  })

  it('대운', () => {
    const luck = getMajorLuck({ year: 1990, month: 6, day: 15, hour: 10, minute: 30 }, 'male')
    expect(luck.direction).toBe('forward')
    expect(luck.startAge).toEqual({ years: 7, months: 5, days: 7, hours: 12 })
    expect(readme).toContain('{ years: 7, months: 5, days: 7, hours: 12 }')
    const first = luck.periods[0]
    expect(name(first?.pillar ?? null)).toBe('계미')
    expect(dateText(first?.startDate ?? { year: 0, month: 0, day: 0 })).toBe('1997-11-22')
    expect(first?.koreanAge).toBe(8)
    expect(readme).toContain('첫 대운 계미, 시작 1997-11-22, 한국식 세는 나이 8세')
    expect(
      luck.periods
        .slice(0, 3)
        .map((period) => name(period.pillar))
        .join(' '),
    ).toBe('계미 갑신 을유')
    expect(readme).toContain('대운 간지: 계미 갑신 을유')
  })

  it('세운과 월운', () => {
    const annual = getAnnualLuck(2026)
    expect(name(annual.pillar)).toBe('병오')
    expect(annual.start).toEqual({ year: 2026, month: 2, day: 4, hour: 5, minute: 2 })
    expect(annual.end).toEqual({ year: 2027, month: 2, day: 4, hour: 10, minute: 46 })
    expect(readme).toContain('병오 (2026-02-04 05:02 ~ 2027-02-04 10:46)')
    const monthly = getMonthlyLuck(2026)
      .slice(0, 3)
      .map((luck) => name(luck.pillar))
      .join(' ')
    expect(monthly).toBe('경인 신묘 임진')
    expect(readme).toContain('경인 신묘 임진')
  })

  it('오행과 십성', () => {
    const { pillars } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    const analysis = analyzePillars(pillars)
    expect(analysis.dayMaster).toBe('무')
    expect(analysis.elementCounts).toEqual({ 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 })
    expect(analysis.pillars.year.stem).toEqual({
      stem: '갑',
      element: '목',
      polarity: '양',
      tenGod: '편관',
    })
    expect(readme).toContain('{ 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 }')
    expect(readme).toContain("{ stem: '갑', element: '목', polarity: '양', tenGod: '편관' }")
    expect(readme).toContain("analysis.dayMaster // '무'")
  })

  it('시계가 되감긴 시각의 변환', () => {
    const result = toKoreaStandardTime({ year: 1948, month: 9, day: 12, hour: 23, minute: 30 })
    expect(result).toEqual({
      time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 },
      ambiguous: true,
    })
    expect(readme).toContain(
      '{ time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 }, ambiguous: true }',
    )
  })
})

describe('README의 지원 범위와 설명', () => {
  it('절기 표, 계산, 세운과 월운의 연도 범위가 코드와 같다', () => {
    expect(readme).toContain(`${SOLAR_TERM_YEARS.first}–${SOLAR_TERM_YEARS.last}년`)
    expect(readme).toContain(
      `${SOLAR_TERM_SUPPORTED_YEARS.first}–${SOLAR_TERM_SUPPORTED_YEARS.last}년`,
    )
    expect(readme).toContain(`${LUCK_YEARS.first}–${LUCK_YEARS.last}년`)
  })

  it('주요 함수가 모두 소개되어 있다', () => {
    for (const functionName of [
      'getSaju',
      'getMajorLuck',
      'getAnnualLuck',
      'getMonthlyLuck',
      'analyzePillars',
      'getTenGod',
      'getHiddenStems',
      'getSolarTerms',
      'getSolarTermPeriod',
      'toKoreaStandardTime',
      'getYearPillar',
      'getMonthPillar',
      'getDayPillar',
      'getHourPillar',
    ]) {
      expect(readme, functionName).toContain(functionName)
    }
  })

  it('경고 종류가 모두 설명되어 있다', () => {
    for (const warning of [
      'solar-term-near',
      'solar-term-on-day',
      'ambiguous-clock-time',
      'night-zi',
      'lunar-conversion-uncertain',
      'major-luck-depends-on-time',
    ]) {
      expect(readme, warning).toContain(warning)
    }
  })

  it('입춘 시각과 같은 분에 태어나면 경고가 붙는다고 한 설명이 맞다', () => {
    const { warnings } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    expect(warnings.map((warning) => warning.type)).toEqual(['solar-term-near'])
    expect(readme).toContain('2024-02-04 17:27은 입춘 시각과 같은 분이라')
  })

  it('음력 입력과 변환 예제', () => {
    const lunar = getSaju({ calendar: 'lunar', year: 2024, month: 1, day: 1, hour: 9, minute: 30 })
    expect(lunar.solarDate).toEqual({ year: 2024, month: 2, day: 10 })
    expect(lunar.pillars).toEqual(
      getSaju({ year: 2024, month: 2, day: 10, hour: 9, minute: 30 }).pillars,
    )
    expect(lunarToSolar({ year: 2023, month: 2, day: 1, leap: true })).toEqual({
      date: { year: 2023, month: 3, day: 22 },
      uncertain: false,
    })
    expect(solarToLunar({ year: 2024, month: 2, day: 10 })).toEqual({
      date: { year: 2024, month: 1, day: 1, leap: false },
      uncertain: false,
    })
    expect(readme).toContain('{ year: 2023, month: 3, day: 22 }')
  })

  it('패키지 이름과 설치 명령, 개발 명령이 package.json과 맞다', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      name: string
      license: string
      scripts: Record<string, string>
    }
    expect(readme).toContain(`npm install ${pkg.name}`)
    expect(readme).toContain(`from '${pkg.name}'`)
    expect(readme).not.toContain("from 'manseryeok'")
    expect(readme).toContain(pkg.license)
    for (const script of ['check:lunar', 'check:package', 'check:solar-term-range']) {
      expect(pkg.scripts[script], script).toBeDefined()
      expect(readme, script).toContain(`npm run ${script}`)
    }
  })
})
