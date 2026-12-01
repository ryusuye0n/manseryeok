import { describe, expect, it } from 'vitest'
import * as manseryeok from '../src/index'

describe('진입점', () => {
  it('공개 API를 내보낸다', () => {
    expect(Object.keys(manseryeok).sort()).toEqual([
      'DAY_PILLAR_YEARS',
      'EARTHLY_BRANCHES',
      'ELEMENTS',
      'HEAVENLY_STEMS',
      'KOREA_TIME_YEARS',
      'LUCK_YEARS',
      'LUNAR_YEARS',
      'SOLAR_TERM_NAMES',
      'SOLAR_TERM_SUPPORTED_YEARS',
      'SOLAR_TERM_YEARS',
      'TEN_GODS',
      'analyzePillars',
      'getAnnualLuck',
      'getBranchElement',
      'getDayPillar',
      'getHiddenStems',
      'getHourPillar',
      'getMainStem',
      'getMajorLuck',
      'getMonthPillar',
      'getMonthlyLuck',
      'getSaju',
      'getSolarTermPeriod',
      'getSolarTerms',
      'getStemElement',
      'getStemPolarity',
      'getTenGod',
      'getYearPillar',
      'lunarToSolar',
      'solarToLunar',
      'toKoreaStandardTime',
    ])
  })
})
