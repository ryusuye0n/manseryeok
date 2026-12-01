// 월운(달마다 들어오는 간지)을 구한다.
//
// 월운의 한 달은 음력 달이 아니라 12절에서 다음 12절 직전까지다. 인월(입춘)에서 시작해
// 다음 해 축월(소한)까지 12개이고, 월주와 같은 기준이다. 월간은 그해의 연간에서 정해진다(오호둔).

import { assertLuckYear, lichunOf, toCivilDateTime } from './annual-luck'
import type { CivilDateTime } from './civil-date-time'
import type { Pillar } from './ganzhi'
import { getMonthPillar } from './month-pillar'
import { SOLAR_TERM_NAMES, type SolarTermName } from './solar-term-names'
import { getSolarTerms, type SolarTerm } from './solar-terms'

export interface MonthlyLuck {
  // 인월을 1로 센 순서 (1~12). 달력의 달이 아니다. 1은 2월 입춘에 시작하는 인월이고, 12는 다음 해 1~2월에 걸친 축월이다.
  order: number
  pillar: Pillar
  // 이 달을 시작하는 절기(입춘, 경칩 ...)
  term: SolarTermName
  // 이 월운이 시작되는 절기 시각 (UTC+9 표준시)
  start: CivilDateTime
  // 이 월운이 끝나는 다음 절기 시각 (UTC+9 표준시). 이 시각부터는 다음 달이다.
  end: CivilDateTime
  // 절기 시각의 출처. 시작과 끝 중 하나라도 계산값이면 'calculated'다.
  source: SolarTerm['source']
}

// 한 해의 12절(소한, 입춘, 경칩 ...)을 시각 순서로 돌려준다.
const jieTermsOf = (year: number): SolarTerm[] =>
  getSolarTerms(year).filter((term) => SOLAR_TERM_NAMES.indexOf(term.name) % 2 === 0)

// 입춘으로 시작하는 해의 12개 월운을 인월부터 축월까지 돌려준다. 1900~2149년을 지원한다.
export function getMonthlyLuck(year: number): MonthlyLuck[] {
  assertLuckYear(year)
  // 입춘, 경칩, ... 대설(그해 11개)과 다음 해 소한(축월의 시작)
  const starts = [...jieTermsOf(year).slice(1), ...jieTermsOf(year + 1).slice(0, 1)]
  const ends = [...starts.slice(1), lichunOf(year + 1)]
  return starts.map((term, index) => {
    const next = ends[index]
    if (next === undefined) throw new Error('다음 절기를 찾을 수 없다')
    return {
      order: index + 1,
      pillar: getMonthPillar(toCivilDateTime(term)),
      term: term.name,
      start: toCivilDateTime(term),
      end: toCivilDateTime(next),
      source: term.source === 'calculated' || next.source === 'calculated' ? 'calculated' : 'table',
    }
  })
}
