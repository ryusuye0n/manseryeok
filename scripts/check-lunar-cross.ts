// 음력 변환(solarToLunar)을 독립 구현과 하루씩 비교한다.
//
//   npm run build
//   npm run check:lunar-cross
//   npm run check:lunar-cross -- --from 2051 --to 2148
//
// 독립 구현은 astronomy-engine(devDependency)의 새달과 태양 황경으로 음력 규칙(동지가 든 달 = 11월,
// 중기가 없는 달 = 윤달)을 따로 만든 것이다. 새달과 태양 황경은 이 저장소의 계산과 별개로 구현된 것이다.
// 기준 자료가 아니라 구현 오류를 잡는 확인이다. 두 쪽이 같은 규칙 해석을 쓰므로 규칙 자체가 맞다는 증명은 아니다.
// 확인하는 것:
//   1. 새달 시각 차이와 중기 시각 차이
//   2. 한국 표준시(UTC+9) 날짜의 일 단위 비교. 우리가 uncertain으로 표시하지 않은 날의 불일치는 실패다.
// 종료 코드: 0 = uncertain 밖의 불일치 없음, 1 = 있음, 2 = 인자나 계산 오류.

import { registerHooks } from 'node:module'
import * as Astronomy from 'astronomy-engine'
import type { LunarConversion, LunarDate, SolarDate } from '../src/index.ts'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
})

interface SolarTermRow {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

const { solarToLunar, getSolarTerms, LUNAR_YEARS } = (await import(
  new URL('../dist/index.js', import.meta.url).href
)) as {
  solarToLunar: (solar: SolarDate) => LunarConversion<LunarDate>
  getSolarTerms: (year: number) => SolarTermRow[]
  LUNAR_YEARS: { first: number; last: number }
}
const { newMoonIndexNear, newMoonUnixMs } = (await import(
  new URL('../src/new-moon.ts', import.meta.url).href
)) as {
  newMoonIndexNear: (unixMs: number) => number
  newMoonUnixMs: (k: number) => number
}

const MS_PER_DAY = 86_400_000
const KST_OFFSET_MS = 9 * 3_600_000

const kstDay = (unixMs: number): number => Math.floor((unixMs + KST_OFFSET_MS) / MS_PER_DAY)
const dateText = (dayIndex: number): string =>
  new Date(dayIndex * MS_PER_DAY).toISOString().slice(0, 10)

function parseArgs(args: readonly string[]): { from: number; to: number } {
  const options = { from: LUNAR_YEARS.first, to: LUNAR_YEARS.last }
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
    options.from > options.to ||
    options.from < LUNAR_YEARS.first ||
    options.to > LUNAR_YEARS.last
  ) {
    throw new Error(
      `--from과 --to는 ${LUNAR_YEARS.first} 이상 ${LUNAR_YEARS.last} 이하이고 from <= to인 정수여야 한다`,
    )
  }
  return options
}

interface IndependentMonth {
  start: number
  month: number
  leap: boolean
  year: number
}

// 새달(삭)과 중기를 astronomy-engine으로 구해 월 단위 달력을 만든다.
function buildMonths(from: number, to: number): { months: IndependentMonth[]; moons: number[] } {
  const begin = new Date(Date.UTC(from - 1, 9, 1))
  const end = new Date(Date.UTC(to + 2, 2, 1))

  const moons: number[] = []
  let cursor = begin
  while (cursor < end) {
    const found = Astronomy.SearchMoonPhase(0, cursor, 40)
    if (found === null) throw new Error('새달을 찾지 못했다')
    moons.push(found.date.getTime())
    cursor = new Date(found.date.getTime() + 20 * MS_PER_DAY)
  }

  // 중기: 황경이 30도의 배수가 되는 순간
  const majorTerms: { day: number; longitude: number }[] = []
  for (let year = from - 1; year <= to + 2; year++) {
    for (let longitude = 0; longitude < 360; longitude += 30) {
      const found = Astronomy.SearchSunLongitude(longitude, new Date(Date.UTC(year, 0, 1)), 366)
      if (found === null) continue
      if (found.date.getUTCFullYear() !== year) continue
      majorTerms.push({ day: kstDay(found.date.getTime()), longitude })
    }
  }
  majorTerms.sort((a, b) => a.day - b.day)

  // 각 달의 시작일과 안에 든 중기
  const spans: { start: number; end: number; terms: number[] }[] = []
  for (let index = 0; index + 1 < moons.length; index++) {
    const start = kstDay(moons[index] as number)
    const end = kstDay(moons[index + 1] as number)
    spans.push({
      start,
      end,
      terms: majorTerms
        .filter((item) => item.day >= start && item.day < end)
        .map((item) => item.longitude),
    })
  }

  // 동지가 든 달이 11월이고, 11월에서 다음 11월 사이가 13달이면 중기가 없는 첫 달이 윤달이다.
  // 한 달에 중기가 둘 들어가는 경우가 있어서 중기의 절기로 달 번호를 정하지 않고 11월부터 차례로 센다.
  const anchors = spans.flatMap((span, index) => (span.terms.includes(270) ? [index] : []))
  const months: IndependentMonth[] = []
  let year = 0
  for (let k = 0; k + 1 < anchors.length; k++) {
    const a = anchors[k] as number
    const b = anchors[k + 1] as number
    const thirteen = b - a === 13
    let leapIndex = -1
    if (thirteen) {
      leapIndex = spans.findIndex(
        (span, index) => index > a && index < b && span.terms.length === 0,
      )
      if (leapIndex < 0)
        throw new Error(`13달인데 중기 없는 달이 없다: ${dateText(spans[a]?.start ?? 0)}`)
    } else if (b - a !== 12) {
      throw new Error(`11월 사이가 ${b - a}달이다: ${dateText(spans[a]?.start ?? 0)}`)
    }
    let number = 11
    for (let index = a; index < b; index++) {
      const span = spans[index] as { start: number }
      let leap = false
      if (index > a) {
        if (index === leapIndex) leap = true
        else number = (number % 12) + 1
      }
      if (number === 1 && !leap) year = new Date(span.start * MS_PER_DAY).getUTCFullYear()
      months.push({ start: span.start, month: number, leap, year })
    }
  }
  return { months, moons }
}

