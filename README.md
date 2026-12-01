# saju-kr (만세력)

사주 8자와 대운, 세운, 월운, 오행과 십성, 음력 변환을 계산하는 TypeScript 만세력 라이브러리입니다.

> 의존성 **0개** · 음력은 한국천문연구원과 **50,722일 비교, 불일치 0** · 어긋날 수 있는 경우는 **경고로 알림**

```sh
npm install saju-kr
```

## 왜 saju-kr?

| | |
|:--|:--|
| 🎯 **검증했다** | 음력은 한국천문연구원 음양력 API와 1912~2050년 50,722일을 하루씩 비교해서 불일치 0건이고, 비교한 방법과 못 한 것을 [정확도](#정확도와-한계)에 적었습니다. |
| 🕰️ **한국 시간대** | 서머타임, UTC+8:30 시기, 1908년 이전 지방평균시의 벽시계 시각을 UTC+9 표준시로 바꿔서 계산합니다. |
| ⚠️ **어긋날 수 있으면 알려 준다** | 절기 시각 바로 앞뒤, 시계가 되감긴 시각, 음력이 하루 어긋날 수 있는 경우를 `warnings`로 돌려줍니다. |
| 🌙 **음력으로도 입력** | 음력 생일(윤달 포함)을 그대로 넣으면 같은 8자가 나옵니다. |
| 📦 **가볍다** | 런타임 의존성이 없습니다. (ESM, Node 24 이상) |

절기는 한국천문연구원 표(1920~2028년)를 쓰고, 표 밖(1900~1919년, 2029~2150년)은 태양 황경을 계산해서 구합니다.

| 함수 | 하는 일 |
|:--|:--|
| `getSaju(input)` | 연주, 월주, 일주, 시주 (양력, 음력 입력) |
| `getMajorLuck(birth, gender)` | 대운 |
| `getAnnualLuck(year)`, `getMonthlyLuck(year)` | 세운, 월운 |
| `analyzePillars(pillars)` | 오행, 십성, 지장간 |
| `lunarToSolar(lunar)`, `solarToLunar(solar)` | 음력과 양력 변환 |

## 3초 컷

```ts
import { getSaju } from 'saju-kr'

const saju = getSaju({ year: 2024, month: 2, day: 4, hour: 17, minute: 27 })
const { year, month, day, hour } = saju.pillars
// 연주 갑진, 월주 병인, 일주 무술, 시주 신유
console.log(`${year.stem}${year.branch} ${month.stem}${month.branch} ${day.stem}${day.branch} ${hour?.stem}${hour?.branch}`)
// 갑진 병인 무술 신유
```

입력은 **양력 날짜와 한국의 벽시계 시각**입니다. 안에서 UTC+9 표준시로 바꿔서 계산하고, 바꾼 시각은 `saju.standardTime`에 담깁니다. 1988년 서머타임 중인 06:40은 표준시 05:40입니다.

```ts
const dst = getSaju({ year: 1988, month: 7, day: 7, hour: 6, minute: 40 })
dst.standardTime // { year: 1988, month: 7, day: 7, hour: 5, minute: 40 }
```

### 출생 시각을 모를 때

`hour`와 `minute`를 생략하면 날짜만으로 연주, 월주, 일주를 구하고 시주는 `null`입니다. 그날 정오를 기준으로 합니다.

```ts
const unknownTime = getSaju({ year: 1990, month: 6, day: 15 })
// 연주 경오, 월주 임오, 일주 신해, 시주 null
unknownTime.pillars.hour // null
```

### 음력으로 입력할 때

`calendar: 'lunar'`로 음력 날짜를 넣으면 양력으로 바꾼 뒤 같은 방식으로 계산합니다. 윤달이면 `leap: true`를 줍니다. 시각을 생략하는 방법도 같고, 바꾼 양력 날짜는 `solarDate`에 담깁니다.

```ts
const lunar = getSaju({ calendar: 'lunar', year: 2024, month: 1, day: 1, hour: 9, minute: 30 })
lunar.solarDate // { year: 2024, month: 2, day: 10 }
// 양력 2024-02-10 09:30으로 넣은 결과와 같습니다.
```

없는 윤달이나 지원 범위 밖의 음력은 `RangeError`입니다.

### 경고

결과의 `warnings`는 믿고 쓸 수 있는 정도를 알려 줍니다.

| `type` | 의미 |
|---|---|
| `solar-term-near` | 연주나 월주를 바꾸는 절기(12절) 바로 앞뒤에 태어났습니다. `affects`가 영향받는 기둥이고, 표 구간은 앞뒤 2분, 계산값 구간은 10분 안일 때 붙습니다. |
| `solar-term-on-day` | 시각을 모르는데 그날 안에 12절이 있습니다. 시각에 따라 연주나 월주가 달라질 수 있습니다. |
| `ambiguous-clock-time` | 시계가 되감겨 같은 시각이 두 번 있었습니다. `ambiguousTime` 옵션으로 고른 쪽을 썼습니다. |
| `night-zi` | 23시대 출생입니다. 일주를 어느 날로 볼지는 학파마다 다릅니다. |
| `lunar-conversion-uncertain` | 음력으로 입력했고, 변환 결과가 하루 어긋날 수 있습니다. [음력 변환](#음력-변환)을 보세요. |

2024-02-04 17:27은 입춘 시각과 같은 분이라 `solar-term-near` 경고가 붙습니다. 입춘 1분 전에 태어났다면 연주가 계묘, 월주가 을축입니다.

### 옵션

```ts
getSaju(birth, {
  dayChangeAt: '23:00', // 일주의 날짜 변경 시각. 기본값 '00:00'(자정), '23:00'은 23시부터 다음 날
  ambiguousTime: 'later', // 시계가 되감겨 같은 시각이 두 번일 때 나중 쪽. 기본값 'earlier'
})
```

자시(23:00~01:00) 처리는 학파마다 다릅니다. 2000-01-01 23:30은 기본값에서 일주가 무오이고 `'23:00'`에서는 기미입니다. 시주는 옵션과 상관없이 23시대를 다음 날 일간으로 정합니다(2000-01-01 23:30은 갑자).

## 대운, 세운, 월운

```ts
import { getAnnualLuck, getMajorLuck, getMonthlyLuck } from 'saju-kr'

// 대운: 출생 정보와 성별('male' | 'female')
const luck = getMajorLuck({ year: 1990, month: 6, day: 15, hour: 10, minute: 30 }, 'male')
luck.direction // 'forward' (순행)
luck.startAge // { years: 7, months: 5, days: 7, hours: 12 }  3일 = 1년으로 환산한 대운수
luck.periods[0] // 첫 대운 계미, 시작 1997-11-22, 한국식 세는 나이 8세
// 대운 간지: 계미 갑신 을유 ...

// 세운: 입춘으로 시작하는 해의 간지
getAnnualLuck(2026).pillar // 병오 (2026-02-04 05:02 ~ 2027-02-04 10:46)

// 월운: 입춘부터 다음 해 소한 뒤 축월까지 12개
getMonthlyLuck(2026).map((m) => m.pillar) // 경인 신묘 임진 ...
```

대운은 시작 나이를 년, 월, 일, 시간으로 정밀하게 돌려줍니다. 출생 시각을 모르고 그날 12절이 있으면 대운의 기준 절기가 바뀔 수 있어서 `major-luck-depends-on-time` 경고가 붙습니다.

## 음력 변환

```ts
import { lunarToSolar, solarToLunar } from 'saju-kr'

lunarToSolar({ year: 2023, month: 2, day: 1, leap: true })
// { date: { year: 2023, month: 3, day: 22 }, uncertain: false }

solarToLunar({ year: 2024, month: 2, day: 10 })
// { date: { year: 2024, month: 1, day: 1, leap: false }, uncertain: false }
```

**새달(삭)과 24절기를 계산해서** 만든 값이고, 한국천문연구원 음양력 API와 대조해서 맞는지 확인했습니다([정확도](#정확도와-한계)). 한 달은 새달이 든 날부터 다음 새달 전날까지(한국 표준시 날짜 기준)이고, 동지가 든 달이 11월이며, 11월에서 다음 11월 사이가 13달이면 중기가 없는 첫 달이 윤달입니다.

새달이나 중기가 한국 표준시 자정 가까이에 있으면 날짜가 하루 어긋나거나 윤달 위치가 바뀔 수 있습니다. 이런 경우 `uncertain`이 `true`가 되고, 윤달 위치에 영향이 있으면 같은 구간(11월에서 다음 11월까지)의 달 전체가 `true`입니다. 지원 범위(1912~2148년)의 날짜 중 약 3.5%가 `uncertain`입니다. 한국천문연구원과 비교한 1912~2050년에서는 `uncertain`으로 표시한 767일도 모두 맞았습니다. 표시 기준이 넓다는 뜻이고 틀린 날이 있다는 뜻은 아닙니다.

## 오행과 십성

```ts
import { analyzePillars } from 'saju-kr'

const analysis = analyzePillars(saju.pillars)
analysis.dayMaster // '무' (일간)
analysis.elementCounts // { 목: 2, 화: 1, 토: 3, 금: 2, 수: 0 }
analysis.pillars.year.stem // { stem: '갑', element: '목', polarity: '양', tenGod: '편관' }
```

천간과 지지의 오행, 일간 기준 십성, 지장간(여기, 중기, 정기)을 계산합니다. 해석 문구는 만들지 않고 계산한 값만 돌려줍니다.

## 개별 함수

| 함수 | 설명 |
|---|---|
| `getSolarTerms(year)` | 한 해의 24절기(이름, 태양 황경, 시각, 출처 `table`/`calculated`) |
| `getSolarTermPeriod(at)` | 시각이 속한 절기와 다음 절기 |
| `toKoreaStandardTime(wall, options?)` | 한국의 벽시계 시각을 UTC+9 표준시로 바꿈 |
| `getYearPillar(at)`, `getMonthPillar(at)`, `getDayPillar(at, options?)`, `getHourPillar(at)` | 각 기둥 |
| `getMajorLuck(birth, gender, options?)` | 대운 |
| `getAnnualLuck(year)`, `getMonthlyLuck(year)` | 세운, 월운 |
| `lunarToSolar(lunar)`, `solarToLunar(solar)` | 음력과 양력 변환 (`uncertain` 포함) |
| `analyzePillars(pillars)`, `getTenGod(dayStem, stem)`, `getHiddenStems(branch)` | 오행, 십성, 지장간 |

`getYearPillar` 같은 개별 함수의 입력은 UTC+9 표준시입니다. 서머타임이나 UTC+8:30 시기의 벽시계 시각은 `toKoreaStandardTime`으로 먼저 바꿔야 합니다. `getSaju`와 `getMajorLuck`은 이 변환을 안에서 합니다.

```ts
import { toKoreaStandardTime } from 'saju-kr'

toKoreaStandardTime({ year: 1948, month: 9, day: 12, hour: 23, minute: 30 })
// { time: { year: 1948, month: 9, day: 12, hour: 22, minute: 30 }, ambiguous: true }
```

시계가 건너뛰어 없었던 시각(예: 1948-06-01 00:30)은 `RangeError`입니다.

## 지원 범위

| 기능 | 연도 | 비고 |
|---|---|---|
| 절기 표 (한국천문연구원) | 1920~2028년 | 분 단위 |
| 절기 계산값 | 1900~2150년 (표 밖) | `source: 'calculated'`, 분 단위로 어긋날 수 있음 |
| 시간대 변환, 일주, 시주, 연주, 월주, 8자 | 1900~2150년 | 1900년 첫 소한(1월 초) 전은 월주를 구할 수 없음 |
| 세운, 월운 | 1900~2149년 | 한 해의 끝이 되는 다음 해 절기가 필요함 |
| 음력 변환, 음력 입력 | 1912~2148년 | 계산값, 자정 가까운 경우 `uncertain` |

범위를 벗어난 입력은 `RangeError`입니다.

## 정확도와 한계

**어떻게 확인했는가**

- 독립 라이브러리(lunar-javascript 1.7.8, 개발 중 비교용이며 의존성이 아닙니다)와 Node의 시간대 데이터(Asia/Seoul)를 정답으로 삼아 비교했습니다.
- 모든 기능은 비교한 뒤, 일부러 로직을 망가뜨려 테스트가 잡는지 확인하는 변형 검사를 했습니다.

**확인한 결과**

| 대상 | 비교 | 결과 |
|---|---|---|
| 절기 표 | 한국천문연구원 API 응답과 바이트 비교, 독립 계산 2,616개 | 같음, 독립 계산과는 최대 32초 차이(표가 분 단위) |
| 절기 계산값 (VSOP87) | 한국천문연구원 표 2,616개 | 94%(2,454개)가 분까지 같고 나머지는 모두 1분 차이 |
| 한국 시간대 변환 | Node 시간대 데이터, 전환 28번 앞뒤와 1900~2030년 | 모두 일치 |
| 일주 | 1900~2150년 91,676일 | 불일치 0 |
| 시주 | 91,676일 × 26개 시각 (2,383,576개) | 불일치 0 |
| 연주, 월주 | 1900~2150년 매일 00:00과 12:00 (183,312개) | 불일치 0 |
| 8자 통합 | 시간대 변환을 거친 독립 표본 6,000개 | 경고 없는 경우 불일치 0 |
| 대운 | 남녀 8,000개 | 경계 경고가 붙은 5개를 뺀 7,995개의 방향과 간지 불일치 0, 시작 나이 최대 1분 차이 |
| 세운, 월운 | 1900~2149년 250년 | 불일치 0 |
| 음력 변환 | 한국천문연구원 음양력 API, 1912~2050년 50,722일 (`npm run check:lunar`로 다시 비교) | 불일치 0, 1954~1961년 UTC+8:30 시기 2,699일과 윤달 1,491일도 모두 일치 |
| 음력 변환 | 독립 라이브러리(lunar-javascript)와 설날, 추석, 한국 윤달 목록 | 설명되지 않는 불일치 0 (라이브러리 쪽 새달 시각 오차 등으로 갈린 경우는 모두 원인을 확인) |
| 십성, 오행 | 천간 100쌍, 천간과 지지의 오행, 8자 표본 30개 | 모두 일치 |

**한계**

- 절기 시각은 분 단위입니다. 절기 시각 앞뒤 몇 분 안에 태어난 사람은 연주나 월주가 다를 수 있어서 경고(`solar-term-near`)로 알립니다.
- 표 밖 구간의 절기는 계산값이라 몇 분 어긋날 수 있습니다. 2029년 이후는 지구 자전 보정값(ΔT) 예측에 따라 오차가 커질 수 있습니다.
- 비교 대상 라이브러리와 같은 규칙(입춘과 12절 기준, 오호둔, 3일 = 1년 등)을 쓰므로, 비교는 구현 오류를 잡는 확인이고 규칙 자체가 맞다는 증명은 아닙니다.
- 한국 시간대 규칙은 IANA 시간대 데이터베이스(2026a)를 따랐습니다. 법령이나 관보 같은 원자료와는 대조하지 않았습니다.
- 지장간의 일수는 학파마다 달라서 제공하지 않습니다. 자시 처리처럼 학파마다 다른 부분은 옵션이나 경고로 드러냅니다.
- 음력은 계산값입니다. 한국천문연구원 음양력 API가 2050년까지라서 2051~2148년은 대조하지 못했고, 2029년 이후는 ΔT 예측 때문에 `uncertain`이 늘어납니다.
- 출생지의 경도에 따른 진태양시 보정은 하지 않습니다.

## 데이터 출처

- 절기 표: 공공데이터포털 [한국천문연구원_특일 정보](https://www.data.go.kr/data/15012690/openapi.do) (이용허락범위 제한 없음). `npm run fetch:solar-terms`로 `src/data/solar-terms.generated.ts`를 만듭니다.
- 태양 황경: VSOP87D, P. Bretagnon and G. Francou, *Astronomy & Astrophysics* 202, 309 (1988). IMCCE가 배포한 지구 계열에서 진폭이 큰 항 130개만 `src/data/earth-longitude.generated.ts`에 넣었습니다.
- 겉보기 보정(장동, 광행차), 천체 계산 절차: Jean Meeus, *Astronomical Algorithms* 2판 (25장, 32장). 새달 계산은 49장입니다.
- 지구 자전 보정값(ΔT): Espenak and Meeus 다항식 (NASA "Polynomial Expressions for Delta T").
- 음력 대조: 공공데이터포털 [한국천문연구원_음양력 정보](https://www.data.go.kr/data/15012679/openapi.do). 검증에만 쓰고 데이터는 저장소에 넣지 않았습니다.
- 한국 시간대 규칙: IANA 시간대 데이터베이스 Asia/Seoul (2026a).

## 개발

```sh
git clone https://github.com/ryusuye0n/manseryeok.git
cd manseryeok
npm ci
npm run typecheck   # 타입 검사
npm run lint        # 린트와 포맷 검사
npm test            # 테스트
npm run build       # 빌드
npm run check:package         # 배포될 파일 검사
npm run check:lunar           # 음력 변환을 한국천문연구원 음양력 API와 비교 (build 뒤에, .env의 KASI_SERVICE_KEY 필요)
npm run check:solar-term-range # 한국천문연구원 API 지원 범위 확인 (.env의 KASI_SERVICE_KEY 필요)
```

프로젝트 규칙(커밋, 브랜치, PR 규칙과 절기 표 갱신 절차)은 [CLAUDE.md](CLAUDE.md)에 있습니다.

## 라이선스

MIT
