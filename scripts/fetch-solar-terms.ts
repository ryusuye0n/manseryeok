// 한국천문연구원 24절기 API에서 표를 받아 src/data/solar-terms.generated.ts를 만든다.
//
//   npm run fetch:solar-terms
//   npm run fetch:solar-terms -- --from 1920 --to 2035 --out src/data/solar-terms.generated.ts
//
// 인자 없이 실행하면 지금 저장소에 있는 표와 같은 범위로 다시 만든다. 범위를 바꿀 때만 --from, --to, --out을 쓴다.
// 인증키는 .env의 KASI_SERVICE_KEY에서만 읽고, 화면에 출력하지 않으며 저장소에도 올리지 않는다.
// 검증을 통과하지 못한 연도가 하나라도 있으면 파일을 쓰지 않는다.

import { writeFileSync } from 'node:fs'
import { SOLAR_TERM_DATA } from '../src/data/solar-terms.generated.ts'
import { createKasiClient } from './kasi-api.ts'
import { formatDataFile, toYearRow } from './solar-term-data.ts'

const DEFAULT_OUT = 'src/data/solar-terms.generated.ts'

// 기본 범위는 지금 표의 처음과 끝 연도다. 표를 늘린 뒤에도 인자 없이 실행하면 표가 줄지 않는다.
const tableYears = Object.keys(SOLAR_TERM_DATA).map(Number)
const TABLE = { first: Math.min(...tableYears), last: Math.max(...tableYears) }

function parseArgs(args: readonly string[]): { from: number; to: number; out: string } {
  const options = { from: TABLE.first, to: TABLE.last, out: DEFAULT_OUT }
  let outGiven = false
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    const value = args[++index]
    if (value === undefined) throw new Error(`${arg}에 값이 필요하다`)
    if (arg === '--from') options.from = Number(value)
    else if (arg === '--to') options.to = Number(value)
    else if (arg === '--out') {
      options.out = value
      outGiven = true
    } else throw new Error(`알 수 없는 인자: ${arg}`)
  }
  if (
    !Number.isInteger(options.from) ||
    !Number.isInteger(options.to) ||
    options.from > options.to
  ) {
    throw new Error('--from과 --to는 from <= to인 정수여야 한다')
  }
  if (!outGiven && (options.from !== TABLE.first || options.to !== TABLE.last)) {
    throw new Error(
      `지금 표(${TABLE.first}~${TABLE.last}년)와 다른 범위는 --out을 꼭 지정한다. 기본 파일에 일부만 쓰면 나머지가 사라진다`,
    )
  }
  return options
}

let client: ReturnType<typeof createKasiClient>
try {
  client = createKasiClient(process.env.KASI_SERVICE_KEY)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(2)
}

const { from, to, out } = parseArgs(process.argv.slice(2))
const rows = new Map<number, string[]>()
const problems: string[] = []
const adjusted: string[] = []

for (let year = from; year <= to; year++) {
  const result = toYearRow(year, await client.fetchYear(year))
  problems.push(...result.problems)
  adjusted.push(...result.adjusted)
  rows.set(year, result.terms)
  await new Promise((resolve) => setTimeout(resolve, 60))
}

if (problems.length > 0) {
  console.error(`검증에 실패했다. 파일을 쓰지 않는다. (${problems.length}건)`)
  for (const problem of problems.slice(0, 20)) console.error(`- ${client.mask(problem)}`)
  // 네트워크 연결이 정리되는 중에 process.exit()로 끝내면 Windows에서 비정상 종료 메시지가 나온다
  process.exitCode = 1
} else {
  writeFileSync(out, formatDataFile(rows, adjusted))
  console.log(`${rows.size}개 연도(${from}~${to}), 절기 ${rows.size * 24}개를 ${out}에 썼다`)
}