function compareEventTimes(
  moons: number[],
  from: number,
  to: number,
): { moonMax: number; moonCount: number; termMax: number; termOver: number; termCount: number } {
  let moonMax = 0
  let moonCount = 0
  for (const independent of moons) {
    if (independent < Date.UTC(from, 0, 1) || independent > Date.UTC(to, 11, 31)) continue
    const ours = newMoonUnixMs(newMoonIndexNear(independent))
    moonMax = Math.max(moonMax, Math.abs(ours - independent) / 1000)
    moonCount++
  }

  let termMax = 0
  let termOver = 0
  let termCount = 0
  for (let year = from; year <= to; year++) {
    getSolarTerms(year).forEach((term, index) => {
      if (index % 2 === 0) return
      const longitude = (300 + 30 * ((index - 1) / 2)) % 360
      const found = Astronomy.SearchSunLongitude(longitude, new Date(Date.UTC(year, 0, 1)), 366)
      if (found === null || found.date.getUTCFullYear() !== year) return
      const ours =
        Date.UTC(term.year, term.month - 1, term.day, term.hour, term.minute) - KST_OFFSET_MS
      const difference = Math.abs(Math.floor(found.date.getTime() / 60_000) - ours / 60_000)
      termMax = Math.max(termMax, difference)
      if (difference > 1) termOver++
      termCount++
    })
  }
  return { moonMax, moonCount, termMax, termOver, termCount }
}

function main(): number {
  let range: { from: number; to: number }
  try {
    range = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 2
  }
  const { from, to } = range

  let built: ReturnType<typeof buildMonths>
  try {
    built = buildMonths(from, to)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 2
  }
  const { months, moons } = built
  const times = compareEventTimes(moons, from, to)
  console.log(
    `새달 ${times.moonCount}개: 우리 계산과 독립 계산의 시각 차이 최대 ${times.moonMax.toFixed(1)}초`,
  )
  console.log(
    `중기 ${times.termCount}개: 분 단위 차이 최대 ${times.termMax}분, 1분을 넘는 것 ${times.termOver}개`,
  )

  let monthIndex = 0
  let compared = 0
  let uncertain = 0
  let uncertainMismatch = 0
  const failures: string[] = []
  const first = Math.floor(Date.UTC(from, 0, 1) / MS_PER_DAY)
  const last = Math.floor(Date.UTC(to, 11, 31) / MS_PER_DAY)
  for (let dayIndex = first; dayIndex <= last; dayIndex++) {
    while (
      monthIndex + 1 < months.length &&
      (months[monthIndex + 1] as IndependentMonth).start <= dayIndex
    ) {
      monthIndex++
    }
    const independent = months[monthIndex] as IndependentMonth
    if (independent.start > dayIndex) continue
    const solar = new Date(dayIndex * MS_PER_DAY)
    let result: LunarConversion<LunarDate>
    try {
      result = solarToLunar({
        year: solar.getUTCFullYear(),
        month: solar.getUTCMonth() + 1,
        day: solar.getUTCDate(),
      })
    } catch (error) {
      if (error instanceof RangeError) continue
      throw error
    }
    compared++
    if (result.uncertain) uncertain++
    const ours = result.date
    const day = dayIndex - independent.start + 1
    if (
      ours.year === independent.year &&
      ours.month === independent.month &&
      ours.leap === independent.leap &&
      ours.day === day
    ) {
      continue
    }
    if (result.uncertain) {
      uncertainMismatch++
      continue
    }
    failures.push(
      `${dateText(dayIndex)} 독립 ${independent.year}/${independent.month}${independent.leap ? '윤' : ''}/${day}, 우리 ${ours.year}/${ours.month}${ours.leap ? '윤' : ''}/${ours.day}`,
    )
  }

  console.log(`${from}~${to}년 ${compared}일 비교 (우리가 uncertain으로 표시 ${uncertain}일)`)
  console.log(
    `uncertain인 날의 불일치 ${uncertainMismatch}일 (경고가 붙는 날이라 실패로 보지 않음)`,
  )
  console.log(`uncertain이 아닌 날의 불일치 ${failures.length}일`)
  for (const line of failures.slice(0, 20)) console.log(`- ${line}`)
  return failures.length === 0 ? 0 : 1
}

process.exitCode = main()
