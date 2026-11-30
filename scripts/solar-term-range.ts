// 한국천문연구원 API가 지원하는 연도 범위를 찾는 순수 로직. 네트워크 없이 단위 테스트로 검증한다.

export interface YearRange {
  first: number
  last: number
}

export interface RangeComparison {
  // 표(저장소)의 범위
  table: YearRange
  // API에서 확인한 범위. 표의 처음이나 끝 연도가 API에서 사라졌으면 null이다.
  api: YearRange | null
  status: 'same' | 'api-wider' | 'api-narrower'
}

// 표의 처음과 끝 연도에서 바깥쪽으로 spread년까지 한 해씩 살펴서 API 범위를 구한다.
// 자료가 없는 해를 처음 만나면 거기서 멈춘다 (중간에 빈 해가 있는 경우는 따지지 않는다).
// 표의 처음이나 끝 연도에 자료가 없으면 API가 줄어든 것이다.
export async function findSupportedRange(
  hasData: (year: number) => Promise<boolean>,
  table: YearRange,
  spread: number,
): Promise<RangeComparison> {
  const firstOk = await hasData(table.first)
  const lastOk = await hasData(table.last)
  if (!firstOk || !lastOk) {
    return { table, api: null, status: 'api-narrower' }
  }
  let first = table.first
  for (let year = table.first - 1; year >= table.first - spread; year--) {
    if (!(await hasData(year))) break
    first = year
  }
  let last = table.last
  for (let year = table.last + 1; year <= table.last + spread; year++) {
    if (!(await hasData(year))) break
    last = year
  }
  const same = first === table.first && last === table.last
  return { table, api: { first, last }, status: same ? 'same' : 'api-wider' }
}
