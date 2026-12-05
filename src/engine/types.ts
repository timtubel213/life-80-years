export type CountryId = 'CN' | 'US' | 'JP' | 'KR' | 'IN' | 'DE'

export type LifeMode = 'blind' | 'parents' | 'custom'

export type Gender = 'male' | 'female'

export type FamilyClass = 'poor' | 'working' | 'middle' | 'wealthy'

export interface Anchor {
  year: number
  value: number
}

export interface StatDelta {
  health?: number
  wealth?: number
  knowledge?: number
  social?: number
  lifespan?: number
  tags?: string[]
}

export interface Stats {
  health: number
  wealth: number
  knowledge: number
  social: number
}

export interface Choice {
  id: string
  label: string
  detail: string
  delta: StatDelta
  historicalImpact?: string
}

export interface HistoryEvent {
  id: string
  year: number
  title: string
  masthead: string
  category?: 'political' | 'economic' | 'cultural' | 'technology' | 'catastrophe'
  lede: string
  countries: CountryId[] | 'ALL'
  minAge: number
  maxAge: number
  ambient: StatDelta
  choices: Choice[]
}

export interface CountryProfile {
  id: CountryId
  name: string
  nameEn: string
  flag: string
  nameOrder: 'east' | 'west'
  family: string[]
  givenFemale: string[]
  givenMale: string[]
  cities: string[]
  birthWeight: Anchor[]
  gdp: Anchor[]
  life: Anchor[]
  school: Anchor[]
  rural: Anchor[]
}

export interface InitOptions {
  seed: number
  mode: LifeMode
  parentDecade?: number
  customCountry?: CountryId
  customYear?: number
  customGender?: Gender
  customClass?: FamilyClass
}

export interface Snapshot {
  year: number
  age: number
  stats: Stats
  earnedTags: string[]
  deathYear: number
  alive: boolean
  rngState: number
  choices: Record<string, string>
}

export interface YearRecord {
  year: number
  age: number
  stats: Stats
  delta: Stats
  tags: string[]
  alive: boolean
  died: boolean
  causeOfDeath?: string
  mode: 'quiet' | 'heard' | 'choice'
  narrative: string
  headline?: string
  eventId?: string
  eventTitle?: string
  choiceId?: string
  choiceLabel?: string
  macroNote?: string
}

export interface SimState {
  seed: number
  mode: LifeMode
  parentDecade?: number
  name: string
  gender: Gender
  familyClass: FamilyClass
  countryId: CountryId
  place: string
  urban: boolean
  birthYear: number
  deathYear: number
  currentYear: number
  stats: Stats
  earnedTags: string[]
  choices: Record<string, string>
  records: YearRecord[]
  snapshots: Record<number, Snapshot>
  alive: boolean
  ended: boolean
  causeOfDeath?: string
}

export interface LifeRun {
  seed: number
  mode: LifeMode
  parentDecade?: number
  name: string
  gender: Gender
  familyClass: FamilyClass
  countryId: CountryId
  place: string
  urban: boolean
  birthYear: number
  deathYear: number
  endYear: number
  alive: boolean
  stats: Stats
  records: YearRecord[]
  choices: Record<string, string>
  snapshots: Record<number, Snapshot>
  tags: string[]
  causeOfDeath?: string
  epitaph: string
}

export interface AdvanceResult {
  state: SimState
  needsChoice?: HistoryEvent
}

export interface BranchPoint {
  eventId: string
  eventTitle: string
  year: number
  age: number
  choiceAId: string
  choiceALabel: string
  choiceBId?: string
  choiceBLabel?: string
  availableChoices: Choice[]
}

export interface BranchComparison {
  branchYear: number
  eventTitle: string
  originalChoice: Choice
  newChoice: Choice
  runA: LifeRun
  runB: LifeRun
  lifespanDiff: number
  healthDiff: number
  wealthDiff: number
  knowledgeDiff: number
  socialDiff: number
  divergenceSummary: string
  contrastPoints: Array<{
    year: number
    age: number
    eventTitle?: string
    storyA: string
    storyB: string
    statsA: Stats
    statsB: Stats
  }>
}
