import {
  END_YEAR,
  START_YEAR,
  birthYearWeight,
  cohortTag,
  countryById,
  eventFor,
  gdpGrowth,
  generateEpitaph,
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
    const childAge = Math.round(rng.normal(26, 4))
    const rawYear = parentDecade + childAge
    return Math.max(START_YEAR, Math.min(END_YEAR, rawYear))
  }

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

  const classWeights: Array<{ cls: FamilyClass; w: number }> = [
    { cls: 'poor', w: 35 },
    { cls: 'working', w: 45 },
    { cls: 'middle', w: 16 },
    { cls: 'wealthy', w: 4 },
  ]
  const familyClass: FamilyClass =
    options.customClass || rng.weightedPick(classWeights.map((c) => c.cls), classWeights.map((c) => c.w))

  const isRural = rng.next() < ruralChance(countryId, birthYear)
  const place = `${rng.pick(profile.cities)}${isRural ? '郊野' : '市内'}`

  const name = generateName(rng, countryId, gender)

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
 * 严格按国别文化隔离、年龄阶段与性别过滤的日常微澜叙事生成器
 */
function generateCulturalVignette(
  countryId: CountryId,
  gender: Gender,
  age: number,
  urban: boolean,
  _familyClass: FamilyClass,
  year: number,
  salt: number,
): { headline: string; narrative: string } {
  let ageGroup = 'youth'
  if (age <= 2) ageGroup = 'infant'
  else if (age <= 5) ageGroup = 'toddler'
  else if (age <= 12) ageGroup = 'child'
  else if (age <= 18) ageGroup = 'teen'
  else if (age <= 35) ageGroup = 'youth'
  else if (age <= 59) ageGroup = 'middle'
  else ageGroup = 'elderly'

  const pools: Record<string, Record<string, Array<{ h: string; n: string }>>> = {
    US: {
      infant: [
        { h: '美式婴儿房安睡', n: `${year}年，你在${urban ? '休斯敦或芝加哥' : '美国小镇'}的婴儿床里安睡，父母在一旁冲泡配方奶粉。` },
        { h: '温馨摇篮曲', n: `${year}年，母亲在洒满阳光的卧室里轻轻摇着婴儿摇篮，哼唱着轻柔的催眠曲。` },
      ],
      toddler: [
        { h: '社区公园秋千', n: `${year}年，父亲推着婴儿车带你在充满绿意的社区公园散步，草坪上微风拂面。` },
        { h: '客厅积木时光', n: `${year}年，你坐在柔软的地毯上专注地堆砌彩色积木，身旁的小熊玩偶陪伴着你。` },
      ],
      child: [
        { h: '黄色校车出行', n: `${year}年清晨，你背着双肩包登上标志性的黄色校车，开启一天的美式小学生活。` },
        { h: '棒球手套与草地', n: `${year}年周末，你在社区草坪上和小伙伴练习投接棒球，夕阳把你们的影子拉得很长。` },
        { h: '万圣节南瓜灯', n: `${year}年金秋，你和邻居的孩子们一起雕刻南瓜灯，挨家挨户收集糖果。` },
      ],
      teen: [
        { h: '高中金属储物柜', n: `${year}年，你在美式高中的金属储物柜前整理课本，准备去上科学课。` },
        { h: '周五美式橄榄球', n: `${year}年秋季周五夜晚，全校师生齐聚球场观看美式橄榄球赛，呐喊声此起彼伏。` },
        { h: '青少年驾照练习', n: `${year}年，你通过了笔试并在父母指导下练习驾驶汽车，体验到即将成年出行的自由。` },
      ],
      youth: [
        { h: '大学校园草坪', n: `${year}年，你在大学草坪上与同学们讨论学术论文，图书馆的咖啡香伴随着整个下午。` },
        { h: '城市合租公寓', n: `${year}年，你搬进城市里的第一间合租公寓，开始了独立承担房租与日常开销的生活。` },
        { h: '户外草坪婚礼', n: `${year}年，在亲朋好友的见证下，你在户外草坪举行了温馨浪漫的婚礼，组建了美式小家庭。` },
      ],
      middle: [
        { h: '郊区住宅与SUV', n: `${year}年，你背负着郊区住宅的按揭贷款，每天驾驶着SUV送孩子参加周末训练。` },
        { h: '感恩节火鸡晚宴', n: `${year}年感恩节傍晚，全家人围坐在长桌旁享用烤火鸡，数算着过去一年的感恩与收获。` },
        { h: '公司核心项目', n: `${year}年，凭借出色的专业能力与沟通技巧，你晋升为公司核心业务主管。` },
      ],
      elderly: [
        { h: '阳光退休生活', n: `${year}年，你退休后在舒适的社区安享晚年，清晨在林荫道漫步，修剪庭院花草。` },
        { h: '节假日儿孙探望', n: `${year}年节假日，儿孙们从各地赶回家中探望，满屋的欢声笑语让你的晚年倍感温馨。` },
      ],
    },
    JP: {
      infant: [
        { h: '榻榻米上的童年', n: `${year}年，你在铺着榻榻米的日式房间里安睡，母亲在一旁细心照料。` },
        { h: '春日樱花摇篮', n: `${year}年春天，樱花花瓣随风飘落在你的婴儿车上，周围是一片宁静的住宅区。` },
      ],
      toddler: [
        { h: '母亲背上的温情', n: `${year}年，年轻的母亲将你背在背上，在安静的日式街道旁漫步。` },
      ],
      child: [
        { h: 'ランドセル书包', n: `${year}年，你背着标志性的日本小学生双肩包，和同班同学结伴走在登校班的路上。` },
        { h: '夏日祭典烟花', n: `${year}年盛夏，你穿着传统浴衣参加神社的夏日祭典，手里拿着棉花糖看烟花绽放。` },
      ],
      teen: [
        { h: '放学部活社团', n: `${year}年放学后，你参加了学校的社团活动，挥洒着少年的汗水与热血。` },
        { h: '深夜书桌备考', n: `${year}年备考期间，你深夜在书桌前苦读，累了就喝一瓶绿茶提神。` },
      ],
      youth: [
        { h: '满员电车通勤', n: `${year}年清晨，你挤上开往写字楼的满员电车，开启了日本上班族的职业生涯。` },
        { h: '居酒屋职场聚会', n: `${year}年下班后，你和同事一同前往街角的居酒屋聚餐饮酒，畅谈职场见闻。` },
      ],
      middle: [
        { h: '新干线商务出差', n: `${year}年，你频繁乘坐新干线前往各大城市出差，成为公司中流砥柱。` },
        { h: '温泉家庭旅行', n: `${year}年周末，你带着全家人前往温泉度假区，享受难得的放松时光。` },
      ],
      elderly: [
        { h: '庭院盆栽茶道', n: `${year}年，你退休后在家中悉心修剪盆栽，品茶静心，享受宁静安详的晚年。` },
        { h: '社区公园散步', n: `${year}年午后，你在公园漫步，看着孙辈在树下嬉戏。` },
      ],
    },
    KR: {
      infant: [
        { h: '温热地暖摇篮', n: `${year}年，你在韩国传统的暖炕房间里安睡，母亲哼唱着温情的民谣。` },
      ],
      toddler: [
        { h: '首尔街巷学步', n: `${year}年，你在首尔安静的小巷里摇晃着学步，家人在一旁温柔鼓励。` },
      ],
      child: [
        { h: '跆拳道与放学路', n: `${year}年放学后，你换上道服去道场练习跆拳道，顺便吃一串辣炒年糕。` },
      ],
      teen: [
        { h: '深夜学院自习', n: `${year}年，面对激烈的升学竞争，你每天深夜才从学院自习结束回家。` },
      ],
      youth: [
        { h: '首尔校园与招聘', n: `${year}年，你从大学毕业，穿着正装参加各大企业的公开招聘面试。` },
        { h: '汉江边夜跑排压', n: `${year}年夜晚，你在汉江公园慢跑排解工作压力，欣赏首尔璀璨夜景。` },
      ],
      middle: [
        { h: '公寓小区与中秋', n: `${year}年秋夕，你驱车带着家人返回老家探亲，准备丰盛的节日晚宴。` },
      ],
      elderly: [
        { h: '登山与老年中心', n: `${year}年，你退休后经常与老友结伴登山，在老年活动中心下棋品茶。` },
      ],
    },
    IN: {
      infant: [
        { h: '大家庭院落婴儿', n: `${year}年，你在印度的大家庭院子里成长，周围环绕着亲族的关爱。` },
      ],
      toddler: [
        { h: '庭院嬉戏时光', n: `${year}年，你在阳光洒满的院子里和家人嬉戏，欢声笑语不断。` },
      ],
      child: [
        { h: '街头板球比赛', n: `${year}年傍晚，你在尘土飞扬的街头和孩子们用简易球棒打板球。` },
      ],
      teen: [
        { h: '学业竞争与辅导', n: `${year}年，你为了备战入学考试，参加了密集的辅导班学习。` },
      ],
      youth: [
        { h: 'IT园区与职场', n: `${year}年，你进入班加罗尔或孟买的现代化园区工作，融入技术浪潮。` },
      ],
      middle: [
        { h: '盛大排灯节筹备', n: `${year}年排灯节期间，你和家人精心布置房屋并点燃油灯，迎接吉祥。` },
      ],
      elderly: [
        { h: '阳台晨读清茶', n: `${year}年清晨，你在阳台静坐、品茶、阅读报纸，享受平静的晚年时光。` },
      ],
    },
    DE: {
      infant: [
        { h: '德式木质婴儿房', n: `${year}年，你在温馨的育儿房里安睡，父母推着婴儿车在城市公园漫步。` },
      ],
      toddler: [
        { h: '公园绿地学步', n: `${year}年，你在绿树成荫的公园草坪上摇晃着迈开第一步。` },
      ],
      child: [
        { h: '入学糖果纸锥', n: `${year}年开学第一天，你抱着装满糖果的大纸锥走进小学。` },
      ],
      teen: [
        { h: '双元制职业规划', n: `${year}年，你在中学毕业后开始了解双元制职业培训或升学路径。` },
      ],
      youth: [
        { h: '历史名城大学生活', n: `${year}年，你在大学求学，与室友在合租公寓中共同生活。` },
      ],
      middle: [
        { h: '高速公路通勤', n: `${year}年，你驾驶汽车在高速公路上准时通勤，在工程或制造领域担任要职。` },
      ],
      elderly: [
        { h: '花园绿地休闲', n: `${year}年，你退休后在私家花园里侍弄花草，或前往阿尔卑斯山麓度假。` },
      ],
    },
    CN: {
      infant: [
        { h: '襁褓乳香', n: `${year}年，你在${urban ? '城市红砖房' : '乡村土坯房'}的摇篮里发出第一声啼哭，家人悉心照顾。` },
        { h: '温热米糊时光', n: `${year}年，你开始尝试添加辅食，在父母的呵护下一天天长大。` },
      ],
      toddler: [
        { h: '蹒跚学步院落', n: `${year}年，你扶着门槛在院子里歪歪扭扭学走路，全家人满眼欢喜。` },
      ],
      child: [
        { h: '红领巾与操场', n: `${year}年，你在庄严的国旗下戴上红领巾，课间在操场和伙伴玩跳房子。` },
        { h: '露天黑白电影', n: `${year}年，街道放映露天电影，你早早搬着小板凳去占座。` },
      ],
      teen: [
        { h: '中高考台灯苦读', n: `${year}年备考期间，陪伴你的是昏黄的台灯与厚厚的习题集。` },
        { h: '单车青葱岁月', n: `${year}年傍晚，你骑着单车穿过林荫道，铃声清脆，青春无畏。` },
      ],
      youth: [
        { h: '初入职场与成家', n: `${year}年，你领到了第一份薪水，并在亲友祝福下组建了自己的小家庭。` },
        { h: '集体宿舍夜谈', n: `${year}年深夜，宿舍里灯火通明，年轻人畅谈理想与未来。` },
      ],
      middle: [
        { h: '中流砥柱与房贷', n: `${year}年，你挑起家庭与职场重担，陪伴孩子升学，体会到岁月的厚重。` },
        { h: '体检与健康保养', n: `${year}年公司体检后，你开始注重作息与锻炼，周末雷打不动去公园跑步。` },
      ],
      elderly: [
        { h: '公园太极与书法', n: `${year}年退休后，你在公园打太极拳，在老年大学挥毫泼墨。` },
        { h: '儿孙膝下承欢', n: `${year}年周末，儿女带着孙辈回家团聚，满屋欢声笑语。` },
      ],
    },
  }

  const countryPools = pools[countryId] || pools.US
  const agePool = countryPools[ageGroup] || countryPools.youth || [{ h: '岁岁平安', n: `${year}年，你的生活平稳流淌，岁月静好。` }]

  const hash = Math.abs(Math.sin(salt * 997 + year * 31 + age * 17) * 100000)
  const index = Math.floor(hash) % agePool.length
  let item = agePool[index]

  let narrative = item.n
  if (gender === 'female') {
    narrative = narrative.replace(/父亲/g, '父母').replace(/岳父/g, '长辈')
  }

  return { headline: item.h, narrative }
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

  // 严格按 currentYear - birthYear 计算岁数
  const nextYear = state.currentYear + 1
  const age = nextYear - state.birthYear

  // 检查是否已经超越 2026 年（战后八十年完结）
  if (nextYear > END_YEAR) {
    state.ended = true
    return { state }
  }

  // 检查该年是否有《时代号外》事件，并严格按年龄与性别过滤
  let event = eventFor(state.countryId, nextYear, age)
  if (event) {
    if (age < event.minAge || age > event.maxAge || (age <= 5 && (event.category === 'economic' || event.category === 'political' || event.category === 'technology'))) {
      event = null
    } else if (state.gender === 'female' && (
      event.title.includes('兵') || event.title.includes('征召') || event.title.includes('服役') ||
      event.lede.includes('兵') || event.lede.includes('军队') || event.lede.includes('征兵') || event.title.includes('参军')
    )) {
      event = null
    }
  }

  if (event) {
    const chosenId = state.choices[event.id]
    if (!chosenId) {
      if (!autoChoice) {
        // 暂停，等待玩家在界面上做出关键抉择
        return { state, needsChoice: event }
      }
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
    // 2. 普通年份微澜生活叙事（严格按国家文化隔离、年龄与性别过滤，相邻年份不重复）
    const vignette = generateCulturalVignette(
      state.countryId,
      state.gender,
      age,
      state.urban,
      state.familyClass,
      nextYear,
      yearSalt,
    )
    eventHeadline = vignette.headline
    eventNarrative = vignette.narrative
  }

  // 3. 自然宏观演化与年度漂移
  let healthDrop = 0
  if (age < 20) {
    healthDrop = yearRng.float(-0.5, 0.8)
  } else if (age < 50) {
    healthDrop = yearRng.float(-1.2, -0.2)
  } else if (age < 70) {
    healthDrop = yearRng.float(-2.2, -0.8)
  } else {
    healthDrop = yearRng.float(-3.5, -1.2)
  }
  if (currentStats.wealth > 75) healthDrop += 0.4
  if (currentStats.wealth < 25) healthDrop -= 0.5
  currentStats.health = clamp(currentStats.health + healthDrop)

  if (age >= 6 && age <= 22) {
    const school = schoolAccess(state.countryId, nextYear)
    const eduBoost = school * yearRng.float(1.5, 3.8)
    currentStats.knowledge = clamp(currentStats.knowledge + eduBoost)
  } else {
    currentStats.knowledge = clamp(currentStats.knowledge + yearRng.float(-0.3, 0.6))
  }

  const macroGdpG = gdpGrowth(state.countryId, nextYear)
  const personalCapability = (currentStats.knowledge - 50) * 0.05
  const wealthDrift = macroGdpG * 20 + personalCapability + yearRng.normal(0, 1.2)
  currentStats.wealth = clamp(currentStats.wealth + wealthDrift)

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
