import {
  END_YEAR,
  START_YEAR,
  birthYearWeight,
  cohortTag,
  countryById,
  eventFor,
  gdpGrowth,
  generateEpitaph,
  generateYearlyVignette,
  lifeExpectancy,
  ruralChance,
  schoolAccess,
} from '../data/historyData.ts'
import { SeededRng, mixSeed, randomSeed } from './prng.ts'
import type {
  AdvanceResult,
  CountryId,
  FamilyClass,
  Gender,
  InitOptions,
  LifeRun,
  SimState,
  Snapshot,
  StatDelta,
  Stats,
  YearRecord,
} from './types.ts'

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value))
}

function applyDelta(stats: Stats, delta: StatDelta): { next: Stats; changed: Stats } {
  const next: Stats = {
    health: clamp(stats.health + (delta.health ?? 0)),
    wealth: clamp(stats.wealth + (delta.wealth ?? 0)),
    knowledge: clamp(stats.knowledge + (delta.knowledge ?? 0)),
    social: clamp(stats.social + (delta.social ?? 0)),
  }
  const changed: Stats = {
    health: next.health - stats.health,
    wealth: next.wealth - stats.wealth,
    knowledge: next.knowledge - stats.knowledge,
    social: next.social - stats.social,
  }
  return { next, changed }
}

/**
 * 抽选出生国家（按照 1946–2026 年宏观世界人口大致权重加权）
 */
function pickCountry(rng: SeededRng, year: number): CountryId {
  const cWeights: Array<{ id: CountryId; weight: number }> = [
    { id: 'CN', weight: year < 1980 ? 28 : 22 },
    { id: 'IN', weight: year < 1980 ? 20 : 25 },
    { id: 'US', weight: 8 },
    { id: 'JP', weight: year < 1970 ? 5 : 2 },
    { id: 'DE', weight: year < 1970 ? 4 : 2 },
    { id: 'KR', weight: 2 },
  ]
  const ids = cWeights.map((c) => c.id)
  const weights = cWeights.map((c) => c.weight)
  return rng.weightedPick(ids, weights)
}

/**
 * 抽选出生年份
 */
function pickBirthYear(rng: SeededRng, mode: InitOptions['mode'], parentDecade?: number): number {
  if (mode === 'parents' && parentDecade) {
    // 父母大约在 20~38 岁之间生育，正态分布均值 26 岁
    const childAge = Math.round(rng.normal(26, 4))
    const rawYear = parentDecade + childAge
    return Math.max(START_YEAR, Math.min(END_YEAR, rawYear))
  }

  // 盲盒模式：按 1946–2026 年人口出生曲线概率抽签
  const years: number[] = []
  const weights: number[] = []
  for (let y = START_YEAR; y <= END_YEAR; y += 1) {
    years.push(y)
    weights.push(birthYearWeight(y))
  }
  return rng.weightedPick(years, weights)
}

/**
 * 生成姓名
 */
function generateName(rng: SeededRng, countryId: CountryId, gender: Gender): string {
  const profile = countryById(countryId)
  const family = rng.pick(profile.family)
  const givenList = gender === 'female' ? profile.givenFemale : profile.givenMale
  const given = rng.pick(givenList)

  if (profile.nameOrder === 'east') {
    return `${family}${given}`
  }
  return `${given} ${family}`
}

/**
 * 初始化角色人生起点状态
 */
