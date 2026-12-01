import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as api from '../src/index'
import {
  analyzePillars,
  getAnnualLuck,
  getHiddenStems,
  getMajorLuck,
  getMonthlyLuck,
  getSaju,
  getSolarTerms,
  getTenGod,
  LUNAR_YEARS,
  lunarToSolar,
  type Pillar,
  SOLAR_TERM_SUPPORTED_YEARS,
  solarToLunar,
  toKoreaStandardTime,
} from '../src/index'

// README에 적은 예제의 결과가 실제 계산과 같은지 확인한다. 문서가 코드와 어긋나면 실패한다.
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')

const name = (pillar: Pillar | null): string =>
  pillar === null ? 'null' : `${pillar.stem}${pillar.branch}`

const dateText = (time: { year: number; month: number; day: number }): string =>
  `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`

describe('README 예제', () => {
  it('2024-02-04 17:27의 8자', () => {
    const { pillars } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    const text = [pillars.year, pillars.month, pillars.day, pillars.hour].map(name).join(' ')
    expect(text).toBe('갑진 병인 무술 신유')
    expect(readme).toContain('연주 갑진, 월주 병인, 일주 무술, 시주 신유')
  })

  it('출생 시각을 모르면 시주는 null', () => {
    expect(getSaju({ year: 1990, month: 6, day: 15 }).pillars.hour).toBeNull()
    expect(readme).toContain('unknownTime.pillars.hour // null')
  })

  it('음력 입력', () => {
    const lunar = getSaju({ calendar: 'lunar', year: 2024, month: 1, day: 1 })
    expect(lunar.solarDate).toEqual({ year: 2024, month: 2, day: 10 })
    expect(readme).toContain('lunar.solarDate // { year: 2024, month: 2, day: 10 }')
  })

  it('대운', () => {
    const luck = getMajorLuck({ year: 1990, month: 6, day: 15, hour: 10, minute: 30 }, 'male')
    expect(luck.direction).toBe('forward')
    expect(luck.startAge).toEqual({ years: 7, months: 5, days: 7, hours: 12 })
    const first = luck.periods[0]
    expect(first && name(first.pillar)).toBe('계미')
    expect(first && dateText(first.startDate)).toBe('1997-11-22')
    expect(first?.koreanAge).toBe(8)
    expect(readme).toContain('luck.startAge // { years: 7, months: 5, days: 7, hours: 12 }')
    expect(readme).toContain('첫 대운 계미, 시작 1997-11-22, 한국식 세는 나이 8세')
  })

  it('세운과 월운', () => {
    expect(name(getAnnualLuck(2026).pillar)).toBe('병오')
    expect(
      getMonthlyLuck(2026)
        .slice(0, 3)
        .map((month) => name(month.pillar)),
    ).toEqual(['경인', '신묘', '임진'])
    expect(readme).toContain('getAnnualLuck(2026).pillar // 병오')
    expect(readme).toContain('경인 신묘 임진')
  })

  it('오행', () => {
    const { pillars } = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    const analysis = analyzePillars(pillars)
    expect(analysis.dayMaster).toBe('무')
    expect(analysis.elementCounts).toEqual({ 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 })
    expect(readme).toContain("analysis.dayMaster // '무'")
    expect(readme).toContain('{ 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 }')
  })

  it('음양력 변환', () => {
    expect(lunarToSolar({ year: 2023, month: 2, day: 1, leap: true })).toEqual({
      date: { year: 2023, month: 3, day: 22 },
      uncertain: false,
    })
    expect(solarToLunar({ year: 2024, month: 2, day: 10 })).toEqual({
      date: { year: 2024, month: 1, day: 1, leap: false },
      uncertain: false,
    })
    expect(readme).toContain('{ date: { year: 2023, month: 3, day: 22 }, uncertain: false }')
    expect(readme).toContain(
      '{ date: { year: 2024, month: 1, day: 1, leap: false }, uncertain: false }',
    )
  })
})

