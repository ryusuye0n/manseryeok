// 한국천문연구원 24절기 API가 지원하는 연도 범위가 저장소의 절기 표 범위와 같은지 확인한다.
//
//   npm run check:solar-term-range
//
// 종료 코드: 0 = 범위가 같다, 3 = API가 더 넓다(표를 늘릴 수 있다), 4 = API가 줄었다, 2 = 키나 호출 오류.
// 인증키는 .env의 KASI_SERVICE_KEY에서만 읽고 화면에 출력하지 않는다.

import { SOLAR_TERM_DATA } from '../src/data/solar-terms.generated.ts'
import { createKasiClient } from './kasi-api.ts'
import { findSupportedRange } from './solar-term-range.ts'

// 표의 앞뒤로 이만큼 바깥 연도까지 살핀다
const SPREAD = 30

let client: ReturnType<typeof createKasiClient>
try {
  client = createKasiClient(process.env.KASI_SERVICE_KEY)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(2)
}

// 재시도와 오류 메시지는 표를 만드는 스크립트와 같은 공용 코드를 쓴다
const hasData = async (year: number): Promise<boolean> => (await client.fetchYear(year)).length > 0

const years = Object.keys(SOLAR_TERM_DATA).map(Number)
const table = { first: Math.min(...years), last: Math.max(...years) }

// 네트워크 연결이 정리되는 중에 process.exit()로 끝내면 Windows에서 비정상 종료 메시지가 나와서,
// 종료 코드만 정하고 프로그램이 스스로 끝나게 한다.
async function main(): Promise<number> {
  try {
    const result = await findSupportedRange(hasData, table, SPREAD)
    console.log(`표: ${table.first}~${table.last}년`)
    if (result.api === null) {
      console.log('API: 표의 처음이나 끝 연도에 자료가 없다 (API가 줄었다)')
      return 4
    }
    console.log(`API: ${result.api.first}~${result.api.last}년 (표 바깥 ${SPREAD}년까지 확인)`)
    if (result.status === 'same') {
      console.log('범위가 같다. 표를 늘릴 필요가 없다.')
      return 0
    }
    console.log(
      `API가 더 넓다. \`npm run fetch:solar-terms -- --from ${result.api.first} --to ${result.api.last} --out src/data/solar-terms.generated.ts\`로 표를 늘릴 수 있다. 절차는 CLAUDE.md의 "절기 표 갱신 절차"를 본다.`,
    )
    return 3
  } catch (error) {
    console.error(client.mask(error instanceof Error ? error.message : String(error)))
    return 2
  }
}

process.exitCode = await main()
