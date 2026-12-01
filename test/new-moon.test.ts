import { describe, expect, it } from 'vitest'
import { newMoonIndexNear, newMoonUnixMs } from '../src/new-moon'

// 천문대(NASA, USNO)와 일식 자료에 공표된 새달의 UTC 시각(분 단위로 알려진 값)
const PUBLISHED: readonly (readonly [string, string])[] = [
  ['2000-01-06T18:14:00Z', '2000-01-06 18:14 (NASA)'],
  ['2024-02-09T22:59:00Z', '2024-02-09 22:59 (USNO)'],
  ['2024-04-08T18:21:00Z', '2024-04-08 18:21 (개기일식)'],
  ['2017-08-21T18:30:00Z', '2017-08-21 18:30 (개기일식)'],
  ['2009-07-22T02:35:00Z', '2009-07-22 02:35 (개기일식)'],
]

describe('새달 시각', () => {
  it.each(PUBLISHED)('%s 부근의 새달은 공표된 시각과 1분 안에서 같다 (%s)', (iso) => {
    const published = Date.parse(iso)
    const k = newMoonIndexNear(published)
    expect(Math.abs(newMoonUnixMs(k) - published)).toBeLessThanOrEqual(60_000)
  })

  it('k = 0은 2000년 1월 6일 새달이다', () => {
    expect(newMoonIndexNear(Date.parse('2000-01-06T18:00:00Z'))).toBe(0)
    expect(new Date(newMoonUnixMs(0)).toISOString().slice(0, 13)).toBe('2000-01-06T18')
  })

  it('새달 번호를 시각에서 찾고 되돌려도 같다 (1900~2150년)', () => {
    for (
      let k = newMoonIndexNear(Date.UTC(1900, 1, 1));
      k <= newMoonIndexNear(Date.UTC(2149, 10, 1));
      k++
    ) {
      expect(newMoonIndexNear(newMoonUnixMs(k))).toBe(k)
    }
  })

  it('newMoonIndexNear는 가장 가까운 새달을 찾는다 (앞일 수도 뒤일 수도 있다)', () => {
    for (const k of [-1000, 0, 500, 1800]) {
      const moon = newMoonUnixMs(k)
      expect(newMoonIndexNear(moon - 10 * 86_400_000)).toBe(k)
      expect(newMoonIndexNear(moon + 10 * 86_400_000)).toBe(k)
      // 다음 새달에 더 가까워지면 다음 번호다
      expect(newMoonIndexNear(moon + 20 * 86_400_000)).toBe(k + 1)
      expect(newMoonIndexNear(moon - 20 * 86_400_000)).toBe(k - 1)
    }
  })

  it('이웃한 새달 사이는 29.2~29.9일이다 (1900~2150년 모든 새달)', () => {
    const first = newMoonIndexNear(Date.UTC(1900, 1, 1))
    const last = newMoonIndexNear(Date.UTC(2149, 10, 1))
    for (let k = first; k < last; k++) {
      const days = (newMoonUnixMs(k + 1) - newMoonUnixMs(k)) / 86_400_000
      expect(days, `k=${k}`).toBeGreaterThan(29.2)
      expect(days, `k=${k}`).toBeLessThan(29.9)
    }
  })

  it('1년에 새달이 12번이나 13번 든다', () => {
    for (const year of [1950, 2000, 2024, 2100]) {
      const count = Array.from(
        { length: 14 },
        (_value, index) => newMoonIndexNear(Date.UTC(year, 0, 1)) + index,
      )
        .map((k) => new Date(newMoonUnixMs(k)))
        .filter((date) => date.getUTCFullYear() === year).length
      expect([12, 13]).toContain(count)
    }
  })

  it('지원하지 않는 연도(1900~2150년 밖)는 RangeError다', () => {
    expect(() => newMoonUnixMs(newMoonIndexNear(Date.UTC(1890, 0, 1)))).toThrow(RangeError)
    expect(() => newMoonUnixMs(newMoonIndexNear(Date.UTC(2200, 0, 1)))).toThrow(RangeError)
  })
})
