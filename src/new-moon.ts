// 새달(삭, 달과 태양의 황경이 같아지는 순간)을 계산한다. 음력의 한 달은 새달이 든 날에서 시작한다.
//
// 출처: Jean Meeus, "Astronomical Algorithms" 2판, 49장 "Phases of the Moon".
// 평균 새달 시각에 주기 항 25개와 행성 영향 항 14개를 더한다. 시간 보정 ΔT는 solar-longitude.ts의 값을 쓴다.

import { deltaT } from './solar-longitude'

const DEGREES = Math.PI / 180
const UNIX_EPOCH_JD = 2440587.5
const MS_PER_DAY = 86_400_000

// 2000년 1월 6일 새달이 k = 0이고, k가 1 늘 때마다 새달이 한 번 지난다.
const KNOWN_NEW_MOON_JDE = 2451550.09766
const SYNODIC_MONTH = 29.530588861

const sin = (degrees: number): number => Math.sin(degrees * DEGREES)

// k번째 새달의 지구시(TT) 율리우스 적일
export function newMoonJde(k: number): number {
  const t = k / 1236.85
  const t2 = t * t
  const t3 = t2 * t
  const t4 = t3 * t
  const mean =
    KNOWN_NEW_MOON_JDE + SYNODIC_MONTH * k + 0.00015437 * t2 - 0.00000015 * t3 + 0.00000000073 * t4

  // 지구 궤도 이심률 보정
  const e = 1 - 0.002516 * t - 0.0000074 * t2
  // 태양의 평균 근점이각, 달의 평균 근점이각, 달의 위도 인수, 달 승교점 경도(도)
  const m = 2.5534 + 29.1053567 * k - 0.0000014 * t2 - 0.00000011 * t3
  const mp = 201.5643 + 385.81693528 * k + 0.0107582 * t2 + 0.00001238 * t3 - 0.000000058 * t4
  const f = 160.7108 + 390.67050284 * k - 0.0016118 * t2 - 0.00000227 * t3 + 0.000000011 * t4
  const omega = 124.7746 - 1.56375588 * k + 0.0020672 * t2 + 0.00000215 * t3

  const periodic =
    -0.4072 * sin(mp) +
    0.17241 * e * sin(m) +
    0.01608 * sin(2 * mp) +
    0.01039 * sin(2 * f) +
    0.00739 * e * sin(mp - m) -
    0.00514 * e * sin(mp + m) +
    0.00208 * e * e * sin(2 * m) -
    0.00111 * sin(mp - 2 * f) -
    0.00057 * sin(mp + 2 * f) +
    0.00056 * e * sin(2 * mp + m) -
    0.00042 * sin(3 * mp) +
    0.00042 * e * sin(m + 2 * f) +
    0.00038 * e * sin(m - 2 * f) -
    0.00024 * e * sin(2 * mp - m) -
    0.00017 * sin(omega) -
    0.00007 * sin(mp + 2 * m) +
    0.00004 * sin(2 * mp - 2 * f) +
    0.00004 * sin(3 * m) +
    0.00003 * sin(mp + m - 2 * f) +
    0.00003 * sin(2 * mp + 2 * f) -
    0.00003 * sin(mp + m + 2 * f) +
    0.00003 * sin(mp - m + 2 * f) -
    0.00002 * sin(mp - m - 2 * f) -
    0.00002 * sin(3 * mp + m) +
    0.00002 * sin(4 * mp)

  // 행성의 영향
  const planetary =
    0.000325 * sin(299.77 + 0.107408 * k - 0.009173 * t2) +
    0.000165 * sin(251.88 + 0.016321 * k) +
    0.000164 * sin(251.83 + 26.651886 * k) +
    0.000126 * sin(349.42 + 36.412478 * k) +
    0.00011 * sin(84.66 + 18.206239 * k) +
    0.000062 * sin(141.74 + 53.303771 * k) +
    0.00006 * sin(207.14 + 2.453732 * k) +
    0.000056 * sin(154.84 + 7.30686 * k) +
    0.000047 * sin(34.52 + 27.261239 * k) +
    0.000042 * sin(207.19 + 0.121824 * k) +
    0.00004 * sin(291.34 + 1.844379 * k) +
    0.000037 * sin(161.72 + 24.198154 * k) +
    0.000035 * sin(239.56 + 25.513099 * k) +
    0.000023 * sin(331.55 + 3.592518 * k)

  return mean + periodic + planetary
}

// k번째 새달의 UTC 시각(Unix 밀리초)
export function newMoonUnixMs(k: number): number {
  const jde = newMoonJde(k)
  const approxMs = (jde - UNIX_EPOCH_JD) * MS_PER_DAY
  const date = new Date(approxMs)
  const seconds = deltaT(date.getUTCFullYear() + (date.getUTCMonth() + 0.5) / 12)
  return approxMs - seconds * 1000
}

// 주어진 UTC 시각에서 가장 가까운 새달의 번호 k. 그 새달은 주어진 시각보다 앞일 수도 뒤일 수도 있다.
export function newMoonIndexNear(unixMs: number): number {
  const jd = unixMs / MS_PER_DAY + UNIX_EPOCH_JD
  // Math.round가 -0을 돌려줄 수 있어서 0을 더해 정규화한다
  return Math.round((jd - KNOWN_NEW_MOON_JDE) / SYNODIC_MONTH) + 0
}
