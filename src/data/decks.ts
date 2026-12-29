export interface DeckInfo {
  id: string
  name: string
  description: string
  kind: 'builtin-filter' | 'builtin-pack' | 'custom'
  countLabel: string
}

export const BUILTIN_DECKS: DeckInfo[] = [
  {
    id: 'track-default',
    name: '学段标准词库（默认）',
    description: '跟随当前学习路线自动分配难度档位（5,822 词 ECDICT）。',
    kind: 'builtin-filter',
    countLabel: '5,822 词'
  },
  {
    id: 'programmer-core',
    name: '程序员高频技术英语',
    description: '60 个工程文档、架构评审与 GitHub 开源协作高频词，配真实开发例句。',
    kind: 'builtin-pack',
    countLabel: '60 词'
  },
  {
    id: 'ecdict-cet4',
    name: 'CET-4 四级核心专题',
    description: '从离线词库中筛选带 CET-4 考纲标签的核心词汇。',
    kind: 'builtin-filter',
    countLabel: 'CET-4 筛词'
  },
  {
    id: 'ecdict-cet6',
    name: 'CET-6 六级进阶专题',
    description: '聚焦六级高频进阶词与学术语境表达。',
    kind: 'builtin-filter',
    countLabel: 'CET-6 筛词'
  }
]
