// 8자(FourPillars)를 오행, 십성, 지장간으로 풀어 준다. 해석 문구는 만들지 않고 계산한 값만 돌려준다.

import {
  ELEMENTS,
  type FiveElement,
  getBranchElement,
  getHiddenStems,
  getMainStem,
  getStemElement,
  getStemPolarity,
  getTenGod,
  type HiddenStemRole,
  type Polarity,
  TEN_GODS,
  type TenGod,
} from './five-elements'
import type { EarthlyBranch, HeavenlyStem, Pillar } from './ganzhi'
import type { FourPillars } from './saju'

export interface StemAnalysis {
  stem: HeavenlyStem
  element: FiveElement
  polarity: Polarity
  // 일간 기준 십성. 일주의 천간(일간 자신)은 null이다.
  tenGod: TenGod | null
}

export interface HiddenStemAnalysis {
  stem: HeavenlyStem
  role: HiddenStemRole
  element: FiveElement
  tenGod: TenGod
}

export interface BranchAnalysis {
  branch: EarthlyBranch
  element: FiveElement
  // 지지의 정기(본기) 천간으로 읽은 십성
  tenGod: TenGod
  hiddenStems: HiddenStemAnalysis[]
}

export interface PillarAnalysis {
  stem: StemAnalysis
  branch: BranchAnalysis
}

export interface SajuAnalysis {
  // 일간(일주의 천간). 모든 십성의 기준이다.
  dayMaster: HeavenlyStem
  pillars: {
    year: PillarAnalysis
    month: PillarAnalysis
    day: PillarAnalysis
    // 시각을 모르면 null이다.
    hour: PillarAnalysis | null
  }
  // 천간과 지지 글자(시각을 모르면 6글자, 알면 8글자)의 오행 개수. 지장간은 세지 않는다.
  elementCounts: Record<FiveElement, number>
  // 천간과 지지 속 지장간(여기, 중기, 정기 모두)의 오행 개수. 지지 글자 자체는 세지 않는다
  // (지지의 오행은 정기의 오행과 같아서 지지 글자까지 세면 정기가 두 번 세어진다).
  elementCountsWithHidden: Record<FiveElement, number>
  // 일간을 뺀 천간과 지지(정기 기준)의 십성 개수
  tenGodCounts: Record<TenGod, number>
  // 일간을 뺀 천간과 지지 속 지장간(여기, 중기, 정기 모두)의 십성 개수. 오행과 같은 규칙으로 세므로
  // 지지의 정기는 지장간 안에서 한 번만 센다.
  tenGodCountsWithHidden: Record<TenGod, number>
}

function emptyCounts<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>
}

function analyzePillar(dayMaster: HeavenlyStem, pillar: Pillar, isDay: boolean): PillarAnalysis {
  return {
    stem: {
      stem: pillar.stem,
      element: getStemElement(pillar.stem),
      polarity: getStemPolarity(pillar.stem),
      tenGod: isDay ? null : getTenGod(dayMaster, pillar.stem),
    },
    branch: {
      branch: pillar.branch,
      element: getBranchElement(pillar.branch),
      tenGod: getTenGod(dayMaster, getMainStem(pillar.branch)),
      hiddenStems: getHiddenStems(pillar.branch).map((hidden) => ({
        stem: hidden.stem,
        role: hidden.role,
        element: getStemElement(hidden.stem),
        tenGod: getTenGod(dayMaster, hidden.stem),
      })),
    },
  }
}

export function analyzePillars(pillars: FourPillars): SajuAnalysis {
  const dayMaster = pillars.day.stem
  const analyzed = {
    year: analyzePillar(dayMaster, pillars.year, false),
    month: analyzePillar(dayMaster, pillars.month, false),
    day: analyzePillar(dayMaster, pillars.day, true),
    hour: pillars.hour === null ? null : analyzePillar(dayMaster, pillars.hour, false),
  }
  const elementCounts = emptyCounts(ELEMENTS)
  const elementCountsWithHidden = emptyCounts(ELEMENTS)
  const tenGodCounts = emptyCounts(TEN_GODS)
  const tenGodCountsWithHidden = emptyCounts(TEN_GODS)

  for (const pillar of [analyzed.year, analyzed.month, analyzed.day, analyzed.hour]) {
    if (pillar === null) continue
    elementCounts[pillar.stem.element]++
    elementCounts[pillar.branch.element]++
    elementCountsWithHidden[pillar.stem.element]++
    if (pillar.stem.tenGod !== null) {
      tenGodCounts[pillar.stem.tenGod]++
      tenGodCountsWithHidden[pillar.stem.tenGod]++
    }
    tenGodCounts[pillar.branch.tenGod]++
    for (const hidden of pillar.branch.hiddenStems) {
      elementCountsWithHidden[hidden.element]++
      tenGodCountsWithHidden[hidden.tenGod]++
    }
  }
  return {
    dayMaster,
    pillars: analyzed,
    elementCounts,
    elementCountsWithHidden,
    tenGodCounts,
    tenGodCountsWithHidden,
  }
}
