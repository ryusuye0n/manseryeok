# saju-kr 기능명세서

> 기준 버전 0.1.1. 상태: ✅ 구현됨 / 🔜 개발 후보(미정) / ⛔ 범위 밖

## 1. 목적과 범위

- **목적**: 생년월일시(양력, 음력)에서 사주 8자와 대운, 세운, 월운을 계산하는 TypeScript 라이브러리.
- **대상**: 사주 서비스를 만드는 개발자. Node 24 이상, ESM 전용, 런타임 의존성 없음.
- **원칙**
  - 계산만 한다. 학파마다 갈리는 해석(신살, 격국, 용신 등)은 하지 않는다.
  - 결과가 불확실한 입력은 예외 대신 `warnings`나 `uncertain`으로 알린다.
  - 범위 밖 입력이나 없는 날짜는 `RangeError`.
  - README 예제는 테스트로 실제 계산과 대조한다.

## 2. 기능 목록

| ID | 기능 | 상태 | 함수 |
|---|---|---|---|
| F1 | 사주 8자 계산 | ✅ | `getSaju` |
| F2 | 음력 입력 (윤달 포함) | ✅ | `getSaju({ calendar: 'lunar' })` |
| F3 | 출생 시각 미상 처리 | ✅ | `getSaju` (hour, minute 생략) |
| F4 | 개별 기둥 계산 | ✅ | `getYearPillar`, `getMonthPillar`, `getDayPillar`, `getHourPillar` |
| F5 | 대운 | ✅ | `getMajorLuck` |
| F6 | 세운, 월운 | ✅ | `getAnnualLuck`, `getMonthlyLuck` |
| F7 | 오행, 십성, 지장간 분석 | ✅ | `analyzePillars`, `getTenGod`, `getHiddenStems`, `getMainStem`, `getStemElement`, `getBranchElement`, `getStemPolarity` |
| F8 | 음양력 변환 | ✅ | `lunarToSolar`, `solarToLunar` |
| F9 | 24절기 조회 | ✅ | `getSolarTerms`, `getSolarTermPeriod` |
| F10 | 한국 시간대 변환 | ✅ | `toKoreaStandardTime` |
| F11 | 경고 | ✅ | `Saju.warnings`, `MajorLuck.warnings` |

## 3. 기능별 명세

### F1. 사주 8자 계산

- **입력**: `{ year, month, day, hour?, minute?, calendar?, leap? }`, 옵션 `{ dayChangeAt?, ambiguousTime? }`
- **출력**: `pillars`(연, 월, 일, 시주), `standardTime`, `solarDate?`, `warnings`
- **규칙**
  - 입력 시각은 한국 벽시계 시각. 안에서 UTC+9 표준시로 바꾼 뒤 계산하고 `standardTime`에 담는다.
  - 연주는 입춘 절입 순간, 월주는 12절 절입 순간을 경계로 한다.
  - 일주는 60갑자 순환. 자정 기준이 기본이고 `dayChangeAt: '23:00'`이면 23시부터 다음 날.
  - 시주는 12시진. 23시대는 옵션과 관계없이 다음 날 일간으로 시간 천간을 정한다.
  - 시계가 되감겨 같은 시각이 둘이면 `ambiguousTime`(`'earlier'` 기본, `'later'`)으로 고른다.
- **범위**: 양력 1900–2150년
- **오류**: 범위 밖, 없는 날짜, 존재하지 않았던 벽시계 시각(예: 1948-06-01 00:30) → `RangeError`

### F2. 음력 입력

- `calendar: 'lunar'`, `leap: true`(윤달). 양력으로 바꾼 뒤 F1과 같은 방식으로 계산하고 `solarDate`에 변환된 양력 날짜를 담는다.
- **범위**: 음력 1912–2148년
- 변환 결과가 하루 어긋날 수 있으면 `lunar-conversion-uncertain` 경고.

### F3. 출생 시각 미상

- `hour`, `minute`를 생략하면 시주는 `null`. 연주, 월주, 일주만 계산한다.
- 그날 안에 12절이 있으면 연주나 월주가 시각에 따라 달라지므로 `solar-term-on-day` 경고.

### F4. 개별 기둥

- 입력은 UTC+9 표준시(`CivilDateTime`). 벽시계 시각은 F10으로 먼저 바꿔야 한다.
- 범위: 일주, 연주, 월주, 시주 모두 1900–2150년.

### F5. 대운

- **입력**: 출생 정보, 성별(`'male' | 'female'`)
- **출력**: `direction`(순행/역행), `startAge`(년, 월, 일, 시), `periods`(간지, 시작일, 한국식 나이)
- **규칙**: 연간의 음양과 성별로 순행/역행을 정하고, 가까운 절기까지의 시간을 3일 = 1년으로 환산해 대운수를 구한다.
- 출생 시각을 모르고 그날 12절이 있으면 `major-luck-depends-on-time` 경고.

### F6. 세운, 월운

- `getAnnualLuck(year)`: 입춘으로 시작하는 해의 간지와 기간.
- `getMonthlyLuck(year)`: 입춘부터 다음 해 소한 뒤 축월까지 12개.
- 범위: 1900–2149년.

