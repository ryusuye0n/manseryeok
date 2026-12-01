import { describe, expect, it } from 'vitest'
import {
  LUNAR_YEARS,
  lunarMonthsOf,
  lunarToSolar,
  type SolarDate,
  solarToLunar,
} from '../src/lunar-calendar'
import { getSolarTerms } from '../src/solar-terms'

const dayOf = (date: SolarDate): number =>
  Date.UTC(date.year, date.month - 1, date.day) / 86_400_000

const solarFromDay = (day: number): SolarDate => {
  const date = new Date(day * 86_400_000)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

const text = (date: SolarDate): string => `${date.year}-${date.month}-${date.day}`

// 독립 계산 표본: 외부 라이브러리(lunar-javascript 1.7.8)의 음력과 우리 결과가 같고 불확실 표시가 없는 날짜에서
// 1,800번째마다 고른 40개다. 1912~2148년 86,516일을 모두 비교해서, 다른 날 3,475일이 모두 설명되는 것을 확인했다
// (불확실 표시 688일, 새달이 한국 00~01시라서 중국과 갈리는 2,580일, 중기가 한국 00~01시라서 윤달이 갈리는 117일,
//  1930년 이전 라이브러리가 베이징 지방평균시를 쓰는 90일).
// (양력 연, 월, 일, 음력 연, 월, 윤달 여부, 일)
const SAMPLES: readonly (readonly [number, number, number, number, number, boolean, number])[] = [
  [1940, 1, 4, 1939, 11, false, 25],
  [1945, 4, 7, 1945, 2, false, 25],
  [1950, 6, 10, 1950, 4, false, 25],
  [1955, 12, 10, 1955, 10, false, 27],
  [1961, 9, 7, 1961, 7, false, 28],
  [1966, 11, 9, 1966, 9, false, 27],
  [1972, 2, 10, 1971, 12, false, 26],
  [1977, 4, 14, 1977, 2, false, 26],
  [1982, 4, 18, 1982, 3, false, 25],
  [1987, 5, 22, 1987, 4, false, 25],
  [1992, 8, 23, 1992, 7, false, 25],
  [1997, 10, 26, 1997, 9, false, 25],
  [2002, 12, 29, 2002, 11, false, 26],
  [2008, 1, 31, 2007, 12, false, 24],
  [2013, 5, 3, 2013, 3, false, 24],
  [2018, 9, 2, 2018, 7, false, 23],
  [2024, 2, 2, 2023, 12, false, 23],
  [2029, 6, 5, 2029, 4, false, 24],
  [2034, 11, 4, 2034, 9, false, 24],
  [2040, 1, 6, 2039, 11, false, 22],
  [2045, 5, 7, 2045, 3, false, 21],
  [2050, 11, 4, 2050, 9, false, 20],
  [2056, 7, 31, 2056, 6, false, 19],
  [2061, 11, 2, 2061, 9, false, 21],
  [2066, 12, 5, 2066, 10, false, 19],
  [2072, 5, 5, 2072, 3, false, 18],
  [2077, 7, 6, 2077, 5, false, 17],
  [2083, 3, 4, 2083, 1, false, 16],
  [2088, 4, 6, 2088, 3, false, 15],
  [2093, 9, 5, 2093, 7, false, 15],
  [2099, 7, 3, 2099, 5, false, 15],
  [2104, 12, 2, 2104, 10, false, 15],
  [2109, 12, 5, 2109, 10, false, 14],
  [2115, 1, 8, 2114, 12, false, 13],
  [2120, 6, 9, 2120, 5, false, 14],
  [2126, 3, 7, 2126, 2, false, 14],
  [2131, 7, 6, 2131, 6, false, 12],
  [2137, 1, 4, 2136, 12, false, 13],
  [2142, 1, 8, 2141, 12, false, 12],
  [2147, 8, 9, 2147, 7, false, 13],
]

// 한국의 윤달 (알려진 값)
const KOREAN_LEAP_MONTHS: Readonly<Record<number, number>> = {
  1995: 8,
  1998: 5,
  2001: 4,
  2004: 2,
  2006: 7,
  2009: 5,
  2012: 3,
  2014: 9,
  2017: 5,
  2020: 4,
  2023: 2,
  2025: 6,
  2028: 5,
  2031: 3,
  2033: 11,
}

describe('알려진 날짜', () => {
  it.each([
    [2000, 2, 5],
    [2010, 2, 14],
    [2020, 1, 25],
    [2023, 1, 22],
    [2024, 2, 10],
    [2025, 1, 29],
    [2026, 2, 17],
    [2027, 2, 7],
  ])('%i년 설날은 양력 %i월 %i일이다', (year, month, day) => {
    expect(lunarToSolar({ year, month: 1, day: 1 }).date).toEqual({ year, month, day })
  })

  it.each([
    [2023, 9, 29],
    [2024, 9, 17],
    [2025, 10, 6],
    [2026, 9, 25],
  ])('%i년 추석(음력 8월 15일)은 양력 %i월 %i일이다', (year, month, day) => {
    expect(lunarToSolar({ year, month: 8, day: 15 }).date).toEqual({ year, month, day })
  })

  it('2027년 설날은 2월 7일이다 (중국은 2월 6일이지만 새달이 한국 시각 00:56이라 한국은 하루 늦다)', () => {
    expect(lunarToSolar({ year: 2027, month: 1, day: 1 }).date).toEqual({
      year: 2027,
      month: 2,
      day: 7,
    })
  })

  it('윤달은 앞 달의 번호를 쓴다 (2023년 윤2월은 양력 3월 22일부터)', () => {
    expect(lunarToSolar({ year: 2023, month: 2, leap: true, day: 1 }).date).toEqual({
      year: 2023,
      month: 3,
      day: 22,
    })
    expect(solarToLunar({ year: 2023, month: 3, day: 22 }).date).toEqual({
      year: 2023,
      month: 2,
      leap: true,
      day: 1,
    })
    expect(solarToLunar({ year: 2023, month: 3, day: 21 }).date).toEqual({
      year: 2023,
      month: 2,
      leap: false,
      day: 30,
    })
  })

  it('한국의 윤달 15개와 같다 (1995~2033년), 윤달이 없는 해는 윤달이 없다', () => {
    for (let year = 1995; year <= 2033; year++) {
      const leaps = lunarMonthsOf(year).filter((month) => month.leap)
      const expected = KOREAN_LEAP_MONTHS[year]
      if (expected === undefined) expect(leaps, `${year}`).toEqual([])
      else
        expect(
          leaps.map((month) => month.month),
          `${year}`,
        ).toEqual([expected])
    }
  })
})

describe('독립 계산과 비교', () => {
  it.each(SAMPLES)(
    '양력 %i-%i-%i는 음력 %i년 %i월(윤달 %s) %i일이다',
    (sy, sm, sd, ly, lm, leap, ld) => {
      const result = solarToLunar({ year: sy, month: sm, day: sd })
      expect(result.date).toEqual({ year: ly, month: lm, leap, day: ld })
      expect(result.uncertain).toBe(false)
      expect(lunarToSolar({ year: ly, month: lm, leap, day: ld }).date).toEqual({
        year: sy,
        month: sm,
        day: sd,
      })
    },
  )
})

describe('음력 달의 구조 (1912~2148년 전체)', () => {
  const years = Array.from(
    { length: LUNAR_YEARS.last - LUNAR_YEARS.first + 1 },
    (_value, index) => LUNAR_YEARS.first + index,
  )

  it('한 해는 12달 또는 13달(윤달 하나)이고 한 달은 29일 또는 30일이다', () => {
    for (const year of years) {
      const months = lunarMonthsOf(year)
      expect([12, 13], `${year}`).toContain(months.length)
      expect(months.filter((month) => month.leap).length, `${year}`).toBe(months.length - 12)
      for (const month of months) expect([29, 30], `${year}-${month.month}`).toContain(month.days)
      expect(
        months.filter((month) => !month.leap).map((month) => month.month),
        `${year}`,
      ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    }
  })

  it('달이 빈틈과 겹침 없이 이어진다', () => {
    for (const year of years.slice(0, -1)) {
      const all = [...lunarMonthsOf(year), ...lunarMonthsOf(year + 1)]
      all.forEach((month, index) => {
        if (index === 0) return
        const previous = all[index - 1]
        if (previous === undefined) throw new Error('비어 있다')
        expect(dayOf(month.start), `${year}-${month.month}`).toBe(
          dayOf(previous.start) + previous.days,
        )
      })
    }
  })

  it('음력 1월 1일은 양력 1월 21일~2월 21일 사이다', () => {
    for (const year of years) {
      const first = lunarMonthsOf(year).find((month) => month.month === 1 && !month.leap)
      if (first === undefined) throw new Error('1월이 없다')
      const afterJan20 = first.start.month === 1 ? first.start.day >= 21 : true
      const beforeFeb22 = first.start.month === 2 ? first.start.day <= 21 : true
      expect(first.start.month, `${year}`).toBeLessThanOrEqual(2)
      expect(afterJan20 && beforeFeb22, `${year}`).toBe(true)
    }
  })

  it('윤달에는 중기가 없고, 동지가 든 11월부터 윤달 직전까지의 달에는 모두 중기가 있다 (윤달은 첫 무중기 달이다)', () => {
    const middleDays = [1910, ...years, 2149, 2150]
      .flatMap((year) => (year >= 1900 && year <= 2150 ? getSolarTerms(year) : []))
      .filter((_term, index) => index % 2 === 1)
      .map((term) => Date.UTC(term.year, term.month - 1, term.day) / 86_400_000)
    const all = years.flatMap((year) =>
      lunarMonthsOf(year).map((month) => ({
        ...month,
        lunarYear: year,
        startDay: dayOf(month.start),
      })),
    )
    const hasMiddle = (month: { startDay: number; days: number }): boolean =>
      middleDays.some((day) => day >= month.startDay && day < month.startDay + month.days)
    let leapCount = 0
    all.forEach((month, index) => {
      if (!month.leap) return
      leapCount++
      expect(hasMiddle(month), `${month.lunarYear} 윤${month.month}월에 중기가 있다`).toBe(false)
      // 앞으로 거슬러 올라가며 동지가 든 11월까지 모든 달에 중기가 있어야 한다
      for (let back = index - 1; back >= 0; back--) {
        const previous = all[back]
        if (previous === undefined) break
        expect(
          hasMiddle(previous),
          `${month.lunarYear} 윤${month.month}월 앞의 ${previous.lunarYear}년 ${previous.leap ? '윤' : ''}${previous.month}월에 중기가 없다`,
        ).toBe(true)
        if (previous.month === 11 && !previous.leap) break
      }
    })
    // 237년 동안 윤달이 87번 안팎이다 (19년에 7번)
    expect(leapCount).toBeGreaterThan(80)
    expect(leapCount).toBeLessThan(95)
  })

  it('동지는 항상 음력 11월에 있다', () => {
    for (const year of years.slice(1)) {
      const winterSolstice = getSolarTerms(year - 1).find((term) => term.name === '동지')
      if (winterSolstice === undefined) throw new Error('동지가 없다')
      const day =
        Date.UTC(winterSolstice.year, winterSolstice.month - 1, winterSolstice.day) / 86_400_000
      const lunar = solarToLunar(solarFromDay(day)).date
      expect(lunar.month, `${year - 1}년 동지`).toBe(11)
      expect(lunar.leap).toBe(false)
    }
  })
})

describe('양력 음력 변환', () => {
  it('모든 날짜가 왕복 변환해도 같다 (1912-02-18 ~ 2148-12-31)', () => {
    const first = dayOf({ year: 1912, month: 2, day: 18 })
    const last = dayOf({ year: 2148, month: 12, day: 31 })
    for (let day = first; day <= last; day++) {
      const solar = solarFromDay(day)
      const back = lunarToSolar(solarToLunar(solar).date).date
      if (day !== dayOf(back)) throw new Error(`${text(solar)} -> ${text(back)}`)
    }
  })

  it('음력 날짜가 하루 지날 때마다 일이 하나씩 늘고 달이 바뀌면 1일로 돌아간다', () => {
    let previous = solarToLunar({ year: 2020, month: 1, day: 1 }).date
    for (
      let day = dayOf({ year: 2020, month: 1, day: 2 });
      day <= dayOf({ year: 2025, month: 12, day: 31 });
      day++
    ) {
      const current = solarToLunar(solarFromDay(day)).date
      if (current.day === 1) expect([29, 30], text(solarFromDay(day))).toContain(previous.day)
      else expect(current.day).toBe(previous.day + 1)
      previous = current
    }
  })
})

describe('불확실 표시', () => {
  it('새달이나 중기가 한국 표준시 자정 가까이에 있으면 uncertain이다 (전체의 약 4%)', () => {
    let uncertain = 0
    let total = 0
    for (
      let day = dayOf({ year: 1990, month: 1, day: 1 });
      day < dayOf({ year: 2030, month: 1, day: 1 });
      day++
    ) {
      total++
      if (solarToLunar(solarFromDay(day)).uncertain) uncertain++
    }
    expect(uncertain).toBeGreaterThan(0)
    expect(uncertain / total).toBeLessThan(0.06)
  })

  it('중기가 자정 1분 전이어도 그날 시작하는 달이 없으면 확실하다 (1998-10-23 상강 23:59)', () => {
    // 달 경계가 아니라서 어느 쪽으로 어긋나도 같은 달에 속한다
    const result = solarToLunar({ year: 1998, month: 10, day: 20 })
    expect(result.date).toEqual({ year: 1998, month: 9, leap: false, day: 1 })
    expect(result.uncertain).toBe(false)
  })

  it('자정 근처의 중기가 달 경계를 넘나들면 그 앞뒤 구간(동지가 든 11월에서 다음 11월까지) 전체가 uncertain이다', () => {
    // 2053-01-19 23:59 대한이 1월 20일에 시작하는 달의 경계에 걸려서, 대한이 앞달에 속할지 뒷달에 속할지에 따라
    // 윤달 위치가 달라진다. 그래서 2052년 13달 전체와 2053년 1~11월(두 구간)이 모두 불확실하다.
    for (const month of lunarMonthsOf(2052)) {
      expect(
        solarToLunar(month.start).uncertain,
        `2052년 ${month.leap ? '윤' : ''}${month.month}월`,
      ).toBe(true)
      expect(
        lunarToSolar({ year: 2052, month: month.month, leap: month.leap, day: 1 }).uncertain,
      ).toBe(true)
    }
    const next = lunarMonthsOf(2053)
    for (const month of next.filter((item) => item.month <= 11)) {
      expect(solarToLunar(month.start).uncertain, `2053년 ${month.month}월`).toBe(true)
    }
    // 2053년 12월은 다음 구간이고 이 중기와 상관이 없다
    expect(solarToLunar(next.find((item) => item.month === 12)?.start as SolarDate).uncertain).toBe(
      false,
    )
  })

  it('달 하나만 불확실한 경우도 있다 (2012년은 새달이 자정 가까이인 4월과 5월만)', () => {
    const flagged = lunarMonthsOf(2012)
      .filter((month) => solarToLunar(month.start).uncertain)
      .map((month) => (month.leap ? `윤${month.month}` : String(month.month)))
    expect(flagged).toEqual(['4', '5'])
  })

  it('새달만 자정 바로 앞뒤에 있어도 그 달은 uncertain이다 (2005-12-02는 새달이 자정 0.9분 뒤, 2017-02-26은 1.7분 뒤)', () => {
    expect(solarToLunar({ year: 2005, month: 12, day: 2 }).uncertain).toBe(true)
    expect(solarToLunar({ year: 2017, month: 2, day: 26 }).uncertain).toBe(true)
  })

  it('한국 표준시가 UTC+8:30이던 1954~1961년에는 창을 30분 더 넓게 본다 (1959-08-04 새달은 자정 26분 뒤)', () => {
    expect(solarToLunar({ year: 1959, month: 8, day: 4 }).uncertain).toBe(true)
    // 같은 거리(약 27분)의 새달도 그 시기 밖이면 확실하다 (1931-05-18, 1942-04-15)
    expect(solarToLunar({ year: 1931, month: 5, day: 18 }).uncertain).toBe(false)
    expect(solarToLunar({ year: 1942, month: 4, day: 15 }).uncertain).toBe(false)
  })

  it('확실한 날짜는 uncertain이 false다 (2024-02-10 설날)', () => {
    expect(solarToLunar({ year: 2024, month: 2, day: 10 }).uncertain).toBe(false)
    expect(lunarToSolar({ year: 2024, month: 1, day: 1 }).uncertain).toBe(false)
  })
})

describe('잘못된 입력', () => {
  it('지원 연도는 1912~2148년이다', () => {
    expect(LUNAR_YEARS).toEqual({ first: 1912, last: 2148 })
    expect(() => lunarToSolar({ year: 1911, month: 1, day: 1 })).toThrow('1912~2148')
    expect(() => lunarToSolar({ year: 2149, month: 1, day: 1 })).toThrow(RangeError)
    expect(() => lunarMonthsOf(1900)).toThrow(RangeError)
    expect(() => solarToLunar({ year: 1912, month: 2, day: 17 })).toThrow(RangeError)
    expect(() => solarToLunar({ year: 2150, month: 6, day: 1 })).toThrow(RangeError)
    expect(solarToLunar({ year: 1912, month: 2, day: 18 }).date).toEqual({
      year: 1912,
      month: 1,
      leap: false,
      day: 1,
    })
  })

  it('윤달이 없는 해에 윤달을 주면 RangeError다', () => {
    expect(() => lunarToSolar({ year: 2024, month: 3, leap: true, day: 1 })).toThrow(RangeError)
    expect(() => lunarToSolar({ year: 2023, month: 3, leap: true, day: 1 })).toThrow(RangeError)
    expect(() => lunarToSolar({ year: 2023, month: 2, leap: true, day: 1 })).not.toThrow()
  })

  it('없는 날(29일뿐인 달의 30일)은 RangeError다', () => {
    const month = lunarMonthsOf(2024).find((item) => item.days === 29)
    if (month === undefined) throw new Error('29일짜리 달이 없다')
    expect(() =>
      lunarToSolar({ year: 2024, month: month.month, leap: month.leap, day: 29 }),
    ).not.toThrow()
    expect(() =>
      lunarToSolar({ year: 2024, month: month.month, leap: month.leap, day: 30 }),
    ).toThrow(RangeError)
  })

  it.each([
    ['0월', { year: 2024, month: 0, day: 1 }],
    ['13월', { year: 2024, month: 13, day: 1 }],
    ['0일', { year: 2024, month: 1, day: 0 }],
    ['소수 일', { year: 2024, month: 1, day: 1.5 }],
    ['소수 연도', { year: 2024.5, month: 1, day: 1 }],
    ['NaN', { year: Number.NaN, month: 1, day: 1 }],
  ])('음력 %s는 RangeError다', (_label, lunar) => {
    expect(() => lunarToSolar(lunar)).toThrow(RangeError)
  })

  it.each([
    ['13월', { year: 2024, month: 13, day: 1 }],
    ['2월 30일', { year: 2024, month: 2, day: 30 }],
    ['평년 2월 29일', { year: 2023, month: 2, day: 29 }],
    ['소수 연도', { year: 2024.5, month: 2, day: 4 }],
  ])('양력 %s는 RangeError다', (_label, solar) => {
    expect(() => solarToLunar(solar)).toThrow(RangeError)
  })

  it('지원 범위 상수는 바꿀 수 없다', () => {
    expect(() => {
      ;(LUNAR_YEARS as { first: number }).first = 1800
    }).toThrow(TypeError)
  })
})
