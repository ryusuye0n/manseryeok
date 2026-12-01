import { describe, expect, it } from 'vitest'
import {
  type CivilDateTime,
  getAnnualLuck,
  getMonthlyLuck,
  getMonthPillar,
  getSolarTerms,
  getYearPillar,
  LUCK_YEARS,
  type Pillar,
} from '../src/index'

const name = (pillar: Pillar): string => `${pillar.stem}${pillar.branch}`

const toMs = (time: CivilDateTime): number =>
  Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute)

const oneMinuteBefore = (time: CivilDateTime): CivilDateTime => {
  const earlier = new Date(toMs(time) - 60_000)
  return {
    year: earlier.getUTCFullYear(),
    month: earlier.getUTCMonth() + 1,
    day: earlier.getUTCDate(),
    hour: earlier.getUTCHours(),
    minute: earlier.getUTCMinutes(),
  }
}

// 독립 계산 표본: 외부 라이브러리(lunar-javascript 1.7.8)가 1900~2149년 250년(세운 250개, 월운 3,000개)을
// 모두 계산한 것과 비교해서 불일치 0개를 확인했고, 이 표본은 7년 간격으로 고른 36개 해다.
// 월운은 라이브러리가 말하는 각 달의 한가운데 시각의 월주다. (연도, 세운, 월운 12개: 인월부터 다음 해 축월까지)
const SAMPLES: readonly (readonly [number, string, string])[] = [
  [1900, '경자', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [1907, '정미', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [1914, '갑인', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [1921, '신유', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [1928, '무진', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [1935, '을해', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [1942, '임오', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [1949, '기축', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [1956, '병신', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [1963, '계묘', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [1970, '경술', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [1977, '정사', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [1984, '갑자', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [1991, '신미', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [1998, '무인', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [2005, '을유', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [2012, '임진', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [2019, '기해', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [2026, '병오', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [2033, '계축', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [2040, '경신', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [2047, '정묘', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [2054, '갑술', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [2061, '신사', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [2068, '무자', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [2075, '을미', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [2082, '임인', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [2089, '기유', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [2096, '병진', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [2103, '계해', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [2110, '경오', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
  [2117, '정축', '임인 계묘 갑진 을사 병오 정미 무신 기유 경술 신해 임자 계축'],
  [2124, '갑신', '병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축'],
  [2131, '신묘', '경인 신묘 임진 계사 갑오 을미 병신 정유 무술 기해 경자 신축'],
  [2138, '무술', '갑인 을묘 병진 정사 무오 기미 경신 신유 임술 계해 갑자 을축'],
  [2145, '을사', '무인 기묘 경진 신사 임오 계미 갑신 을유 병술 정해 무자 기축'],
]

describe('세운', () => {
  it.each(SAMPLES)('%i년의 세운은 %s이다', (year, expected) => {
    expect(name(getAnnualLuck(year).pillar)).toBe(expected)
  })

  it('알려진 해: 2024 갑진, 2025 을사, 2026 병오, 2027 정미', () => {
    expect(name(getAnnualLuck(2024).pillar)).toBe('갑진')
    expect(name(getAnnualLuck(2025).pillar)).toBe('을사')
    expect(name(getAnnualLuck(2026).pillar)).toBe('병오')
    expect(name(getAnnualLuck(2027).pillar)).toBe('정미')
  })

  it('60년마다 같은 간지가 되풀이된다', () => {
    expect(getAnnualLuck(1964).pillar).toEqual(getAnnualLuck(2024).pillar)
    expect(getAnnualLuck(2084).pillar).toEqual(getAnnualLuck(2024).pillar)
  })

  it('한 해는 입춘에서 다음 입춘까지다 (2024-02-04 17:27 ~ 2025-02-03 23:10)', () => {
    const luck = getAnnualLuck(2024)
    expect(luck.start).toEqual({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
    expect(luck.end).toEqual({ year: 2025, month: 2, day: 3, hour: 23, minute: 10 })
    expect(luck.source).toBe('table')
  })

  it('연주와 같은 기준이다: 입춘 직전은 전해, 입춘 순간부터 새해 (1900~2149년 모든 입춘)', () => {
    for (let year = LUCK_YEARS.first; year <= LUCK_YEARS.last; year++) {
      const { start, end, pillar } = getAnnualLuck(year)
      expect(getYearPillar(start), `${year} 시작`).toEqual(pillar)
      expect(getYearPillar(oneMinuteBefore(start)).index, `${year} 시작 직전`).toBe(
        (pillar.index + 59) % 60,
      )
      expect(getYearPillar(oneMinuteBefore(end)), `${year} 끝 직전`).toEqual(pillar)
      expect(getYearPillar(end).index, `${year} 끝`).toBe((pillar.index + 1) % 60)
    }
  })

  it('한 해의 끝은 다음 해의 시작이다 (빈틈과 겹침이 없다)', () => {
    for (let year = LUCK_YEARS.first; year < LUCK_YEARS.last; year++) {
      expect(getAnnualLuck(year).end).toEqual(getAnnualLuck(year + 1).start)
    }
  })

  it('표 밖(계산값) 해는 출처가 calculated다', () => {
    expect(getAnnualLuck(1900).source).toBe('calculated')
    expect(getAnnualLuck(1919).source).toBe('calculated')
    expect(getAnnualLuck(1920).source).toBe('table')
    expect(getAnnualLuck(2027).source).toBe('table')
    expect(getAnnualLuck(2028).source).toBe('calculated')
    expect(getAnnualLuck(2149).source).toBe('calculated')
  })
})

describe('월운', () => {
  it.each(SAMPLES)('%i년의 월운 12개는 %s 다음이다', (year, _annual, expected) => {
    expect(
      getMonthlyLuck(year)
        .map((luck) => name(luck.pillar))
        .join(' '),
    ).toBe(expected)
  })

  it('갑진년(2024)은 병인월부터 정축월까지 천간이 하나씩 간다 (오호둔)', () => {
    expect(
      getMonthlyLuck(2024)
        .map((luck) => name(luck.pillar))
        .join(' '),
    ).toBe('병인 정묘 무진 기사 경오 신미 임신 계유 갑술 을해 병자 정축')
  })

  it('한 해에 12개이고 순서(order)가 1~12다', () => {
    for (const year of [1900, 1999, 2024, 2100, 2149]) {
      const luck = getMonthlyLuck(year)
      expect(luck).toHaveLength(12)
      expect(luck.map((month) => month.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    }
  })

  it('시작 절기는 입춘, 경칩, 청명, 입하, 망종, 소서, 입추, 백로, 한로, 입동, 대설, 소한이다', () => {
    expect(getMonthlyLuck(2024).map((month) => month.term)).toEqual([
      '입춘',
      '경칩',
      '청명',
      '입하',
      '망종',
      '소서',
      '입추',
      '백로',
      '한로',
      '입동',
      '대설',
      '소한',
    ])
  })

  it('월주가 한 달마다 한 칸씩 이어진다 (60갑자 순서가 하나씩 늘어난다)', () => {
    for (let year = LUCK_YEARS.first; year <= LUCK_YEARS.last; year++) {
      const luck = getMonthlyLuck(year)
      luck.forEach((month, index) => {
        if (index === 0) return
        const previous = luck[index - 1]
        expect(month.pillar.index, `${year}-${index + 1}`).toBe(
          ((previous?.pillar.index ?? 0) + 1) % 60,
        )
      })
    }
  })

  it('한 달의 끝은 다음 달의 시작이고, 12개가 세운의 시작부터 끝까지 이어진다 (1900~2149년 전체)', () => {
    for (let year = LUCK_YEARS.first; year <= LUCK_YEARS.last; year++) {
      const luck = getMonthlyLuck(year)
      const annual = getAnnualLuck(year)
      expect(luck[0]?.start, `${year} 첫 달`).toEqual(annual.start)
      expect(luck[11]?.end, `${year} 마지막 달`).toEqual(annual.end)
      luck.forEach((month, index) => {
        if (index === 0) return
        expect(luck[index - 1]?.end, `${year}-${index + 1}`).toEqual(month.start)
        expect(toMs(month.start), `${year}-${index + 1}`).toBeLessThan(toMs(month.end))
      })
    }
  })

  it('월주 계산과 같은 기준이다: 시작 순간은 이 월운, 1분 전은 이전 달 (모든 달)', () => {
    for (let year = LUCK_YEARS.first; year <= LUCK_YEARS.last; year++) {
      for (const month of getMonthlyLuck(year)) {
        expect(getMonthPillar(month.start), `${year}-${month.order}`).toEqual(month.pillar)
        expect(getMonthPillar(oneMinuteBefore(month.start)).index, `${year}-${month.order}`).toBe(
          (month.pillar.index + 59) % 60,
        )
        expect(getMonthPillar(oneMinuteBefore(month.end)), `${year}-${month.order}`).toEqual(
          month.pillar,
        )
      }
    }
  })

  it('1900년 첫 달(입춘 전 소한 이전)은 월주를 구하지 못하므로 해는 1900년 입춘부터 시작한다', () => {
    const luck = getMonthlyLuck(1900)
    expect(luck[0]?.term).toBe('입춘')
    expect(name(luck[0]?.pillar as Pillar)).toBe('무인')
  })

  it('출처: 시작과 끝 중 하나라도 계산값이면 calculated다 (표 마지막 해 2027년의 마지막 달은 2028년 소한까지)', () => {
    expect(getMonthlyLuck(2024).every((month) => month.source === 'table')).toBe(true)
    // 2027년 마지막 달(축월)은 2028년 소한(표)에서 시작해 2028년 입춘(표)에서 끝난다
    expect(getMonthlyLuck(2027)[11]?.source).toBe('table')
    // 2028년 대설(표)에서 시작해 2029년 소한(계산값)에서 끝나는 달은 끝이 계산값이라 calculated다
    expect(getMonthlyLuck(2028)[10]?.source).toBe('calculated')
    // 2028년 마지막 달은 2029년 소한(계산값)에서 시작한다
    expect(getMonthlyLuck(2028)[11]?.source).toBe('calculated')
    // 2027년 12월 대설(표)에서 시작해 2028년 소한(표)에서 끝나는 월은 표 값이다
    expect(getMonthlyLuck(2027)[10]?.source).toBe('table')
    // 1919년 대설(계산값)에서 시작하는 월운은 계산값이고, 1920년 소한(표)에서 시작하는 마지막 달은 표 값이다
    expect(getMonthlyLuck(1919)[10]?.source).toBe('calculated')
    expect(getMonthlyLuck(1919)[11]?.source).toBe('table')
  })

  it('결과는 호출마다 새 배열이다', () => {
    const first = getMonthlyLuck(2024)
    first.pop()
    expect(getMonthlyLuck(2024)).toHaveLength(12)
  })

  it('세운의 시작과 월운의 시작 절기가 같은 절기 표를 쓴다', () => {
    const terms = getSolarTerms(2024)
    const lichun = terms.find((term) => term.name === '입춘')
    expect(getMonthlyLuck(2024)[0]?.start).toEqual({
      year: 2024,
      month: lichun?.month,
      day: lichun?.day,
      hour: lichun?.hour,
      minute: lichun?.minute,
    })
  })
})

describe('지원 범위와 잘못된 입력', () => {
  it('1900~2149년이다 (한 해의 끝이 되는 다음 해 절기가 필요해서 마지막 해 2150년은 뺀다)', () => {
    expect(LUCK_YEARS).toEqual({ first: 1900, last: 2149 })
    expect(() => getAnnualLuck(2149)).not.toThrow()
    expect(() => getMonthlyLuck(2149)).not.toThrow()
    expect(() => getAnnualLuck(2150)).toThrow(RangeError)
    expect(() => getMonthlyLuck(2150)).toThrow(RangeError)
    expect(() => getAnnualLuck(1899)).toThrow('1900~2149')
    expect(() => getMonthlyLuck(1899)).toThrow(RangeError)
  })

  it.each([1900.5, Number.NaN, Number.POSITIVE_INFINITY, '2024', null, undefined])(
    '연도 %s는 RangeError다',
    (year) => {
      expect(() => getAnnualLuck(year as number)).toThrow(RangeError)
      expect(() => getMonthlyLuck(year as number)).toThrow(RangeError)
    },
  )

  it('지원 범위 상수는 바꿀 수 없다', () => {
    expect(() => {
      ;(LUCK_YEARS as { first: number }).first = 1800
    }).toThrow(TypeError)
  })
})