export function createInitialLife(options: InitOptions): SimState {
  const seed = options.seed || randomSeed()
  const rng = new SeededRng(seed)

  const mode = options.mode || 'blind'
  const birthYear =
    options.customYear && options.customYear >= START_YEAR && options.customYear <= END_YEAR
      ? options.customYear
      : pickBirthYear(rng, mode, options.parentDecade)

  const countryId = options.customCountry || pickCountry(rng, birthYear)
  const profile = countryById(countryId)

  const gender: Gender = options.customGender || (rng.bool(0.5) ? 'male' : 'female')

  // 家境阶层
  const classWeights: Array<{ cls: FamilyClass; w: number }> = [
    { cls: 'poor', w: 35 },
    { cls: 'working', w: 45 },
    { cls: 'middle', w: 16 },
    { cls: 'wealthy', w: 4 },
  ]
  const familyClass: FamilyClass =
    options.customClass || rng.weightedPick(classWeights.map((c) => c.cls), classWeights.map((c) => c.w))

  // 城乡
  const isRural = rng.next() < ruralChance(countryId, birthYear)
  const place = `${rng.pick(profile.cities)}${isRural ? '郊野' : '市内'}`

  const name = generateName(rng, countryId, gender)

  // 初始四维属性 (0~100)
  let baseWealth = 30
  if (familyClass === 'poor') baseWealth = rng.float(12, 28)
  else if (familyClass === 'working') baseWealth = rng.float(32, 50)
  else if (familyClass === 'middle') baseWealth = rng.float(55, 75)
  else baseWealth = rng.float(78, 92)

  const initialStats: Stats = {
    health: Math.round(rng.float(65, 85)),
    wealth: Math.round(baseWealth),
    knowledge: Math.round(rng.float(10, 25)),
    social: Math.round(rng.float(25, 45)),
  }

  // 预期寿命计算：基准寿命 + 遗传与体质正态浮动
  const expLife = lifeExpectancy(countryId, birthYear)
  const lifeSpanNoise = rng.normal(0, 5.5)
  const classHealthBonus = familyClass === 'wealthy' ? 3 : familyClass === 'poor' ? -2 : 0
  const totalLifespan = Math.round(Math.max(38, Math.min(96, expLife + lifeSpanNoise + classHealthBonus)))
  const deathYear = birthYear + totalLifespan

  const initialTag = cohortTag(birthYear)
  const classTagMap: Record<FamilyClass, string> = {
    poor: '寒门微光',
    working: '工薪家庭',
    middle: '书香殷实',
    wealthy: '富庶门第',
  }

  const initialRecord: YearRecord = {
    year: birthYear,
    age: 0,
    stats: { ...initialStats },
    delta: { health: 0, wealth: 0, knowledge: 0, social: 0 },
    tags: [initialTag, classTagMap[familyClass], isRural ? '乡村草莽' : '城廓人家'],
    alive: true,
    died: false,
    mode: 'quiet',
    headline: `${birthYear} 岁次降生`,
    narrative: `${birthYear}年，你降生在${profile.name}${place}的一个${classTagMap[familyClass]}。天下初安，亲族于襁褓旁唤你“${name}”。`,
  }

  const snapshot0: Snapshot = {
    year: birthYear,
    age: 0,
    stats: { ...initialStats },
    earnedTags: [...initialRecord.tags],
    deathYear,
    alive: true,
    rngState: rng.state,
    choices: {},
  }

  return {
    seed,
    mode,
    parentDecade: options.parentDecade,
    name,
    gender,
    familyClass,
    countryId,
    place,
    urban: !isRural,
    birthYear,
    deathYear,
    currentYear: birthYear,
    stats: initialStats,
    earnedTags: [...initialRecord.tags],
    choices: {},
    records: [initialRecord],
    snapshots: { [birthYear]: snapshot0 },
    alive: true,
    ended: false,
  }
}

/**
 * 推进一年
 * 若该年有《时代号外》历史大事件且尚未决策：
 * - 若 autoChoice=false，则挂起并返回 needsChoice 让玩家交互
 * - 若 autoChoice=true，则按确定性种子代为决策并继续
 */
