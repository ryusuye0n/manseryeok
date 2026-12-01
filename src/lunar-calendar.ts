// 음력과 양력을 서로 바꾼다. 천문 계산(새달과 절기)으로 음력의 달을 만든다.
//
// 규칙
// - 음력 한 달은 새달(삭)이 든 날에서 다음 새달이 든 날 전날까지다. 날짜는 한국 표준시(UTC+9) 기준이다.
// - 동지가 든 달이 11월이다.
// - 11월에서 다음 11월 사이가 13달이면 그중 중기(우수, 춘분, ... 동지, 대한)가 없는 첫 달이 윤달이다.
//   윤달은 앞 달의 번호를 그대로 쓴다.
//
// 한국천문연구원의 음양력 자료가 아니라 계산한 값이다. 새달이 자정 가까이에 있으면 그 달의 시작이 하루 어긋날 수 있고,
// 중기가 자정 가까이에서 달 경계를 넘나들면 윤달 위치가 바뀌어 11월에서 다음 11월까지 구간 전체의 달 번호가
// 달라질 수 있다. 이런 달은 결과의 uncertain으로 알린다.

import { newMoonIndexNear, newMoonUnixMs } from './new-moon'
import { getSolarTerms } from './solar-terms'

export const LUNAR_YEARS: { readonly first: number; readonly last: number } = Object.freeze({
  first: 1912,
  last: 2148,
})

export interface LunarDate {
  year: number
  month: number
  day: number
  leap: boolean
}

// 음력 날짜 입력. 윤달이 아니면 leap은 생략해도 된다.
export interface LunarInput {
  year: number
  month: number
  day: number
  leap?: boolean
}

export interface SolarDate {
  year: number
  month: number
  day: number
}

// 변환 결과. uncertain이 true면 새달이나 중기가 한국 표준시 자정 가까이에 있어서 날짜가 하루 어긋나거나(새달),
// 윤달 위치가 바뀌어 같은 구간(동지가 든 11월에서 다음 11월까지)의 달 번호가 달라질 수 있다(중기).
export interface LunarConversion<T> {
  date: T
  uncertain: boolean
}

interface LunarMonth {
  year: number
  month: number
  leap: boolean
  // 이 달의 첫날 (1970-01-01부터 센 날 수, 한국 표준시 날짜)
  startDay: number
  days: number
  uncertain: boolean
}

const MS_PER_DAY = 86_400_000
const KST_OFFSET_MS = 9 * 3_600_000
const MINUTES_PER_DAY = 1440

// 새달이나 중기가 한국 표준시 자정에서 이 분 이내면 날짜가 하루 어긋날 수 있다고 본다.
// 표 안(1920~2028년)은 계산 오차가 작고, 그 밖은 지구 자전 보정값 예측 때문에 더 넓게 잡는다.
// 1954년 3월 21일~1961년 8월 9일은 한국 표준시가 UTC+8:30이었는데 당시 음력을 어느 기준으로 만들었는지 몰라서 30분을 더한다.
function nearMinutes(unixMs: number): number {
  const year = new Date(unixMs).getUTCFullYear()
  const base = year >= 1920 && year <= 2028 ? 5 : 15
  const utc8half = unixMs >= Date.UTC(1954, 2, 20, 15) && unixMs < Date.UTC(1961, 7, 9, 15, 30)
  return base + (utc8half ? 30 : 0)
}

const dayOf = (unixMs: number): number => Math.floor((unixMs + KST_OFFSET_MS) / MS_PER_DAY)

