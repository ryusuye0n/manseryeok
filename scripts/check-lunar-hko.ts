// 음력 변환(solarToLunar)을 홍콩천문대 음양력 표와 하루씩 비교한다.
//
//   npm run build
//   npm run check:lunar-hko
//   npm run check:lunar-hko -- --from 2051 --to 2100
//
// 홍콩천문대 표는 1901~2100년이고 날짜 기준이 중국 표준시(UTC+8)다. 우리는 한국 표준시(UTC+9)라서
// 새달이 한국 시각 00:00~01:00에 들면 한 달의 시작일이 하루 다르다. 그래서 두 가지를 확인한다.
//   1. 새달 시각을 UTC+8로 읽은 날짜가 표의 월 시작일과 모두 같은가 (새달 계산이 맞는지 확인)
//   2. 일 단위 불일치가 모두 월 시작일 차이(UTC+8과 UTC+9의 차이)로 설명되는가
// 월 시작일이 같은데 월 이름이나 윤달만 다른 날은 따로 모아 보여 준다.
// 새달 시각은 src에서 직접 읽고, 변환 결과는 빌드한 dist에서 읽는다.
// 종료 코드: 0 = 모두 설명됨, 1 = 설명되지 않는 불일치 있음, 2 = 인자나 내려받기 오류.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { LunarConversion, LunarDate, SolarDate } from '../src/index.ts'

// src는 확장자 없는 import를 쓴다. Node가 읽도록 .ts를 붙여 준다.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
})

const { solarToLunar } = (await import(new URL('../dist/index.js', import.meta.url).href)) as {
  solarToLunar: (solar: SolarDate) => LunarConversion<LunarDate>
}
const { newMoonIndexNear, newMoonUnixMs } = (await import(
  new URL('../src/new-moon.ts', import.meta.url).href
)) as {
  newMoonIndexNear: (unixMs: number) => number
  newMoonUnixMs: (k: number) => number
}

const MS_PER_DAY = 86_400_000
const HOUR_MS = 3_600_000
const CACHE_DIR = join(tmpdir(), 'hko-lunar')

interface HkoDay {
  dayIndex: number
  month: number
  day: number
  leap: boolean
}

function parseArgs(args: readonly string[]): { from: number; to: number } {
  const options = { from: 2051, to: 2100 }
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
    options.from < 1902 ||
    options.to > 2100
  ) {
    throw new Error('--from과 --to는 1902 이상 2100 이하이고 from <= to인 정수여야 한다')
  }
  return options
}

async function readYear(year: number): Promise<string> {
  mkdirSync(CACHE_DIR, { recursive: true })
  const file = join(CACHE_DIR, `${year}.txt`)
  if (!existsSync(file)) {
    const url = `https://www.hko.gov.hk/en/gts/time/calendar/text/files/T${year}e.txt`
    let lastError = ''
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        writeFileSync(file, await response.text())
        lastError = ''
        break
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error)
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
    if (lastError !== '') throw new Error(`${year}년 표를 받지 못했다: ${lastError}`)
  }
  return readFileSync(file, 'utf8')
}

// 표는 월 이름을 그 달의 1일에만 적고, 윤달은 앞 달과 같은 이름이 한 번 더 나온다.
function parseTable(text: string, state: { month: number; leap: boolean }): HkoDay[] {
  const days: HkoDay[] = []
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\d{4})\/(\d+)\/(\d+)\s+(.+?)\s{2,}/.exec(line)
    if (match === null) continue
    const dayIndex = Math.floor(
      Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / MS_PER_DAY,
    )
    const label = /^(\d+)(?:st|nd|rd|th) Lunar Month/.exec(match[4] ?? '')
    let day: number
    if (label !== null) {
      const month = Number(label[1])
      state.leap = month === state.month
      state.month = month
      day = 1
    } else {
      day = Number(match[4])
    }
    days.push({
      dayIndex,
      month: state.month,
      day,
      leap: state.leap,
    })
  }
  return days
}

const dayOf = (unixMs: number, offsetMs: number): number =>
  Math.floor((unixMs + offsetMs) / MS_PER_DAY)
const dateText = (dayIndex: number): string =>
  new Date(dayIndex * MS_PER_DAY).toISOString().slice(0, 10)

