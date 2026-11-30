// 한국천문연구원 24절기 API가 지원하는 연도 범위가 저장소의 절기 표 범위와 같은지 확인한다.
//
//   npm run check:solar-term-range
//
// 종료 코드: 0 = 범위가 같다, 3 = API가 더 넓다(표를 늘릴 수 있다), 4 = API가 줄었다, 2 = 키나 호출 오류.
// 인증키는 .env의 KASI_SERVICE_KEY에서만 읽고 화면에 출력하지 않는다.

import { SOLAR_TERM_DATA } from '../src/data/solar-terms.generated.ts'
import { findSupportedRange } from './solar-term-range.ts'

const ENDPOINT =
  'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/get24DivisionsInfo'
// 표의 앞뒤로 이만큼 바깥 연도까지 살핀다
const SPREAD = 30

const rawKey = process.env.KASI_SERVICE_KEY?.trim()
if (rawKey === undefined || rawKey === '') {
  console.error('KASI_SERVICE_KEY가 없다. .env에 적고 `npm run check:solar-term-range`로 실행한다.')
  process.exit(2)
}
const key = rawKey.includes('%') ? decodeURIComponent(rawKey) : rawKey
const mask = (text: string): string =>
  text
    .replaceAll(encodeURIComponent(key), '[키]')
    .replaceAll(key, '[키]')
    .replaceAll(rawKey, '[키]')

async function hasData(year: number): Promise<boolean> {
  const url = `${ENDPOINT}?solYear=${year}&numOfRows=50&_type=json&ServiceKey=${encodeURIComponent(key)}`
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${year}년 조회에 실패했다: HTTP ${response.status}`)
  const text = await response.text()
  if (text.trimStart().startsWith('<')) {
    throw new Error(`${year}년 조회가 거부됐다: ${mask(text).slice(0, 120)}`)
  }
  const json = JSON.parse(text) as {
    response?: { header?: { resultCode?: string }; body?: { items?: { item?: unknown } | '' } }
  }
  if (json.response?.header?.resultCode !== '00') {
    throw new Error(`${year}년 결과코드: ${json.response?.header?.resultCode}`)
  }
  const items = json.response?.body?.items
  return items !== '' && items !== undefined && items.item !== undefined
}

const years = Object.keys(SOLAR_TERM_DATA).map(Number)
const table = { first: Math.min(...years), last: Math.max(...years) }

try {
  const result = await findSupportedRange(hasData, table, SPREAD)
  console.log(`표: ${table.first}~${table.last}년`)
  if (result.api === null) {
    console.log('API: 표의 처음이나 끝 연도에 자료가 없다 (API가 줄었다)')
    process.exit(4)
  }
  console.log(`API: ${result.api.first}~${result.api.last}년 (표 바깥 ${SPREAD}년까지 확인)`)
  if (result.status === 'same') {
    console.log('범위가 같다. 표를 늘릴 필요가 없다.')
    process.exit(0)
  }
  console.log(
    `API가 더 넓다. \`npm run fetch:solar-terms -- --from ${result.api.first} --to ${result.api.last} --out src/data/solar-terms.generated.ts\`로 표를 늘릴 수 있다. 절차는 CLAUDE.md의 "절기 표 갱신 절차"를 본다.`,
  )
  process.exit(3)
} catch (error) {
  console.error(mask(error instanceof Error ? error.message : String(error)))
  process.exit(2)
}
