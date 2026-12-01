// 한국천문연구원 특일 정보 API(24절기)를 부르는 공용 코드. 표를 만드는 스크립트와 범위를 확인하는 스크립트가 함께 쓴다.
//
// 인증키는 환경 변수(.env의 KASI_SERVICE_KEY)에서만 읽고, 오류 메시지에 키가 섞이면 가린다.
// 5xx, 429, 시간 초과는 1초 간격으로 3번까지 다시 시도하고, 인증이나 요청 오류는 다시 해도 같아서 바로 실패시킨다.

import type { ApiItem } from './solar-term-data.ts'

export const ENDPOINT =
  'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/get24DivisionsInfo'

const MAX_ATTEMPTS = 3

export interface KasiClient {
  // 문자열에서 인증키를 지운다
  mask: (text: string) => string
  // 한 해의 절기 항목. 자료가 없는 해는 빈 배열이다.
  fetchYear: (year: number) => Promise<ApiItem[]>
}

export interface KasiClientOptions {
  fetch?: typeof fetch
  sleep?: (milliseconds: number) => Promise<void>
}

// 다시 해도 같은 결과가 나오는 오류라서 재시도하지 않는다.
class FatalError extends Error {}

const xmlTag = (xml: string, tag: string): string =>
  new RegExp(`<${tag}>(.*?)</${tag}>`, 's').exec(xml)?.[1] ?? '알 수 없음'

export function createKasiClient(
  rawKey: string | undefined,
  options: KasiClientOptions = {},
): KasiClient {
  const trimmed = rawKey?.trim()
  if (trimmed === undefined || trimmed === '') {
    throw new Error('KASI_SERVICE_KEY가 없다. .env에 적고 다시 실행한다.')
  }
  const request = options.fetch ?? fetch
  const sleep =
    options.sleep ?? ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)))
  // Encoding 키든 Decoding 키든 받아서 한 번만 인코딩해 쓴다.
  const key = trimmed.includes('%') ? decodeURIComponent(trimmed) : trimmed
  const mask = (text: string): string =>
    text
      .replaceAll(encodeURIComponent(key), '[키]')
      .replaceAll(key, '[키]')
      .replaceAll(trimmed, '[키]')

  async function fetchYear(year: number): Promise<ApiItem[]> {
    const url = `${ENDPOINT}?solYear=${year}&numOfRows=50&_type=json&ServiceKey=${encodeURIComponent(key)}`
    let lastError = ''
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await request(url, { signal: AbortSignal.timeout(20_000) })
        if (!response.ok) {
          const retryable = response.status >= 500 || response.status === 429
          throw retryable
            ? new Error(`HTTP ${response.status}`)
            : new FatalError(`HTTP ${response.status}: 인증키나 요청을 확인한다`)
        }
        const text = await response.text()
        if (text.trimStart().startsWith('<')) {
          const reason = xmlTag(text, 'returnAuthMsg')
          const code = xmlTag(text, 'returnReasonCode')
          throw new FatalError(`인증키나 요청이 거부됐다: ${reason} (코드 ${code})`)
        }
        const json = JSON.parse(text) as {
          response?: {
            header?: { resultCode?: string; resultMsg?: string }
            body?: { items?: { item?: ApiItem | ApiItem[] } | '' }
          }
        }
        const header = json.response?.header
        if (header?.resultCode !== '00') {
          throw new FatalError(`결과코드 ${header?.resultCode}: ${header?.resultMsg}`)
        }
        const items = json.response?.body?.items
        const item = items === '' || items === undefined ? undefined : items.item
        return Array.isArray(item) ? item : item === undefined ? [] : [item]
      } catch (error) {
        lastError = mask(error instanceof Error ? error.message : String(error))
        if (error instanceof FatalError) throw new Error(`${year}년 조회에 실패했다: ${lastError}`)
        if (attempt < MAX_ATTEMPTS) await sleep(1000)
      }
    }
    throw new Error(`${year}년 조회에 ${MAX_ATTEMPTS}번 실패했다: ${lastError}`)
  }

  return { mask, fetchYear }
}