export function advanceOneYear(state: SimState, autoChoice = false): AdvanceResult {
  if (state.ended || !state.alive) {
    return { state }
  }

  const nextYear = state.currentYear + 1
  const age = nextYear - state.birthYear

  // 检查是否已经超越 2026 年（战后八十年完结）
  if (nextYear > END_YEAR) {
    state.ended = true
    return { state }
  }

  // 检查该年是否有《时代号外》事件
  const event = eventFor(state.countryId, nextYear, age)

  if (event) {
    const chosenId = state.choices[event.id]
    if (!chosenId) {
      if (!autoChoice) {
        // 暂停，等待玩家在界面上做出关键抉择
        return { state, needsChoice: event }
      }
      // 自动选择第一个选项或由随机数选取
      const yearRng = new SeededRng(mixSeed(state.seed, nextYear, 0xcafe))
      const autoOption = yearRng.pick(event.choices)
      state.choices[event.id] = autoOption.id
    }
  }

  // 开始执行该年份的推演演变
  const yearSalt = mixSeed(state.seed, nextYear)
  const yearRng = new SeededRng(yearSalt)

  let currentStats = { ...state.stats }
  const yearTags: string[] = []

  let eventHeadline: string | undefined
  let eventNarrative: string | undefined
  let choiceLabel: string | undefined
  let choiceId: string | undefined

  // 1. 如果命中重大事件抉择
  if (event) {
    choiceId = state.choices[event.id]
    const chosen = event.choices.find((c) => c.id === choiceId) ?? event.choices[0]
    choiceLabel = chosen.label
    eventHeadline = `${event.title} · ${chosen.label}`
    eventNarrative = `【${event.masthead}】${event.lede}\n面对时代的浪尖，你选择了「${chosen.label}」：${chosen.detail}`

    // 叠加事件宏观环境与抉择收益
    const ambientRes = applyDelta(currentStats, event.ambient)
    currentStats = ambientRes.next

    const choiceRes = applyDelta(currentStats, chosen.delta)
    currentStats = choiceRes.next

    if (chosen.delta.lifespan) {
      state.deathYear = Math.max(state.birthYear + 10, state.deathYear + chosen.delta.lifespan)
    }

    if (chosen.delta.tags) {
      yearTags.push(...chosen.delta.tags)
    }
  } else {
    // 2. 普通年份微澜生活叙事
    const vignette = generateYearlyVignette(
      nextYear,
      age,
      state.countryId,
      state.urban,
      currentStats,
      state.familyClass,
      yearSalt,
    )
    eventHeadline = vignette.headline
    eventNarrative = vignette.narrative
  }

  // 3. 自然宏观演化与年度漂移
  // 健康衰退
  let healthDrop = 0
  if (age < 20) {
    healthDrop = yearRng.float(-0.5, 0.8) // 青年期轻微自愈
  } else if (age < 50) {
    healthDrop = yearRng.float(-1.2, -0.2)
  } else if (age < 70) {
    healthDrop = yearRng.float(-2.2, -0.8)
  } else {
    healthDrop = yearRng.float(-3.5, -1.2)
  }
  // 财富加成医疗
  if (currentStats.wealth > 75) healthDrop += 0.4
  if (currentStats.wealth < 25) healthDrop -= 0.5
  currentStats.health = clamp(currentStats.health + healthDrop)

  // 知识成长：青年受国家入学普及驱动
  if (age >= 6 && age <= 22) {
    const school = schoolAccess(state.countryId, nextYear)
    const eduBoost = school * yearRng.float(1.5, 3.8)
    currentStats.knowledge = clamp(currentStats.knowledge + eduBoost)
  } else {
    // 成年后知识自然小幅起伏
    currentStats.knowledge = clamp(currentStats.knowledge + yearRng.float(-0.3, 0.6))
  }

  // 财富分位数漂移：受 GDP 增长指数与个人知识加成
  const macroGdpG = gdpGrowth(state.countryId, nextYear)
  const personalCapability = (currentStats.knowledge - 50) * 0.05
  const wealthDrift = macroGdpG * 20 + personalCapability + yearRng.normal(0, 1.2)
  currentStats.wealth = clamp(currentStats.wealth + wealthDrift)

  // 社交人际演变
  if (age >= 18 && age <= 55) {
    currentStats.social = clamp(currentStats.social + yearRng.float(-0.8, 1.2))
  } else {
    currentStats.social = clamp(currentStats.social + yearRng.float(-1.2, 0.4))
  }

  // 4. 生死判定
  let died = false
  let causeOfDeath: string | undefined

  if (currentStats.health <= 0) {
    died = true
    causeOfDeath = age < 30 ? '少年抱恙早夭' : age < 60 ? '积劳成疾猝逝' : '大病不起离世'
  } else if (nextYear >= state.deathYear) {
    died = true
    causeOfDeath = '自然大限寿终正寝'
  }

  const deltaStats: Stats = {
    health: Math.round(currentStats.health - state.stats.health),
    wealth: Math.round(currentStats.wealth - state.stats.wealth),
    knowledge: Math.round(currentStats.knowledge - state.stats.knowledge),
    social: Math.round(currentStats.social - state.stats.social),
  }

  // 5. 记录更新
  const record: YearRecord = {
    year: nextYear,
    age,
    stats: {
      health: Math.round(currentStats.health),
      wealth: Math.round(currentStats.wealth),
      knowledge: Math.round(currentStats.knowledge),
      social: Math.round(currentStats.social),
    },
    delta: deltaStats,
    tags: yearTags,
    alive: !died,
    died,
    causeOfDeath,
    mode: event ? 'choice' : 'quiet',
    headline: eventHeadline,
    narrative: eventNarrative || '',
    eventId: event?.id,
    eventTitle: event?.title,
    choiceId,
    choiceLabel,
  }

  state.currentYear = nextYear
  state.stats = record.stats
  if (yearTags.length > 0) {
    state.earnedTags.push(...yearTags)
  }
  state.records.push(record)

  if (died) {
    state.alive = false
    state.ended = true
    state.causeOfDeath = causeOfDeath
  } else if (nextYear >= END_YEAR) {
    state.ended = true
  }

  // 保存快照
  const snapshot: Snapshot = {
    year: nextYear,
    age,
    stats: { ...record.stats },
    earnedTags: [...state.earnedTags],
    deathYear: state.deathYear,
    alive: state.alive,
    rngState: yearRng.state,
    choices: { ...state.choices },
  }
  state.snapshots[nextYear] = snapshot

  return { state }
}

