import { describe, expect, it } from 'vitest'
import { findSupportedRange } from '../scripts/solar-term-range'

const supports =
  (first: number, last: number) =>
  async (year: number): Promise<boolean> =>
    year >= first && year <= last

const table = { first: 1920, last: 2028 }

describe('findSupportedRange', () => {
  it('API 범위가 표와 같으면 same이다', async () => {
    const result = await findSupportedRange(supports(1920, 2028), table, 30)
    expect(result).toEqual({ table, api: { first: 1920, last: 2028 }, status: 'same' })
  })

  it('뒤쪽이 늘어났으면 api-wider이고 늘어난 끝 연도를 찾는다', async () => {
    const result = await findSupportedRange(supports(1920, 2035), table, 30)
    expect(result).toEqual({ table, api: { first: 1920, last: 2035 }, status: 'api-wider' })
  })

  it('앞쪽이 늘어났으면 api-wider이고 늘어난 첫 연도를 찾는다', async () => {
    const result = await findSupportedRange(supports(1900, 2028), table, 30)
    expect(result).toEqual({ table, api: { first: 1900, last: 2028 }, status: 'api-wider' })
  })

  it('양쪽이 모두 늘어나도 찾는다', async () => {
    const result = await findSupportedRange(supports(1900, 2100), table, 100)
    expect(result.api).toEqual({ first: 1900, last: 2100 })
    expect(result.status).toBe('api-wider')
  })

  it('살펴보는 범위(spread)를 넘는 연도는 찾지 않는다', async () => {
    const result = await findSupportedRange(supports(1920, 2100), table, 10)
    expect(result.api).toEqual({ first: 1920, last: 2038 })
  })

  it('앞쪽도 살펴보는 범위(spread)까지만 찾고 정확히 그 끝 연도는 포함한다', async () => {
    const limited = await findSupportedRange(supports(1900, 2028), table, 10)
    expect(limited.api).toEqual({ first: 1910, last: 2028 })
    const exact = await findSupportedRange(supports(1900, 2028), table, 20)
    expect(exact.api).toEqual({ first: 1900, last: 2028 })
    const lastExact = await findSupportedRange(supports(1920, 2038), table, 10)
    expect(lastExact.api).toEqual({ first: 1920, last: 2038 })
  })

  it('표의 처음이나 끝 연도가 API에서 사라졌으면 api-narrower다', async () => {
    expect(await findSupportedRange(supports(1920, 2020), table, 30)).toEqual({
      table,
      api: null,
      status: 'api-narrower',
    })
    expect(await findSupportedRange(supports(1930, 2028), table, 30)).toEqual({
      table,
      api: null,
      status: 'api-narrower',
    })
  })

  it('자료가 없는 해를 처음 만나면 멈춘다 (그 뒤에 자료가 있어도 세지 않는다)', async () => {
    const hasData = async (year: number): Promise<boolean> =>
      (year >= 1920 && year <= 2028) || year === 2031
    const result = await findSupportedRange(hasData, table, 30)
    expect(result.api).toEqual({ first: 1920, last: 2028 })
    expect(result.status).toBe('same')
  })

  it('spread가 0이면 표의 범위만 확인한다', async () => {
    const result = await findSupportedRange(supports(1900, 2100), table, 0)
    expect(result.status).toBe('same')
  })

  it('조회 오류는 그대로 올라간다 (오류를 자료 없음으로 착각하지 않는다)', async () => {
    const failing = async (year: number): Promise<boolean> => {
      if (year === 2029) throw new Error('HTTP 500')
      return year >= 1920 && year <= 2028
    }
    await expect(findSupportedRange(failing, table, 30)).rejects.toThrow('HTTP 500')
  })

  it('한 해씩 순서대로 살피고 필요한 만큼만 호출한다', async () => {
    const calls: number[] = []
    const hasData = async (year: number): Promise<boolean> => {
      calls.push(year)
      return year >= 1920 && year <= 2030
    }
    await findSupportedRange(hasData, table, 5)
    expect(calls).toEqual([1920, 2028, 1919, 2029, 2030, 2031])
  })
})
