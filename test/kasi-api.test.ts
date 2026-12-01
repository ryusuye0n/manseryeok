import { describe, expect, it, vi } from 'vitest'
import { createKasiClient, ENDPOINT } from '../scripts/kasi-api'

const item = (name: string): Record<string, unknown> => ({
  dateName: name,
  locdate: 20240204,
  kst: '1727',
})

const ok = (items: unknown): Response =>
  new Response(JSON.stringify({ response: { header: { resultCode: '00' }, body: { items } } }), {
    status: 200,
  })

const noSleep = async (): Promise<void> => undefined

// 주어진 응답을 차례로 돌려주는 가짜 fetch
const sequence = (...responses: (Response | Error)[]): ReturnType<typeof vi.fn> => {
  const queue = [...responses]
  return vi.fn(async () => {
    const next = queue.shift()
    if (next === undefined) throw new Error('응답이 모자란다')
    if (next instanceof Error) throw next
    return next
  })
}

const clientWith = (
  fetchMock: ReturnType<typeof vi.fn>,
  sleep: (ms: number) => Promise<void> = noSleep,
  key = 'SECRETKEY123',
): ReturnType<typeof createKasiClient> =>
  createKasiClient(key, { fetch: fetchMock as unknown as typeof fetch, sleep })

describe('createKasiClient: 키', () => {
  it.each([undefined, '', '   '])('키가 %j이면 오류다', (key) => {
    expect(() => createKasiClient(key)).toThrow('KASI_SERVICE_KEY')
  })

  it('요청 주소에 연도와 인코딩한 키가 들어간다', async () => {
    const fetchMock = sequence(ok({ item: [item('입춘')] }))
    await clientWith(fetchMock, noSleep, 'a+b/c=').fetchYear(2024)
    const url = String(fetchMock.mock.calls[0]?.[0])
    expect(url.startsWith(ENDPOINT)).toBe(true)
    expect(url).toContain('solYear=2024')
    expect(url).toContain('_type=json')
    expect(url).toContain(`ServiceKey=${encodeURIComponent('a+b/c=')}`)
  })

  it('이미 인코딩된 키(%가 있는 키)는 한 번 풀어서 다시 인코딩한다', async () => {
    const fetchMock = sequence(ok({ item: [item('입춘')] }))
    await clientWith(fetchMock, noSleep, 'a%2Bb%2Fc%3D').fetchYear(2024)
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      `ServiceKey=${encodeURIComponent('a+b/c=')}`,
    )
  })
})

describe('createKasiClient: 응답 읽기', () => {
  it('항목이 여러 개면 배열 그대로 돌려준다', async () => {
    const items = await clientWith(sequence(ok({ item: [item('소한'), item('대한')] }))).fetchYear(
      2024,
    )
    expect(items.map((value) => value.dateName)).toEqual(['소한', '대한'])
  })

  it('항목이 하나면 배열로 감싼다', async () => {
    const items = await clientWith(sequence(ok({ item: item('입춘') }))).fetchYear(2024)
    expect(items).toHaveLength(1)
  })

  it.each([[''], [undefined], [{}]])('자료가 없는 해(items가 %j)는 빈 배열이다', async (items) => {
    expect(await clientWith(sequence(ok(items))).fetchYear(2100)).toEqual([])
  })
})

describe('createKasiClient: 재시도', () => {
  it('서버 오류(5xx)는 1초 간격으로 다시 시도해서 성공하면 돌려준다', async () => {
    const sleep = vi.fn(noSleep)
    const fetchMock = sequence(
      new Response('', { status: 500 }),
      new Response('', { status: 503 }),
      ok({ item: [item('입춘')] }),
    )
    const items = await clientWith(fetchMock, sleep).fetchYear(2024)
    expect(items).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(sleep.mock.calls).toEqual([[1000], [1000]])
  })

  it('429와 네트워크 오류도 다시 시도한다', async () => {
    const fetchMock = sequence(
      new Response('', { status: 429 }),
      new Error('network down'),
      ok({ item: [item('입춘')] }),
    )
    expect(await clientWith(fetchMock).fetchYear(2024)).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('3번 모두 실패하면 마지막 오류와 함께 실패한다 (마지막 시도 뒤에는 기다리지 않는다)', async () => {
    const sleep = vi.fn(noSleep)
    const fetchMock = sequence(
      new Response('', { status: 500 }),
      new Response('', { status: 500 }),
      new Response('', { status: 502 }),
    )
    await expect(clientWith(fetchMock, sleep).fetchYear(2024)).rejects.toThrow(
      '2024년 조회에 3번 실패했다: HTTP 502',
    )
    expect(sleep).toHaveBeenCalledTimes(2)
  })

  it('인증이나 요청 오류(4xx)는 다시 시도하지 않고 바로 실패한다', async () => {
    const fetchMock = sequence(new Response('', { status: 403 }))
    await expect(clientWith(fetchMock).fetchYear(2024)).rejects.toThrow(
      '2024년 조회에 실패했다: HTTP 403',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('XML 거부 응답은 다시 시도하지 않고 오류 메시지와 코드를 보여 준다', async () => {
    const xml =
      '<OpenAPI_ServiceResponse><cmmMsgHeader><returnAuthMsg>등록되지 않은 서비스키</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>'
    const fetchMock = sequence(new Response(xml, { status: 200 }))
    const error = await clientWith(fetchMock)
      .fetchYear(2024)
      .catch((caught: Error) => caught)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(error)).toContain('등록되지 않은 서비스키')
    expect(String(error)).toContain('코드 30')
  })

  it('결과코드가 00이 아니면 다시 시도하지 않고 실패한다', async () => {
    const body = JSON.stringify({ response: { header: { resultCode: '99', resultMsg: '오류' } } })
    const fetchMock = sequence(new Response(body, { status: 200 }))
    await expect(clientWith(fetchMock).fetchYear(2024)).rejects.toThrow('결과코드 99: 오류')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('createKasiClient: 키 가리기', () => {
  it('mask는 키와 인코딩한 키를 모두 지운다', () => {
    const client = clientWith(sequence(), noSleep, 'a+b/c=')
    expect(client.mask(`x a+b/c= y ${encodeURIComponent('a+b/c=')} z`)).toBe('x [키] y [키] z')
  })

  it('소문자 16진수로 적은 키(%2b)도 원래 적은 모양 그대로 지운다 (다시 인코딩하면 %2B로 달라진다)', () => {
    const client = clientWith(sequence(), noSleep, 'a%2bb%2fc')
    expect(client.mask('key=a%2bb%2fc')).toBe('key=[키]')
    expect(client.mask('key=a+b/c')).toBe('key=[키]')
  })

  it('오류 메시지에 키가 섞여 있어도 지운다', async () => {
    const fetchMock = sequence(
      new Error('연결 실패: ServiceKey=SECRETKEY123'),
      new Error('연결 실패: ServiceKey=SECRETKEY123'),
      new Error('연결 실패: ServiceKey=SECRETKEY123'),
    )
    const error = await clientWith(fetchMock)
      .fetchYear(2024)
      .catch((caught: Error) => caught)
    expect(String(error)).toContain('[키]')
    expect(String(error)).not.toContain('SECRETKEY123')
  })
})
