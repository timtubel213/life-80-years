import { findEvent } from '../data/historyData.ts'
import { mixSeed } from './prng.ts'
import { advanceOneYear, finalizeLifeRun } from './simulator.ts'
import type {
  BranchComparison,
  BranchPoint,
  Choice,
  LifeRun,
  SimState,
  Snapshot,
} from './types.ts'

/**
 * 从一次完整的人生记录中，提取所有经历过的《时代号外》关键人生分叉抉择点
 */
export function extractBranchPoints(run: LifeRun): BranchPoint[] {
  const points: BranchPoint[] = []

  for (const record of run.records) {
    if (record.mode === 'choice' && record.eventId && record.choiceId) {
      const event = findEvent(record.eventId)
      if (event) {
        const choiceA = event.choices.find((c) => c.id === record.choiceId)
        points.push({
          eventId: event.id,
          eventTitle: event.title,
          year: record.year,
          age: record.age,
          choiceAId: record.choiceId,
          choiceALabel: choiceA ? choiceA.label : record.choiceLabel || '已选决策',
          availableChoices: event.choices,
        })
      }
    }
  }

  return points
}

/**
 * 核心机制：从快照回溯并重算平行世界（Branch B）
 * @param originalRun 原人生（Branch A）
 * @param branchYear 分叉发生年份
 * @param newChoiceId 在该年份选定的新抉择 ID
 */
export function branchAndRerun(
  originalRun: LifeRun,
  branchYear: number,
  newChoiceId: string,
): LifeRun {
  // 1. 寻找分叉发生前一年快照（若分叉年就是出生年，取出生快照）
  const previousYear = branchYear - 1
  let baseSnapshot: Snapshot | undefined = originalRun.snapshots[previousYear]

  if (!baseSnapshot) {
    baseSnapshot = originalRun.snapshots[branchYear]
  }

  if (!baseSnapshot) {
    throw new Error(`未找到年份 ${branchYear} 的前置快照，无法回溯重算。`)
  }

  // 派生分支种子，保证平行世界既继承了原人格，又产生分叉波纹
  const branchSeed = mixSeed(originalRun.seed, branchYear, 0x5e5e)

  // 2. 截断原记录至 previousYear
  const preservedRecords = originalRun.records.filter((r) => r.year <= previousYear)
  const preservedSnapshots: Record<number, Snapshot> = {}
  for (const [yStr, snap] of Object.entries(originalRun.snapshots)) {
    const y = Number(yStr)
    if (y <= previousYear) {
      preservedSnapshots[y] = { ...snap }
    }
  }

  // 复制原有的历史抉择，但将分叉年事件决策修改为 newChoiceId
  const branchChoices: Record<string, string> = {}
  for (const [eid, cid] of Object.entries(originalRun.choices)) {
    branchChoices[eid] = cid
  }

  // 确定分叉年的 eventId
  const branchEventRecord = originalRun.records.find((r) => r.year === branchYear)
  if (branchEventRecord?.eventId) {
    branchChoices[branchEventRecord.eventId] = newChoiceId
  }

  // 3. 构建新的 SimState 状态机
  const simState: SimState = {
    seed: branchSeed,
    mode: originalRun.mode,
    parentDecade: originalRun.parentDecade,
    name: originalRun.name,
    gender: originalRun.gender,
    familyClass: originalRun.familyClass,
    countryId: originalRun.countryId,
    place: originalRun.place,
    urban: originalRun.urban,
    birthYear: originalRun.birthYear,
    deathYear: baseSnapshot.deathYear,
    currentYear: previousYear,
    stats: { ...baseSnapshot.stats },
    earnedTags: [...baseSnapshot.earnedTags],
    choices: branchChoices,
    records: preservedRecords.map((r) => ({ ...r })),
    snapshots: preservedSnapshots,
    alive: true,
    ended: false,
  }

  // 4. 从 branchYear 开始自动推演后续所有年份直到 2026 或寿终
  while (!simState.ended && simState.alive) {
    advanceOneYear(simState, true)
  }

  // 5. 生成平行人生的 LifeRun
  return finalizeLifeRun(simState)
}

/**
 * 双轨对比分析器：生成 Branch A（原人生）与 Branch B（平行人生）的对照数据
 */