// 한국 표준시로 그날 0시부터 지난 분
function minuteOfDay(unixMs: number): number {
  return ((((unixMs + KST_OFFSET_MS) % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / 60_000
}

// 한국 표준시 자정과의 거리(분)
function minutesFromMidnight(unixMs: number): number {
  const minutes = minuteOfDay(unixMs)
  return Math.min(minutes, MINUTES_PER_DAY - minutes)
}

// 자정 가까이의 순간이 날짜를 바꿀 수 있는 두 날 중 뒤쪽 날 (0시 직후면 그날, 24시 직전이면 다음 날)
function laterDayOf(unixMs: number): number {
  return minuteOfDay(unixMs) < MINUTES_PER_DAY / 2 ? dayOf(unixMs) : dayOf(unixMs) + 1
}

function isNearMidnight(unixMs: number): boolean {
  return minutesFromMidnight(unixMs) <= nearMinutes(unixMs)
}

interface Zhongqi {
  unixMs: number
  day: number
  winterSolstice: boolean
}

// 한 해의 중기(대한, 우수, 춘분 ... 동지)
function zhongqiOf(year: number): Zhongqi[] {
  return getSolarTerms(year)
    .filter((_term, index) => index % 2 === 1)
    .map((term) => {
      const unixMs =
        Date.UTC(term.year, term.month - 1, term.day, term.hour, term.minute) - KST_OFFSET_MS
      return { unixMs, day: dayOf(unixMs), winterSolstice: term.name === '동지' }
    })
}

let cache: LunarMonth[] | undefined

function buildMonths(): LunarMonth[] {
  // 1911년 11월부터 2150년 1월 초까지 새달을 모은다
  const firstK = newMoonIndexNear(Date.UTC(1911, 10, 1)) - 1
  const lastK = newMoonIndexNear(Date.UTC(2150, 0, 20))
  const moons: number[] = []
  for (let k = firstK; k <= lastK; k++) moons.push(newMoonUnixMs(k))

  const zhongqi: Zhongqi[] = []
  for (let year = 1911; year <= 2149; year++) zhongqi.push(...zhongqiOf(year))

  // 각 달: [moons[i], moons[i+1]) 날짜 범위와 그 안의 중기
  const count = moons.length - 1
  const startDays: number[] = []
  const hasZhongqi: boolean[] = []
  const hasSolstice: boolean[] = []
  // 달의 시작이나 끝(이웃 달의 시작)인 새달이 자정 가까이에 있는 달
  const edgeNear: boolean[] = []
  for (let i = 0; i < count; i++) {
    const startMs = moons[i] as number
    const endMs = moons[i + 1] as number
    const start = dayOf(startMs)
    const end = dayOf(endMs)
    startDays.push(start)
    const inside = zhongqi.filter((item) => item.day >= start && item.day < end)
    hasZhongqi.push(inside.length > 0)
    hasSolstice.push(inside.some((item) => item.winterSolstice))
    edgeNear.push(isNearMidnight(startMs) || isNearMidnight(endMs))
  }

  // 동지가 든 달(11월)들과, 이웃한 11월 사이의 구간 (a, b]
  const solsticeMonths: number[] = []
  for (let i = 0; i < count; i++) if (hasSolstice[i]) solsticeMonths.push(i)
  const spanOf: number[] = new Array<number>(count).fill(-1)
  for (let s = 0; s + 1 < solsticeMonths.length; s++) {
    for (let i = (solsticeMonths[s] as number) + 1; i <= (solsticeMonths[s + 1] as number); i++) {
      spanOf[i] = s
    }
  }

  // 윤달과 달 번호는 11월에서 다음 11월까지 구간 전체로 정해진다. 자정 가까이의 순간 하나가 어느 달에
  // 속하는지 바뀌면 그 구간의 윤달 위치가 달라져서, 멀리 떨어진 달의 번호까지 바뀔 수 있다.
  // 그래서 달 경계(j번째 달의 첫날)가 걸린 경우에는 그 경계 양쪽 달이 속한 구간 전체를 불확실로 본다.
  const monthStartingOn = new Map<number, number>()
  startDays.forEach((day, i) => {
    monthStartingOn.set(day, i)
  })
  const uncertainSpans = new Set<number>()
  const flagBoundary = (j: number): void => {
    for (const month of [j - 1, j]) {
      const span = spanOf[month]
      if (span !== undefined && span >= 0) uncertainSpans.add(span)
    }
  }
  // (1) 자정 가까이의 중기가 새달이 든 날(달 경계)에 걸쳐 앞달에 속할 수도 뒷달에 속할 수도 있는 경우
  for (const item of zhongqi) {
    if (!isNearMidnight(item.unixMs)) continue
    const boundary = monthStartingOn.get(laterDayOf(item.unixMs))
    if (boundary !== undefined) flagBoundary(boundary)
  }
  // (2) 자정 가까이의 새달이 달 경계를 하루 옮길 수 있고, 앞쪽 날에 중기가 있는 경우.
  // 새달이 앞날로 당겨지면 그 중기가 앞달에서 뒷달로 넘어간다. 중기가 뒤쪽 날에 있으면 어느 쪽이든 같은 달이다.
  for (let j = 1; j < count; j++) {
    const moon = moons[j] as number
    if (!isNearMidnight(moon)) continue
    const earlier = laterDayOf(moon) - 1
    if (zhongqi.some((item) => item.day === earlier)) flagBoundary(j)
  }

  const months: LunarMonth[] = []
  // 이웃한 11월 사이를 한 구간으로 보고 번호를 매긴다
  for (let s = 0; s + 1 < solsticeMonths.length; s++) {
    const a = solsticeMonths[s] as number
    const b = solsticeMonths[s + 1] as number
    // 앞쪽 11월(a)이 든 해가 구간의 음력 해다. a의 동지가 그해 12월에 있다.
    const solsticeYear = new Date(
      Date.UTC(1970, 0, 1) + (startDays[a] as number) * MS_PER_DAY,
    ).getUTCFullYear()
    const spanLength = b - a // 12 또는 13
    // 윤달: 중기가 없는 첫 달 (a보다 뒤, b보다 앞)
    let leapIndex = -1
    if (spanLength === 13) {
      for (let i = a + 1; i < b; i++) {
        if (!hasZhongqi[i]) {
          leapIndex = i
          break
        }
      }
    }
    // 번호: a가 11월이고 a+1이 12월(solsticeYear), 그다음이 1월(solsticeYear + 1)이다.
    let lastNumber = 11
    let lastYear = solsticeYear
    for (let i = a + 1; i <= b; i++) {
      const startDay = startDays[i] as number
      const days = (startDays[i + 1] as number) - startDay
      const uncertain = (edgeNear[i] as boolean) || uncertainSpans.has(s)
      if (i === leapIndex) {
        // 윤달은 앞 달의 번호와 해를 그대로 쓴다
        months.push({ year: lastYear, month: lastNumber, leap: true, startDay, days, uncertain })
        continue
      }
      const wraps = lastNumber === 12
      lastNumber = wraps ? 1 : lastNumber + 1
      lastYear = wraps ? lastYear + 1 : lastYear
      months.push({ year: lastYear, month: lastNumber, leap: false, startDay, days, uncertain })
    }
  }
  return months
}

function months(): LunarMonth[] {
  cache ??= buildMonths()
  return cache
}

function assertSupportedYear(year: number): void {
  if (!Number.isInteger(year) || year < LUNAR_YEARS.first || year > LUNAR_YEARS.last) {
    throw new RangeError(
      `지원하는 음력 연도는 ${LUNAR_YEARS.first}~${LUNAR_YEARS.last}년이다: ${year}`,
    )
  }
}

const toSolar = (day: number): SolarDate => {
  const date = new Date(day * MS_PER_DAY)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

// 음력 날짜를 양력으로 바꾼다. 윤달이 없는 해에 leap: true를 주거나 없는 날(예: 29일뿐인 달의 30일)이면 RangeError다.
export function lunarToSolar(lunar: LunarInput): LunarConversion<SolarDate> {
  assertSupportedYear(lunar.year)
  if (!Number.isInteger(lunar.month) || lunar.month < 1 || lunar.month > 12) {
    throw new RangeError(`음력 월은 1~12여야 한다: ${lunar.month}`)
  }
  const found = months().find(
    (item) =>
      item.year === lunar.year && item.month === lunar.month && item.leap === (lunar.leap === true),
  )
  if (found === undefined) {
    throw new RangeError(
      `그런 음력 달이 없다: ${lunar.year}년 ${lunar.leap === true ? '윤' : ''}${lunar.month}월`,
    )
  }
  if (!Number.isInteger(lunar.day) || lunar.day < 1 || lunar.day > found.days) {
    throw new RangeError(
      `그 달은 ${found.days}일까지다: ${lunar.year}년 ${lunar.leap === true ? '윤' : ''}${lunar.month}월 ${lunar.day}일`,
    )
  }
  return { date: toSolar(found.startDay + lunar.day - 1), uncertain: found.uncertain }
}

// 양력 날짜를 음력으로 바꾼다.
export function solarToLunar(solar: SolarDate): LunarConversion<LunarDate> {
  const date = new Date(Date.UTC(solar.year, solar.month - 1, solar.day))
  if (
    !Number.isInteger(solar.year) ||
    date.getUTCFullYear() !== solar.year ||
    date.getUTCMonth() !== solar.month - 1 ||
    date.getUTCDate() !== solar.day
  ) {
    throw new RangeError(`올바른 날짜가 아니다: ${solar.year}-${solar.month}-${solar.day}`)
  }
  const day = date.getTime() / MS_PER_DAY
  const found = months().find((item) => item.startDay <= day && day < item.startDay + item.days)
  if (found === undefined || found.year < LUNAR_YEARS.first || found.year > LUNAR_YEARS.last) {
    throw new RangeError(
      `음력으로 바꿀 수 있는 범위 밖이다: ${solar.year}-${solar.month}-${solar.day}`,
    )
  }
  return {
    date: { year: found.year, month: found.month, day: day - found.startDay + 1, leap: found.leap },
    uncertain: found.uncertain,
  }
}

// 한 음력 연도의 달 목록(윤달 포함). 디버깅과 테스트용이다.
export function lunarMonthsOf(
  year: number,
): { month: number; leap: boolean; days: number; start: SolarDate }[] {
  assertSupportedYear(year)
  return months()
    .filter((item) => item.year === year)
    .map((item) => ({
      month: item.month,
      leap: item.leap,
      days: item.days,
      start: toSolar(item.startDay),
    }))
}
