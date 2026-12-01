# 프로젝트 지침

이 파일은 하네스가 아니라 이 레포가 직접 관리하는 규칙입니다.
스킬과 에이전트는 이 문서에 적힌 규칙을 기본 규칙보다 먼저 따릅니다.

## 규칙이 비어 있을 때 (에이전트에게)

커밋, 브랜치, PR 규칙 칸이 비어 있으면 형식을 임의로 정하지 않는다.

- 사용자가 처음 만든 커밋 메시지(또는 PR 제목)의 형식을 이 프로젝트의 규칙으로 삼는다.
- 형식을 정리해서 사용자에게 보여 주고, 확인받은 뒤에 이 문서의 빈칸에 적는다.
- 아직 커밋이 없으면 첫 커밋 메시지는 사용자에게 정해 달라고 하거나, 제안해서 사용자가 고치게 한다. 혼자 정하지 않는다.
- 이미 채워진 칸은 사용자가 바꾸라고 하기 전에는 고치지 않는다.
- PR 본문은 `.github/PULL_REQUEST_TEMPLATE.md`가 있으면 그것을 따른다. 없으면 제목 형식만 기록한다.

## 프로젝트 개요

- 이름: manseryeok
- 한 줄 설명: 사주 8자와 대운, 세운, 월운을 계산하는 TypeScript 만세력 라이브러리
- 기술 스택: TypeScript, ESM, 의존성 없음, vitest, tsup

## 이슈 규칙

- 제목: `[영역] 문제 또는 할 일`. 대괄호 안에는 이슈의 성격을 적는다. (예: `[버그] 절기 경계에서 월주가 틀림`, `[기능] 대운 계산 추가`)
- 본문은 아래 섹션을 이 순서로 쓴다.
  - `## 📌 작업 내용`: 무엇을 하는지, 왜 하는지
  - `## 🎯 목표`: 끝났을 때 달라지는 점
  - `## 💻 세부 개발 내용`: 구체적인 작업 목록
  - `## 🧪 테스트 방법`: 확인하는 방법
  - `## 📝 기타 참고 사항`: 관련 링크와 메모

## 커밋 규칙

- 형식: `type: 설명` (예: `feat: 대운 계산 추가`, `fix: 입춘 직전 연주 오류 수정`)
- 타입: `feat`, `fix`. 그 밖에 `docs`, `chore`, `refactor`, `test`를 쓴다.
- 언어와 문체: 한국어, 명사형으로 끝낸다 (`~추가`, `~수정`)
- 본문 사용 여부: 쓰지 않는다. 제목 한 줄만 쓴다.
- AI 공동 저자 표기 여부: 하지 않는다.

## 브랜치 규칙

- 기본 브랜치: main
- 작업 브랜치 이름 형식: `<type>/<이슈 번호>-<영문 kebab-case 설명>` (예: `feat/93-risk-assessment-async-response`, `fix/58-revert-assessment-timeout`)

## PR 규칙

- 제목 형식: `[type] 설명 - #이슈번호`. type은 커밋 규칙의 타입을 쓴다. (예: `[feat] 대운 계산 추가 - #12`, `[fix] 입춘 직전 연주 오류 수정 - #30`)
- 본문에 꼭 들어갈 항목: `.github/PULL_REQUEST_TEMPLATE.md`의 양식을 그대로 따른다. 관련 링크에는 `closes #이슈번호`를 적는다.
- 검사: 제목, 브랜치 이름, 본문, 커밋 메시지는 CI의 `pr-rules`가 자동으로 검사한다. 템플릿 문구를 그대로 두거나 이슈 번호가 맞지 않으면 실패한다.

## 개발 명령

- 타입 체크: `npm run typecheck`
- 린트와 포맷 검사: `npm run lint` (자동 수정은 `npm run lint:fix`)
- 테스트: `npm test`
- 빌드: `npm run build`
- 패키지 검사(런타임 의존성, 배포 파일): `npm run check:package` (빌드한 뒤에 실행한다)
- PR 규칙 검사: CI의 `pr-rules`가 `npm run check:pr`로 실행한다. 규칙은 `scripts/pr-rules.ts`에 있다.
- 절기 표 다시 만들기: `npm run fetch:solar-terms` (인자 없이 실행하면 지금 표와 같은 범위로 만든다. 한국천문연구원 API 키가 `.env`의 `KASI_SERVICE_KEY`에 있어야 한다)
- 절기 표 범위 확인: `npm run check:solar-term-range` (API가 표보다 넓으면 종료 코드 3, 같으면 0)
- 태양 황경 계산 데이터 다시 만들기: `node scripts/extract-vsop87.ts <VSOP87D.ear 경로>` (원본은 IMCCE에서 받는다. 저장소에 넣지 않는다)

## 절기 표 갱신 절차

한국천문연구원 24절기 API는 지금 1920~2028년만 지원한다. 지원 연도가 늘어나면 표를 늘려서 표 밖 계산값 구간을 줄인다.

1. `npm run check:solar-term-range`로 API 범위를 확인한다. 표를 늘릴 수 있으면(종료 코드 3) 출력된 명령을 쓴다.
2. `npm run fetch:solar-terms -- --from <첫 연도> --to <끝 연도> --out src/data/solar-terms.generated.ts`로 표를 다시 만든다. 검증을 통과하지 못한 연도가 있으면 파일을 쓰지 않는다.
   `fetch-solar-terms.ts`의 기본 범위는 지금 표의 처음과 끝 연도에서 읽으므로, 표를 늘린 뒤에는 인자 없이 `npm run fetch:solar-terms`를 실행해도 늘어난 범위 그대로 다시 만들고 표가 줄지 않는다. 지금 표와 다른 범위는 `--out`을 꼭 지정해야 한다.
3. `npm test`가 실패하는 곳의 숫자를 고친다. 표의 처음과 끝, 연도 수, 표 밖 연도를 가정한 테스트에 숫자가 들어 있다.
   (`test/solar-terms.test.ts`, `test/solar-term-calculation.test.ts`, `test/major-luck.test.ts`, `test/saju.test.ts`, `test/year-month-pillar.test.ts`, 세운과 월운 테스트 등)
4. 계산값과 표를 비교하는 테스트(`test/solar-term-calculation.test.ts`)가 표가 늘어난 연도에서도 통과하는지 확인하고, 표 밖 구간의 오차 설명(함수 주석, README)을 새 범위로 고친다.
5. 한 PR로 올리고, 본문에 새 범위와 계산값 비교 결과를 적는다.

## 코드 스타일

- 포맷과 린트는 `biome.json` 설정을 따른다.
- 공개 API(export)에는 타입을 명시한다. (`isolatedDeclarations`가 강제한다.)

## 하지 말 것

- 런타임 의존성(`dependencies`)을 추가하지 않는다.
- `.env`와 API 키를 커밋하거나 출력하지 않는다. 키는 채팅에도 붙이지 않는다.
- `src/data/*.generated.ts`를 손으로 고치지 않는다. 고칠 일이 있으면 생성 스크립트를 고쳐 다시 만든다.