export function compareLifeRuns(
  runA: LifeRun,
  runB: LifeRun,
  branchYear: number,
): BranchComparison {
  const branchRecordA = runA.records.find((r) => r.year === branchYear)
  const branchRecordB = runB.records.find((r) => r.year === branchYear)

  const event = branchRecordA?.eventId ? findEvent(branchRecordA.eventId) : undefined
  const eventTitle = event ? event.title : branchRecordA?.eventTitle || `${branchYear}年抉择`

  const choiceA: Choice =
    event?.choices.find((c) => c.id === branchRecordA?.choiceId) || {
      id: branchRecordA?.choiceId || 'A',
      label: branchRecordA?.choiceLabel || '原选择',
      detail: '',
      delta: {},
    }

  const choiceB: Choice =
    event?.choices.find((c) => c.id === branchRecordB?.choiceId) || {
      id: branchRecordB?.choiceId || 'B',
      label: branchRecordB?.choiceLabel || '新选择',
      detail: '',
      delta: {},
    }

  const lifespanA = runA.endYear - runA.birthYear
  const lifespanB = runB.endYear - runB.birthYear
  const lifespanDiff = lifespanB - lifespanA

  const healthDiff = runB.stats.health - runA.stats.health
  const wealthDiff = runB.stats.wealth - runA.stats.wealth
  const knowledgeDiff = runB.stats.knowledge - runA.stats.knowledge
  const socialDiff = runB.stats.social - runA.stats.social

  // 生成命运走向差异文学性总评
  let divergenceSummary = ''
  if (wealthDiff >= 15) {
    divergenceSummary += `平行世界的抉择让你在财富分位数上大幅跃升（+${wealthDiff}%），抓住了关键历史风口；`
  } else if (wealthDiff <= -15) {
    divergenceSummary += `平行世界的道路虽财富积累略逊（${wealthDiff}%），但走向了更为质朴内敛的生活；`
  } else {
    divergenceSummary += `两条道路在物质层面上旗鼓相当；`
  }

  if (knowledgeDiff >= 12) {
    divergenceSummary += `在学术与见识上达到了极高的造诣（+${knowledgeDiff}）；`
  } else if (socialDiff >= 12) {
    divergenceSummary += `在人际与社会凝聚力上积累了无与伦比的深厚声望（+${socialDiff}）；`
  }

  if (lifespanDiff > 5) {
    divergenceSummary += `寿命比原世界延长了 ${lifespanDiff} 载寒暑，看尽了更辽阔的时代晚景。`
  } else if (lifespanDiff < -5) {
    divergenceSummary += `因平行世界的剧烈付出或坎坷，提前 ${Math.abs(lifespanDiff)} 年落幕，化作燃烧的流星。`
  } else {
    divergenceSummary += `两段人生的岁月年轮几乎重合，却在生命的纹理上开出了截然不同的花朵。`
  }

  // 提取从分叉年开始的关键对比节点（每 5~10 年或遇到重大历史事件）
  const allYears = Array.from(
    new Set([...runA.records.map((r) => r.year), ...runB.records.map((r) => r.year)]),
  ).filter((y) => y >= branchYear).sort((a, b) => a - b)

  const contrastPoints: BranchComparison['contrastPoints'] = []

  for (const y of allYears) {
    const recA = runA.records.find((r) => r.year === y)
    const recB = runB.records.find((r) => r.year === y)

    const isBranchYear = y === branchYear
    const isMajor = recA?.mode === 'choice' || recB?.mode === 'choice'
    const isFiveYear = (y - runA.birthYear) % 5 === 0
    const isEnd = y === runA.endYear || y === runB.endYear || y === 2026

    if (isBranchYear || isMajor || isFiveYear || isEnd) {
      contrastPoints.push({
        year: y,
        age: y - runA.birthYear,
        eventTitle: recB?.eventTitle || recA?.eventTitle,
        storyA: recA ? (recA.choiceLabel ? `【抉择】${recA.choiceLabel}` : recA.narrative) : '（已长眠离世）',
        storyB: recB ? (recB.choiceLabel ? `【抉择】${recB.choiceLabel}` : recB.narrative) : '（已长眠离世）',
        statsA: recA ? recA.stats : runA.stats,
        statsB: recB ? recB.stats : runB.stats,
      })
    }
  }

  return {
    branchYear,
    eventTitle,
    originalChoice: choiceA,
    newChoice: choiceB,
    runA,
    runB,
    lifespanDiff,
    healthDiff,
    wealthDiff,
    knowledgeDiff,
    socialDiff,
    divergenceSummary,
    contrastPoints,
  }
}