async function main(): Promise<number> {
  let range: { from: number; to: number }
  try {
    range = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 2
  }
  const { from, to } = range
  const hko: HkoDay[] = []
  const state = { month: 0, leap: false }
  try {
    // 첫 해 1월 1일은 앞 해의 달 중간이라 앞 해 표로 월 이름을 먼저 잡는다.
    parseTable(await readYear(from - 1), state)
    for (let year = from; year <= to; year++) hko.push(...parseTable(await readYear(year), state))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 2
  }

  const first = (hko[0] as HkoDay).dayIndex
  const last = (hko[hko.length - 1] as HkoDay).dayIndex

  // 1. 새달을 UTC+8로 읽은 월 시작일과 표의 월 시작일 비교
  const hkoStarts = new Set(hko.filter((day) => day.day === 1).map((day) => day.dayIndex))
  const starts8 = new Set<number>()
  const starts9 = new Set<number>()
  for (
    let k = newMoonIndexNear(first * MS_PER_DAY) - 1;
    k <= newMoonIndexNear(last * MS_PER_DAY) + 1;
    k++
  ) {
    const ms = newMoonUnixMs(k)
    for (const [offset, target] of [
      [8 * HOUR_MS, starts8],
      [9 * HOUR_MS, starts9],
    ] as const) {
      const index = dayOf(ms, offset)
      if (index >= first && index <= last) target.add(index)
    }
  }
  const startDiffs = [...hkoStarts].filter((day) => !starts8.has(day))
  const startDiffsReverse = [...starts8].filter((day) => !hkoStarts.has(day))
  const shiftedStarts = [...starts9].filter((day) => !starts8.has(day))

  // 2. 일 단위 비교
  let compared = 0
  let uncertain = 0
  let dayMismatch = 0
  let explainedByShift = 0
  const labelRuns: { text: string; last: number }[] = []
  const unexplained: string[] = []
  const startOf = (dayIndex: number, starts: Set<number>): number => {
    let cursor = dayIndex
    while (!starts.has(cursor) && cursor > first - 40) cursor--
    return cursor
  }
  let previousLabelMismatch = -2
  for (const day of hko) {
    const solar = new Date(day.dayIndex * MS_PER_DAY)
    const result = solarToLunar({
      year: solar.getUTCFullYear(),
      month: solar.getUTCMonth() + 1,
      day: solar.getUTCDate(),
    })
    compared++
    if (result.uncertain) uncertain++
    const ours = result.date
    if (ours.month === day.month && ours.day === day.day && ours.leap === day.leap) continue
    dayMismatch++
    const sameStart = startOf(day.dayIndex, starts9) === startOf(day.dayIndex, starts8)
    if (!sameStart) {
      explainedByShift++
    } else if (ours.day === day.day) {
      if (day.dayIndex !== previousLabelMismatch + 1) {
        labelRuns.push({
          text: `${dateText(day.dayIndex)}부터: 표 ${day.month}월${day.leap ? '(윤)' : ''}, 우리 ${ours.month}월${ours.leap ? '(윤)' : ''}`,
          last: day.dayIndex,
        })
      }
      const run = labelRuns[labelRuns.length - 1]
      if (run !== undefined) run.last = day.dayIndex
      previousLabelMismatch = day.dayIndex
    } else {
      unexplained.push(
        `${dateText(day.dayIndex)} 표 ${day.month}/${day.day}, 우리 ${ours.month}/${ours.day}`,
      )
    }
  }

  console.log(`${from}~${to}년 ${compared}일 비교 (우리가 uncertain으로 표시 ${uncertain}일)`)
  console.log(
    `월 시작일: 표 ${hkoStarts.size}개, 새달을 UTC+8로 읽으면 표와 다른 날 ${startDiffs.length + startDiffsReverse.length}개`,
  )
  console.log(
    `UTC+8과 UTC+9에서 월 시작일이 다른 새달 ${shiftedStarts.length}개 (한국 시각 00:00~01:00)`,
  )
  console.log(
    `일 단위 불일치 ${dayMismatch}일 = 월 시작일 차이로 설명 ${explainedByShift}일 + 월 이름만 다름 ${dayMismatch - explainedByShift - unexplained.length}일 + 설명 안 됨 ${unexplained.length}일`,
  )
  if (labelRuns.length > 0) {
    console.log('월 시작일은 같고 월 이름이나 윤달만 다른 구간 (윤달 위치 차이):')
    for (const run of labelRuns) console.log(`- ${run.text}`)
  }
  for (const line of unexplained.slice(0, 20)) console.log(`- 설명 안 됨: ${line}`)
  for (const day of startDiffs.slice(0, 20)) console.log(`- 새달 불일치: 표에만 ${dateText(day)}`)
  for (const day of startDiffsReverse.slice(0, 20))
    console.log(`- 새달 불일치: 계산에만 ${dateText(day)}`)
  // 윤달 위치 차이는 그 구간이 끝나는 바로 다음 날이나 그 다음 날이 UTC+8과 UTC+9에서 갈리는 월 시작일일 때만 설명된 것으로 본다.
  const unexplainedLabelRuns = labelRuns.filter(
    (run) => !(shiftedStarts.includes(run.last + 1) || shiftedStarts.includes(run.last + 2)),
  )
  for (const run of unexplainedLabelRuns) console.log(`- 설명 안 됨: ${run.text}`)
  return unexplained.length === 0 &&
    unexplainedLabelRuns.length === 0 &&
    startDiffs.length === 0 &&
    startDiffsReverse.length === 0
    ? 0
    : 1
}

process.exitCode = await main()