describe('README의 패키지 정보', () => {
  it('이름, 설치 명령, 라이선스, 사용하는 함수가 맞다', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      name: string
      license: string
      engines: { node: string }
    }
    expect(readme).toContain(`npm install ${pkg.name}`)
    expect(readme).toContain(`from '${pkg.name}'`)
    expect(readme).not.toContain("from 'manseryeok'")
    expect(readme).toContain(pkg.license)
    expect(readme).toContain(`Node ${pkg.engines.node.replace('>=', '')} 이상`)
  })
})

describe('README의 나머지 예제', () => {
  it('서머타임 시각의 표준시 변환', () => {
    const { standardTime } = getSaju({ year: 1988, month: 7, day: 7, hour: 6, minute: 40 })
    expect(standardTime).toEqual({ year: 1988, month: 7, day: 7, hour: 5, minute: 40 })
    expect(readme).toContain('{ year: 1988, month: 7, day: 7, hour: 5, minute: 40 }')
  })

  it('옵션: 자시 처리', () => {
    const birth = { year: 2000, month: 1, day: 1, hour: 23, minute: 30 }
    expect(name(getSaju(birth).pillars.day)).toBe('무오')
    expect(name(getSaju(birth, { dayChangeAt: '23:00' }).pillars.day)).toBe('기미')
    expect(name(getSaju(birth).pillars.hour)).toBe('갑자')
    expect(readme).toContain('일주가 무오이고')
    expect(readme).toContain('기미입니다')
  })

  it('출생 시각을 모를 때의 8자', () => {
    const { pillars } = getSaju({ year: 1990, month: 6, day: 15 })
    expect([pillars.year, pillars.month, pillars.day].map(name).join(' ')).toBe('경오 임오 신해')
    expect(readme).toContain('연주 경오, 월주 임오, 일주 신해, 시주 null')
  })

  it('세운의 기간', () => {
    const luck = getAnnualLuck(2026)
    expect(`${dateText(luck.start)} ${luck.start.hour}:${luck.start.minute}`).toBe('2026-02-04 5:2')
    expect(readme).toContain('병오 (2026-02-04 05:02 ~ 2027-02-04 10:46)')
  })

  it('십성과 지장간', () => {
    expect(getTenGod('무', '갑')).toBe('편관')
    expect(getHiddenStems('인')).toEqual([
      { stem: '무', role: '여기' },
      { stem: '병', role: '중기' },
      { stem: '갑', role: '정기' },
    ])
    expect(readme).toContain("getTenGod('무', '갑') // '편관'")
    expect(readme).toContain("{ stem: '병', role: '중기' }")
  })

  it('절기와 한국 시간대 변환', () => {
    const term = getSolarTerms(2024)[2]
    expect(term && [term.name, dateText(term), term.hour, term.minute]).toEqual([
      '입춘',
      '2024-02-04',
      17,
      27,
    ])
    expect(readme).toContain('입춘 2024-02-04 17:27')
    const result = toKoreaStandardTime({ year: 1948, month: 9, day: 12, hour: 23, minute: 30 })
    expect(result).toEqual({
      time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 },
      ambiguous: true,
    })
    expect(readme).toContain(
      '{ time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 }, ambiguous: true }',
    )
  })

  it('README가 소개한 함수가 모두 내보내진다', () => {
    const exported = new Set(Object.keys(api))
    for (const match of readme.matchAll(
      /`(get[A-Za-z]+|analyzePillars|lunarToSolar|solarToLunar|toKoreaStandardTime)\(/g,
    )) {
      expect(exported.has(match[1] ?? ''), match[1]).toBe(true)
    }
  })

  it('입력 파라미터 표의 연도 범위가 코드와 같다', () => {
    const { first, last } = SOLAR_TERM_SUPPORTED_YEARS
    expect(readme).toContain(`양력 ${first}–${last}, 음력 ${LUNAR_YEARS.first}–${LUNAR_YEARS.last}`)
  })
})
