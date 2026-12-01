# saju-kr (만세력)

[![npm](https://img.shields.io/npm/v/saju-kr)](https://www.npmjs.com/package/saju-kr)
[![license](https://img.shields.io/github/license/ryusuye0n/manseryeok)](./LICENSE)

**사주 8자와 대운, 세운, 월운을 계산하는 TypeScript 만세력 라이브러리** 🔮

양력이든 음력이든 생년월일시만 넣으면 사주 8자, 대운, 오행, 십성까지 한 번에 나옵니다.

## ✨ 특징

- 🎯 **사주 8자**: 연주는 입춘 절입 순간, 월주는 12절 경계, 일주는 60갑자, 시주는 12시진 기준
- 🌙 **음력 입력**: 음력 생일(윤달 포함)을 그대로 넣으면 같은 8자가 나옵니다.
- 📅 **24절기**: 한국천문연구원 표(1920–2028년) + 표 밖은 태양 황경 계산 (1900–2150년)
- 🕰️ **한국 시간대**: 서머타임, UTC+8:30 시기, 1908년 이전 지방평균시의 벽시계 시각을 UTC+9 표준시로 변환
- 🧮 **대운·세운·월운, 오행·십성·지장간**: 학파마다 값이 갈리는 해석은 하지 않고 계산만

## 📦 설치

```sh
npm install saju-kr   # or yarn add / pnpm add
```

Node 24 이상이 필요합니다. (ESM 전용)

## 🚀 사용법

```ts
import { getSaju } from 'saju-kr'

const saju = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
const { year, month, day, hour } = saju.pillars
// 연주 갑진, 월주 병인, 일주 무술, 시주 신유
```

> 💡 입력은 **양력 날짜와 한국의 벽시계 시각**입니다. 안에서 UTC+9 표준시로 바꿔서 계산하고, 바꾼 시각은 `saju.standardTime`에 담깁니다. 1988년 서머타임 중인 06:40은 표준시 05:40입니다.

```ts
const dst = getSaju({ year: 1988, month: 7, day: 7, hour: 6, minute: 40 })
dst.standardTime // { year: 1988, month: 7, day: 7, hour: 5, minute: 40 }
```

### 입력 파라미터

| 파라미터 | 타입 | 설명 | 범위 |
|---|---|---|---|
| `year` | number | 연도 | 양력 1900–2150, 음력 1912–2148 |
| `month` | number | 월 | 1–12 |
| `day` | number | 일 | 1–31 (양력), 1–30 (음력) |
| `hour` | number? | 시 (24시간제). 모르면 `minute`와 함께 생략 | 0–23 |
| `minute` | number? | 분. 모르면 `hour`와 함께 생략 | 0–59 |
| `calendar` | `'solar'` 또는 `'lunar'`? | 양력 또는 음력. 기본 `'solar'` | |
| `leap` | boolean? | 윤달 여부 (음력일 때만) | 기본 `false` |

### 🌙 음력으로 입력할 때

`calendar: 'lunar'`로 음력 날짜를 넣으면 양력으로 바꾼 뒤 같은 방식으로 계산합니다. 윤달이면 `leap: true`를 줍니다. 바꾼 양력 날짜는 `solarDate`에 담깁니다.

```ts
const lunar = getSaju({ calendar: 'lunar', year: 2024, month: 1, day: 1, hour: 9, minute: 30 })
lunar.solarDate // { year: 2024, month: 2, day: 10 }
```

### 🤷 출생 시각을 모를 때

`hour`와 `minute`를 생략하면 날짜만으로 연주, 월주, 일주를 구하고 시주는 `null`입니다.

```ts
const unknownTime = getSaju({ year: 1990, month: 6, day: 15 })
// 연주 경오, 월주 임오, 일주 신해, 시주 null
unknownTime.pillars.hour // null
```

### ⚙️ 옵션

```ts
getSaju(birth, {
  dayChangeAt: '23:00', // 일주가 바뀌는 시각. 기본 '00:00'(자정), '23:00'은 23시부터 다음 날
  ambiguousTime: 'later', // 시계가 되감겨 같은 시각이 두 번일 때 나중 쪽. 기본 'earlier'
})
```

> 💡 자시(23:00–01:00) 처리는 학파마다 다릅니다. 2000-01-01 23:30은 기본값에서 일주가 무오이고 `'23:00'`에서는 기미입니다. 시주는 옵션과 상관없이 23시대를 다음 날 일간으로 정합니다(갑자).

### 🔄 대운, 세운, 월운

```ts
import { getAnnualLuck, getMajorLuck, getMonthlyLuck } from 'saju-kr'

// 대운: 출생 정보와 성별('male' | 'female')
const luck = getMajorLuck({ year: 1990, month: 6, day: 15, hour: 10, minute: 30 }, 'male')
luck.direction // 'forward' (순행)
luck.startAge // { years: 7, months: 5, days: 7, hours: 12 }  3일 = 1년으로 환산한 대운수
luck.periods[0] // 첫 대운 계미, 시작 1997-11-22, 한국식 세는 나이 8세

// 세운: 입춘으로 시작하는 해의 간지
getAnnualLuck(2026).pillar // 병오 (2026-02-04 05:02 ~ 2027-02-04 10:46)

// 월운: 입춘부터 다음 해 소한 뒤 축월까지 12개
getMonthlyLuck(2026).map((m) => m.pillar) // 경인 신묘 임진 ...
```

### 🌿 오행, 십성, 지장간

```ts
import { analyzePillars, getHiddenStems, getTenGod } from 'saju-kr'

const analysis = analyzePillars(saju.pillars)
analysis.dayMaster // '무' (일간)
analysis.elementCounts // { 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 }

getTenGod('무', '갑') // '편관' (일간 무 기준)
getHiddenStems('인') // [{ stem: '무', role: '여기' }, { stem: '병', role: '중기' }, { stem: '갑', role: '정기' }]
```

### 🌓 음양력 변환

```ts
import { lunarToSolar, solarToLunar } from 'saju-kr'

lunarToSolar({ year: 2023, month: 2, day: 1, leap: true })
// { date: { year: 2023, month: 3, day: 22 }, uncertain: false }

solarToLunar({ year: 2024, month: 2, day: 10 })
// { date: { year: 2024, month: 1, day: 1, leap: false }, uncertain: false }
```

새달이나 중기가 한국 표준시 자정 가까이에 있으면 날짜가 하루 어긋날 수 있어서 `uncertain`이 `true`가 됩니다.

### 🌤️ 절기, 한국 시간대

```ts
import { getSolarTerms, toKoreaStandardTime } from 'saju-kr'

getSolarTerms(2024)[2] // 입춘 2024-02-04 17:27 (한국 표준시)

toKoreaStandardTime({ year: 1948, month: 9, day: 12, hour: 23, minute: 30 })
// { time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 }, ambiguous: true }
```

`getYearPillar`, `getMonthPillar`, `getDayPillar`, `getHourPillar`는 UTC+9 표준시를 받습니다. 벽시계 시각은 `toKoreaStandardTime`으로 먼저 바꿔야 하고, `getSaju`와 `getMajorLuck`은 안에서 바꿉니다.

## 📖 함수

| 함수 | 하는 일 |
|---|---|
| `getSaju(input, options?)` | 연주, 월주, 일주, 시주 (양력, 음력 입력) |
| `getMajorLuck(birth, gender)` | 대운 |
| `getAnnualLuck(year)`, `getMonthlyLuck(year)` | 세운, 월운 |
| `analyzePillars(pillars)` | 오행, 십성, 지장간 |
| `getTenGod(dayStem, stem)`, `getHiddenStems(branch)`, `getMainStem(branch)` | 십성, 지장간, 지지의 본기 천간 |
| `getStemElement(stem)`, `getBranchElement(branch)`, `getStemPolarity(stem)` | 천간과 지지의 오행, 천간의 음양 |
| `lunarToSolar(lunar)`, `solarToLunar(solar)` | 음력과 양력 변환 |
| `getSolarTerms(year)`, `getSolarTermPeriod(at)` | 24절기 |
| `toKoreaStandardTime(wall)` | 한국 벽시계 시각을 표준시로 |
| `getYearPillar(at)`, `getMonthPillar(at)`, `getDayPillar(at)`, `getHourPillar(at)` | 각 기둥 |

범위를 벗어난 입력이나 실재하지 않는 날짜는 `RangeError`입니다.

## 📚 출처

- 절기 표: 공공데이터포털 [한국천문연구원_특일 정보](https://www.data.go.kr/data/15012690/openapi.do) (이용허락범위 제한 없음)
- 음력 대조: 공공데이터포털 [한국천문연구원_음양력 정보](https://www.data.go.kr/data/15012679/openapi.do) (검증에만 사용)
- 태양 황경: VSOP87D (P. Bretagnon and G. Francou, *Astronomy & Astrophysics* 202, 1988)
- 천체 계산: Jean Meeus, *Astronomical Algorithms* 2판. 지구 자전 보정값은 Espenak and Meeus 다항식
- 한국 시간대 규칙: IANA 시간대 데이터베이스 Asia/Seoul (2026a)

## 📄 라이선스

MIT
