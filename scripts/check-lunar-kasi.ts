// 음력 변환(solarToLunar)을 한국천문연구원 음양력 정보 API와 하루씩 비교한다.
//
//   npm run build
//   npm run check:lunar
//   npm run check:lunar -- --from 1950 --to 1960
//
// 빌드한 dist를 쓴다. 인자 없이 실행하면 1912~2050년을 비교한다(API는 2050년까지 지원한다).
// 종료 코드: 0 = 불일치 없음, 1 = 불일치 있음, 2 = 키나 호출 오류.
// 인증키는 .env의 KASI_SERVICE_KEY에서만 읽고 화면에 출력하지 않는다.

import type { LunarConversion, LunarDate, SolarDate } from '../src/index.ts'

const ENDPOINT = 'https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService/getLunCalInfo'
const MAX_ATTEMPTS = 3

interface KasiDay {
  solar: SolarDate
  lunar: LunarDate
}

const distUrl = new URL('../dist/index.js', import.meta.url).href
const { solarToLunar } = (await import(distUrl)) as {
  solarToLunar: (solar: SolarDate) => LunarConversion<LunarDate>
}

function parseArgs(args: readonly string[]): { from: number; to: number } {
  const options = { from: 1912, to: 2050 }
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    const value = args[++index]
    if (value === undefined) throw new Error(`${arg}에 값이 필요하다`)
    if (arg === '--from') options.from = Number(value)
    else if (arg === '--to') options.to = Number(value)
    else throw new Error(`알 수 없는 인자: ${arg}`)
  }
  if (
    !Number.isInteger(options.from) ||
    !Number.isInteger(options.to) ||
    options.from > options.to
  ) {
    throw new Error('--from과 --to는 from <= to인 정수여야 한다')
  }
  return options
}

const rawKey = process.env.KASI_SERVICE_KEY?.trim()
if (rawKey === undefined || rawKey === '') {
  console.error('KASI_SERVICE_KEY가 없다. .env에 적고 다시 실행한다.')
  process.exit(2)
}
const key = rawKey.includes('%') ? decodeURIComponent(rawKey) : rawKey
const mask = (text: string): string =>
  text
    .replaceAll(encodeURIComponent(key), '[키]')
    .replaceAll(key, '[키]')
    .replaceAll(rawKey, '[키]')

const tag = (xml: string, name: string): string =>
  new RegExp(`<${name}>(.*?)</${name}>`, 's').exec(xml)?.[1] ?? ''

async function fetchMonth(year: number, month: number): Promise<KasiDay[]> {
  const url = `${ENDPOINT}?solYear=${year}&solMonth=${String(month).padStart(2, '0')}&numOfRows=40&ServiceKey=${encodeURIComponent(key)}`
  let lastError = ''
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
      const text = await response.text()
      if (!response.ok || !text.includes('<resultCode>00</resultCode>')) {
        throw new Error(`HTTP ${response.status} ${tag(text, 'resultMsg') || tag(text, 'errMsg')}`)
      }
      return [...text.matchAll(/<item>(.*?)<\/item>/gs)].map((match) => {
        const item = match[1] ?? ''
        return {
          solar: {
            year: Number(tag(item, 'solYear')),
            month: Number(tag(item, 'solMonth')),
            day: Number(tag(item, 'solDay')),
          },
          lunar: {
            year: Number(tag(item, 'lunYear')),
            month: Number(tag(item, 'lunMonth')),
            day: Number(tag(item, 'lunDay')),
            leap: tag(item, 'lunLeapmonth') === '윤',
          },
        }
      })
    } catch (error) {
      lastError = mask(error instanceof Error ? error.message : String(error))
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
  throw new Error(`${year}-${month} 호출에 실패했다: ${lastError}`)
}

async function main(): Promise<number> {
  const { from, to } = parseArgs(process.argv.slice(2))
  let compared = 0
  let skipped = 0
  let uncertain = 0
  const mismatches: string[] = []
  try {
    for (let year = from; year <= to; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const day of await fetchMonth(year, month)) {
          let ours: LunarConversion<LunarDate>
          try {
            ours = solarToLunar(day.solar)
          } catch (error) {
            if (!(error instanceof RangeError)) throw error
            skipped++
            continue
          }
          compared++
          if (ours.uncertain) uncertain++
          const a = ours.date
          const b = day.lunar
          if (a.year !== b.year || a.month !== b.month || a.day !== b.day || a.leap !== b.leap) {
            const solar = `${day.solar.year}-${day.solar.month}-${day.solar.day}`
            mismatches.push(
              `${solar} 한국천문연구원 ${b.year}/${b.month}/${b.day}${b.leap ? '윤' : ''}, 우리 ${a.year}/${a.month}/${a.day}${a.leap ? '윤' : ''} (uncertain ${ours.uncertain})`,
            )
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
    }
  } catch (error) {
    console.error(mask(error instanceof Error ? error.message : String(error)))
    return 2
  }
  console.log(
    `${from}~${to}년 ${compared}일 비교 (변환 범위 밖이라 건너뜀 ${skipped}일, 우리가 uncertain으로 표시 ${uncertain}일)`,
  )
  console.log(`불일치 ${mismatches.length}건`)
  for (const line of mismatches.slice(0, 20)) console.log(`- ${line}`)
  return mismatches.length === 0 ? 0 : 1
}

process.exitCode = await main()
