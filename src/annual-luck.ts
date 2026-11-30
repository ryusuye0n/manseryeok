// 세운(해마다 들어오는 간지)을 구한다.
//
// 세운의 한 해는 설날이 아니라 입춘에서 다음 입춘 직전까지다. 연주와 같은 기준이다.
// 간지는 기원후 4년이 갑자년이라는 계산으로 정한다.

import type { CivilDateTime } from './civil-date-time'
import { type Pillar, pillarFromIndex } from './ganzhi'
import { getSolarTerms, SOLAR_TERM_SUPPORTED_YEARS, type SolarTerm } from './solar-terms'

// 기원후 4년이 갑자년이다.
const FIRST_GAPJA_YEAR = 4

// 세운과 월운을 구할 수 있는 연도. 한 해의 끝(다음 해 입춘, 다음 해 소한)이 필요해서 절기 지원 범위의 마지막 해는 뺀다.
export const LUCK_YEARS: { readonly first: number; readonly last: number } = Object.freeze({
  first: SOLAR_TERM_SUPPORTED_YEARS.first,
  last: SOLAR_TERM_SUPPORTED_YEARS.last - 1,
})

export interface AnnualLuck {
  // 입춘으로 시작하는 해
  year: number
  pillar: Pillar
  // 이 세운이 시작되는 입춘 시각 (UTC+9 표준시)
  start: CivilDateTime
  // 이 세운이 끝나는 다음 입춘 시각 (UTC+9 표준시). 이 시각부터는 다음 해다.
  end: CivilDateTime
  // 입춘 시각의 출처. 둘 중 하나라도 계산값이면 'calculated'다 (계산값은 분 단위로 어긋날 수 있다).
  source: SolarTerm['source']
}

export function assertLuckYear(year: number): void {
  if (!Number.isInteger(year) || year < LUCK_YEARS.first || year > LUCK_YEARS.last) {
    throw new RangeError(`지원하는 연도는 ${LUCK_YEARS.first}~${LUCK_YEARS.last}년이다: ${year}`)
  }
}

export function toCivilDateTime(term: SolarTerm): CivilDateTime {
  return {
    year: term.year,
    month: term.month,
    day: term.day,
    hour: term.hour,
    minute: term.minute,
  }
}

export function lichunOf(year: number): SolarTerm {
  const lichun = getSolarTerms(year).find((term) => term.name === '입춘')
  if (lichun === undefined) throw new Error(`${year}년 입춘을 찾을 수 없다`)
  return lichun
}

// 입춘으로 시작하는 해의 세운을 돌려준다. 1900~2149년을 지원한다.
export function getAnnualLuck(year: number): AnnualLuck {
  assertLuckYear(year)
  const start = lichunOf(year)
  const end = lichunOf(year + 1)
  return {
    year,
    pillar: pillarFromIndex(year - FIRST_GAPJA_YEAR),
    start: toCivilDateTime(start),
    end: toCivilDateTime(end),
    source: start.source === 'calculated' || end.source === 'calculated' ? 'calculated' : 'table',
  }
}