/**
 * 玩家做出抉择后，继续推演该年
 */
export function chooseEventOption(state: SimState, eventId: string, choiceId: string): AdvanceResult {
  state.choices[eventId] = choiceId
  return advanceOneYear(state, false)
}

/**
 * 自动快进推演直到下一个《时代号外》抉择点或生命终点
 */
export function advanceToNextEventOrEnd(state: SimState): AdvanceResult {
  while (!state.ended && state.alive) {
    const res = advanceOneYear(state, false)
    if (res.needsChoice || state.ended) {
      return res
    }
  }
  return { state }
}

/**
 * 结算整个人生，生成 LifeRun 数据包与史诗评语
 */
export function finalizeLifeRun(state: SimState): LifeRun {
  const epitaph = generateEpitaph(
    state.stats,
    state.birthYear,
    state.currentYear,
    state.alive,
    state.countryId,
    state.earnedTags,
  )

  return {
    seed: state.seed,
    mode: state.mode,
    parentDecade: state.parentDecade,
    name: state.name,
    gender: state.gender,
    familyClass: state.familyClass,
    countryId: state.countryId,
    place: state.place,
    urban: state.urban,
    birthYear: state.birthYear,
    deathYear: state.deathYear,
    endYear: state.currentYear,
    alive: state.alive,
    stats: { ...state.stats },
    records: [...state.records],
    choices: { ...state.choices },
    snapshots: { ...state.snapshots },
    tags: Array.from(new Set(state.earnedTags)),
    causeOfDeath: state.causeOfDeath,
    epitaph,
  }
}
