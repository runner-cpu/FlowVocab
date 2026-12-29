import type { DifficultyLevel, LearningTrack } from '../types'

export interface PlacementItem {
  id: string
  word: string
  phonetic: string
  band: DifficultyLevel
  meaning: string
  distractors: [string, string, string]
}

export interface PlacementResult {
  estimatedBand: DifficultyLevel
  recommendedTrack: LearningTrack
  accuracy: number
  knownWords: string[]
  summary: string
}

/** 12 词阶梯定级池：覆盖 A1 (L0) 到 CET-6/C1 (L4)，约 90 秒完成摸底。 */
export const PLACEMENT_ITEMS: PlacementItem[] = [
  { id: 'pl-1', word: 'library', phonetic: '/ˈlaɪbrəri/', band: 0, meaning: '图书馆', distractors: ['实验室', '游乐场', '面包店'] },
  { id: 'pl-2', word: 'weather', phonetic: '/ˈweðə(r)/', band: 0, meaning: '天气', distractors: ['羽毛', '是否', '毛衣'] },
  { id: 'pl-3', word: 'improve', phonetic: '/ɪmˈpruːv/', band: 1, meaning: '改进；提高', distractors: ['批准；赞成', '证明；证实', '进口；输入'] },
  { id: 'pl-4', word: 'schedule', phonetic: '/ˈskedʒuːl/', band: 1, meaning: '时间表；日程安排', distractors: ['奖学金', '雕塑作品', '调查问卷'] },
  { id: 'pl-5', word: 'efficient', phonetic: '/ɪˈfɪʃnt/', band: 2, meaning: '高效的；有能力的', distractors: ['充分的；足够的', '缺陷的；不足的', '古老的；远古的'] },
  { id: 'pl-6', word: 'contribute', phonetic: '/kənˈtrɪbjuːt/', band: 2, meaning: '贡献；促成', distractors: ['分配；分发', '归因于；属性', '代替；替代'] },
  { id: 'pl-7', word: 'inevitable', phonetic: '/ɪnˈevɪtəbl/', band: 3, meaning: '不可避免的', distractors: ['无价的；极宝贵的', '看不见的；隐形的', '不合理的；荒谬的'] },
  { id: 'pl-8', word: 'compromise', phonetic: '/ˈkɒmprəmaɪz/', band: 3, meaning: '妥协；折中', distractors: ['包含；由…组成', '压缩；压紧', '赞美；恭维'] },
  { id: 'pl-9', word: 'ambiguous', phonetic: '/æmˈbɪɡjuəs/', band: 3, meaning: '模棱两可的；含糊的', distractors: ['有野心的；宏大的', '匿名发布的', '宽宏大量的'] },
  { id: 'pl-10', word: 'ubiquitous', phonetic: '/juːˈbɪkwɪtəs/', band: 4, meaning: '无处不在的', distractors: ['独一无二的', '模棱两可的', '固执己见的'] },
  { id: 'pl-11', word: 'pragmatic', phonetic: '/præɡˈmætɪk/', band: 4, meaning: '务实的；实用主义的', distractors: ['戏剧性的；剧烈的', '教条的；死板的', '有磁性的；迷人的'] },
  { id: 'pl-12', word: 'resilient', phonetic: '/rɪˈzɪliənt/', band: 4, meaning: '有韧性的；能迅速恢复的', distractors: ['勉强的；不情愿的', '相关的；切题的', '冗余的；多余的'] }
]

export function evaluatePlacement(answers: Array<{ item: PlacementItem; correct: boolean }>): PlacementResult {
  if (!answers.length) {
    return {
      estimatedBand: 0,
      recommendedTrack: 'middle-high',
      accuracy: 0,
      knownWords: [],
      summary: '暂未完成定级，已为你保留默认初高中路线。'
    }
  }
  const correctCount = answers.filter((entry) => entry.correct).length
  const accuracy = Math.round((correctCount / answers.length) * 100)
  const knownWords = answers.filter((entry) => entry.correct).map((entry) => entry.item.word)
  const weighted = answers.reduce((sum, entry) => sum + (entry.correct ? entry.item.band + 1 : 0), 0)
  const maxWeighted = answers.reduce((sum, entry) => sum + (entry.item.band + 1), 0)
  const ratio = maxWeighted > 0 ? weighted / maxWeighted : 0

  let estimatedBand: DifficultyLevel = 0
  let recommendedTrack: LearningTrack = 'primary'
  let summary = '建议从小学启蒙与第 1 档基础高频词起步，配合图像与听音打牢底盘。'
  if (ratio >= 0.82) {
    estimatedBand = 4
    recommendedTrack = 'cet'
    summary = '你的核心词汇基础扎实，推荐直接开启四六级全档路线，或切换至专题词书强化。'
  } else if (ratio >= 0.62) {
    estimatedBand = 3
    recommendedTrack = 'advanced'
    summary = '推荐从高中冲刺路线切入，重点突破中高频辨析、长难句与分级英文阅读。'
  } else if (ratio >= 0.25) {
    estimatedBand = 1
    recommendedTrack = 'middle-high'
    summary = '推荐从初高中进阶路线起步，兼顾核心词义拼写与实用语法句型。'
  }

  return { estimatedBand, recommendedTrack, accuracy, knownWords, summary }
}