### F7. 오행, 십성, 지장간

- `analyzePillars(pillars)`: 일간, 오행 개수, 기둥별 천간/지지의 오행, 음양, 십성, 지장간.
- 개별 조회 함수: 십성(`getTenGod`), 지장간(`getHiddenStems`, 여기/중기/정기), 오행, 음양.
- 지장간 일수 배분이나 세력 점수는 제공하지 않는다.

### F8. 음양력 변환

- 새달(Meeus ch.49 + ΔT)과 24절기로 계산한다. 동지를 포함한 달을 11월로, 중기가 없는 첫 달을 윤달로 본다.
- 출력은 `{ date, uncertain }`. 새달이나 중기가 한국 표준시 자정 가까이이면 `uncertain: true`.
- 검증: 한국천문연구원 음양력 API와 1912–2050년 50,722일 비교, 불일치 0건 (`npm run check:lunar`). 2051–2100년은 홍콩천문대 표(월 시작일 619개 일치, 불일치는 UTC+8과 UTC+9 차이로 설명), 1912–2148년은 독립 구현(uncertain 밖 불일치 0일)으로 교차 확인했다 (`npm run check:lunar-hko`, `npm run check:lunar-cross`).

### F9. 24절기

- 한국천문연구원 표(1920–2028년)를 쓰고, 표 밖은 태양 황경 계산(VSOP87D)으로 1900–2150년을 채운다.
- 각 절기에 `source`(`'table'` 또는 계산값)가 붙는다.
- 절기 시각 바로 앞뒤 출생은 `solar-term-near` 경고(표 구간 2분, 계산값 구간 10분).

### F10. 한국 시간대 변환

- 서머타임, UTC+8:30 시기, 1908년 이전 지방평균시의 벽시계 시각을 UTC+9 표준시로 바꾼다. 경도 보정(진태양시)은 하지 않는다.
- 출력 `{ time, ambiguous }`. 규칙은 IANA Asia/Seoul(2026a).

### F11. 경고

| `type` | 조건 |
|---|---|
| `solar-term-near` | 연주나 월주를 바꾸는 절기 바로 앞뒤 출생 |
| `solar-term-on-day` | 시각을 모르는데 그날 안에 12절이 있음 |
| `ambiguous-clock-time` | 시계가 되감겨 같은 시각이 두 번 있었음 |
| `night-zi` | 23시대 출생 (일주 기준이 학파마다 다름) |
| `lunar-conversion-uncertain` | 음력 변환 결과가 하루 어긋날 수 있음 |
| `major-luck-depends-on-time` | 시각 미상이고 대운수가 시각에 따라 달라짐 |

## 4. 비기능 요구사항

| 항목 | 기준 |
|---|---|
| 환경 | Node 24 이상, ESM 전용, 타입 선언 포함 |
| 의존성 | 런타임 의존성 0 |
| 결정성 | 같은 입력은 항상 같은 결과. 시스템 시간대와 현재 시각에 의존하지 않는다 |
| 오류 | 잘못된 입력은 `RangeError`, 불확실한 결과는 경고 |
| 테스트 | vitest, README 예제 대조 포함 (1274개) |
| 배포 | npm `saju-kr`, MIT, 변경은 이슈 → 브랜치 → PR |

## 5. 제공하지 않는 것 (⛔)

신살, 12운성, 합충형해, 격국, 용신, 궁합, 운세 풀이 문구, 진태양시(경도) 보정, 1900년 이전과 2150년 이후, 브라우저 번들(CJS) 지원.

## 6. 개발 후보 🔜 (우선순위 미정)

| ID | 후보 | 설명 | 규모 |
|---|---|---|---|
| C1 | 진태양시 보정 옵션 | 출생지 경도로 시각을 보정하는 선택 옵션. 기본은 지금처럼 끔 | 중 |
| C2 | ~~음력 2051–2148년 검증~~ | 완료 (#48, #49). 2101–2148년은 독립 구현으로만 확인 | 완료 |
| C3 | 대운 시작일 옵션 | 대운수 환산 규칙(3일 = 1년)과 절기 기준을 선택 가능하게 | 소 |
| C4 | 12운성 | 일간과 지지의 관계. 학파 차이가 작은 표준 표만 | 소 |
| C5 | 합충형해 | 천간합, 지지 육합/삼합/충. 판정 규칙만 | 중 |
| C6 | 영문 README, CHANGELOG | 외국어 사용자 유입과 변경 이력 | 소 |
| C7 | CI 배지, 릴리스 자동화 | GitHub Actions로 테스트와 `npm publish` | 소 |
| C8 | LLM 친화 출력 | 결과를 짧은 텍스트나 JSON으로 요약하는 함수 | 소 |
| C9 | CJS 번들 | `require`로도 쓸 수 있게 이중 배포 | 소 |

## 7. 열린 질문

1. 다음 개발의 방향: 계산 정확도(C1, C2)와 기능 확장(C4, C5) 중 무엇이 먼저인가?
2. 해석 기능을 넣는다면 라이브러리 안인가, 별도 패키지인가?
3. 1900년 이전, 2150년 이후가 필요한 사용처가 있는가?
