export const XP_LEVEL_THRESHOLDS = [0, 500, 1500, 3200, 5600, 8500, 12000, 16200, 21000, 26400]
export const ACTIVE_VOCAB_TARGET = 600
const ENERGY_PER_PLANET_LEVEL = 250
const MAX_PLANET_LEVEL = 10
export const PLANET_STAGES = ['未启航', '微光萌芽', '潮汐聚能', '航线成形', '星环初现', '海湾繁星', '群山起伏', '云端跃迁', '极光澎湃', '星门开启', '生命繁盛'] as const
const REVIEWED_WORD_CREDIT = 0.25

export function levelFromXp(totalXp: number): number {
  let level = 0
  for (let index = 1; index < XP_LEVEL_THRESHOLDS.length; index += 1) {
    if (totalXp < XP_LEVEL_THRESHOLDS[index]) break
    level = index
  }
  return level
}

export function planetLevelFromEnergy(energy: number): number {
  return Math.min(MAX_PLANET_LEVEL, Math.max(0, Math.floor(energy / ENERGY_PER_PLANET_LEVEL)))
}

export function vocabMasteryScore(mastered: number, reviewed: number, target: number): number {
  const progress = mastered + reviewed * REVIEWED_WORD_CREDIT
  return Math.min(100, Math.max(0, Math.round((progress / Math.max(target, 1)) * 100)))
}

export function heatmapScale(values: number[], dailyGoal: number): number {
  const nonZero = values.filter((value) => value > 0).sort((a, b) => a - b)
  const percentile = nonZero.length === 0 ? 0 : nonZero[Math.ceil(nonZero.length * 0.8) - 1]
  return Math.max(dailyGoal, percentile)
}
