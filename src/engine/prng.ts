/**
 * 确定性伪随机数发生器（Seeded PRNG）。
 * 出生抽签走一条连续的 SeededRng(seed)。
 * 此后每一年的个人与环境随机由 mixSeed(seed, year) 重生，
 * 确保同一种子在相同年份的基准波动绝对确定，
 * 分叉时通过快照结转属性与改变决策向后扩散平行世界。
 */
export class SeededRng {
  private s: number

  constructor(seed: number) {
    const normalized = seed >>> 0
    this.s = normalized === 0 ? 0x6d2b79f5 : normalized
  }

  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  int(max: number): number {
    if (max <= 1) return 0
    return Math.floor(this.next() * max)
  }

  float(min: number, max: number): number {
    return min + this.next() * (max - min)
  }

  bool(prob = 0.5): boolean {
    return this.next() < prob
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Cannot pick from empty array')
    return items[this.int(items.length)]
  }

  weightedPick<T>(items: readonly T[], weights: readonly number[]): T {
    if (items.length === 0) throw new Error('Cannot pick from empty array')
    let total = 0
    for (let i = 0; i < weights.length; i += 1) {
      total += Math.max(0, weights[i])
    }
    if (total <= 0) return this.pick(items)
    const threshold = this.next() * total
    let running = 0
    for (let i = 0; i < items.length; i += 1) {
      running += Math.max(0, weights[i])
      if (threshold <= running) {
        return items[i]
      }
    }
    return items[items.length - 1]
  }

  /** Box-Muller 正态分布变换 */
  normal(mean = 0, std = 1): number {
    const u1 = Math.max(1e-7, this.next())
    const u2 = this.next()
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)
    return mean + z0 * std
  }

  get state(): number {
    return this.s >>> 0
  }

  static fromState(state: number): SeededRng {
    const rng = new SeededRng(1)
    rng.s = state >>> 0 || 0x6d2b79f5
    return rng
  }
}

export function mixSeed(seed: number, salt: number, extra = 0x9e3779b1): number {
  let x = (seed ^ Math.imul(salt >>> 0, extra)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  const mixed = (x ^ (x >>> 16)) >>> 0
  return mixed === 0 ? 1 : mixed
}

export function hashString(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function randomSeed(): number {
  const buffer = new Uint32Array(1)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buffer)
    return buffer[0] || 1
  }
  return Math.floor(Math.random() * 0xffffffff) || 1
}

export function archiveNo(seed: number): string {
  return seed.toString(16).padStart(8, '0').toUpperCase()
}
