import { describe, expect, it } from 'vitest'
import * as manseryeok from '../src/index'

describe('진입점', () => {
  it('공개 API를 내보낸다', () => {
    expect(Object.keys(manseryeok).sort()).toEqual([
      'DAY_PILLAR_YEARS',
      'EARTHLY_BRANCHES',
      'HEAVENLY_STEMS',
      'KOREA_TIME_YEARS',
      'LUNAR_YEARS',
      'SOLAR_TERM_NAMES',
      'SOLAR_TERM_SUPPORTED_YEARS',
      'SOLAR_TERM_YEARS',
      'getDayPillar',
      'getHourPillar',
      'getMajorLuck',
      'getMonthPillar',
      'getSaju',
      'getSolarTermPeriod',
      'getSolarTerms',
      'getYearPillar',
      'lunarToSolar',
      'solarToLunar',
      'toKoreaStandardTime',
    ])
  })
})
