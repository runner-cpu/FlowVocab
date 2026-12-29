// ============ 全局类型定义 ============

export type DifficultyLevel = 0 | 1 | 2 | 3 | 4

export type VocabMode = 'meaning' | 'listening' | 'spelling'
export interface VocabQuestion {
  word: Word
  mode: VocabMode
  prompt: string
  options: { text: string; correct: boolean }[]
  boss: boolean
}
export interface WordBankProgress {
  phase: 'download' | 'import' | 'ready'
  loaded: number
  total: number
}

export interface FeedbackEvent {
  type: 'hit' | 'critical' | 'combo' | 'rage' | 'miss' | 'levelup' | 'leveldown'
  combo: number
  isCritical?: boolean
  rageActive?: boolean
  message?: string
}

// ---------- 词汇 ----------
export interface Word {
  id: string
  word: string
  phonetic: string
  meaning: string
  example: string
  exampleCn: string
  level: DifficultyLevel
  pos: string
  /** Licensed ECDICT inventory. */
  source?: 'ecdict'
  tags?: string[]
  legacyIds?: string[]
  /** 常考搭配/词组 */
  phrases?: { phrase: string; translation: string }[]
}

export type WordStatus = 'new' | 'learning' | 'mastered'

export interface FsrsSnapshot {
  stability: number
  difficulty: number
  elapsedDays: number
  scheduledDays: number
  reps: number
  lapses: number
  state: 'new' | 'learning' | 'review' | 'relearning'
}

export interface UserWord {
  id: string
  wordId: string
  status: WordStatus
  correct: number
  total: number
  lastReview: number | null
  nextReview: number
  interval: number
  quality: number
  successfulReviews: number
  /** FSRS-4.5 调度状态（可选，旧数据自动迁移）。 */
  fsrs?: FsrsSnapshot
}

export interface CustomDeck {
  id: string
  name: string
  description: string
  words: Word[]
  createdAt: number
  updatedAt: number
}

// ---------- 语法 ----------
export interface GrammarQuiz {
  prompt: string
  options: string[]
  answer: number
  explain: string
}

export interface SkillNode {
  id: string
  name: string
  parent?: string
  desc: string
  examples: string[]
  quizzes: GrammarQuiz[]
}

// ---------- 句子 ----------
export interface SentenceQuest {
  id: string
  type: 'puzzle' | 'translate'
  sentence: string
  segments?: { text: string; bucket: 'main' | 'clause' | 'modifier' }[]
  prompt?: string
  options?: string[]
  answer?: number
  explain?: string
}

// ---------- 听力 ----------
export interface ListeningItem {
  id: string
  text: string
  level: number
  blanks: { index: number; answer: string; options: string[] }[]
}

// ---------- 写作 ----------
export interface SentenceCard {
  id: string
  type: string
  pattern: string
  meaning: string
  example: string
  points: number
}

export interface WritingTask {
  id: string
  title: string
  /** sort=句子排序（重构句型） / error=改错题（找错误/选正确改法） */
  type: 'sort' | 'error'
  prompt: string
  /** sort：正确顺序的句子片段（UI 打乱展示） */
  segments?: string[]
  /** error：含错误的句子 */
  sentence?: string
  /** error：四个选项 */
  options?: string[]
  /** error：正确选项下标 */
  answer?: number
  explain?: string
}

// ---------- 阅读 ----------
export interface ReadingQuiz {
  prompt: string
  options: string[]
  answer: number
  explain: string
}

export interface NarrativeChoice {
  label: string
  next: string
  quiz?: ReadingQuiz
}

export interface NarrativeNode {
  id: string
  text: string
  /** 可选中文译文，供阅读模块按需切换对照。 */
  textCn?: string
  choices: NarrativeChoice[]
}

export interface Chapter {
  id: string
  title: string
  intro: string
  start: string
  nodes: Record<string, NarrativeNode>
}

// ---------- 六维 ----------
export type ModuleKey = 'vocab' | 'grammar' | 'sentence' | 'listening' | 'writing' | 'reading'

export type LearningTrack = 'primary' | 'middle-high' | 'advanced' | 'cet'

export interface LearningTrackMeta {
  label: string
  shortLabel: string
  description: string
  goal: string
  accent: string
}

export const LEARNING_TRACKS: Record<LearningTrack, LearningTrackMeta> = {
  primary: { label: '小学启蒙', shortLabel: '小学', description: '图片、故事和基础表达', goal: '用图像和故事建立英语自信', accent: '#f2a65a' },
  'middle-high': { label: '初高中进阶', shortLabel: '初高中', description: '语法、听力和主题阅读', goal: '把知识点放进真实语境里', accent: '#3b82f6' },
  advanced: { label: '高中冲刺', shortLabel: '高中', description: '长难句、写作和综合理解', goal: '让复杂内容变成可拆解的路径', accent: '#8b5cf6' },
  cet: { label: '四六级备考', shortLabel: '四六级', description: '五档词汇与综合练习', goal: '练习辨词、听写和句子理解', accent: '#ef745f' }
}

export const TRACK_MODULE_FOCUS: Record<LearningTrack, Record<ModuleKey, string>> = {
  primary: { vocab: '图片认词与基础表达', grammar: '一般时态入门', sentence: '本路线未开放', listening: '生活短句听写', writing: '本路线未开放', reading: '故事线索与理解' },
  'middle-high': { vocab: '词义辨析与拼写', grammar: '核心时态与从句', sentence: '区分主干与修饰成分', listening: '校园与生活场景', writing: '倒装与并列句排序', reading: '故事阅读与细节定位' },
  advanced: { vocab: '进阶词义与拼写', grammar: '非谓语与复杂从句', sentence: '长句译文辨析', listening: '听辨近音词与词形', writing: '句子重组与改错', reading: '篇章线索与理解' },
  cet: { vocab: '五档词汇复习', grammar: '时态、从句与非谓语辨析', sentence: '句子拆解与译文选择', listening: '短句听写与跟读', writing: '句子排序与改错', reading: '故事阅读与细节定位' }
}

/**
 * 模块元数据。name 的“模块名”部分与航线地图的灯塔名保持一致，
 * desc 描述真实玩法（而不是早期设计阶段的旧玩法）。
 *
 * color 是六个模块在全站的唯一色源（雷达图例、进度条、当日明细、航线地图共用）。
 * 取值从品牌 accent / gold / info 派生：保留色相辨识度，饱和度压到 60% 以下，
 * 不使用任何第三方产品的原厂品牌色。
 * 图标不放这里：types 会被数据层与 store 引入，图标属于 UI 层，见 components/ui/moduleIcons.ts。
 */
export const MODULE_META: Record<ModuleKey, { name: string; color: string; desc: string }> = {
  vocab: { name: '词汇·微光港', color: '#3F7FD6', desc: '连击节奏背词' },
  grammar: { name: '语法·语法花园', color: '#2F9E6B', desc: '技能树点亮规则' },
  sentence: { name: '句子·桥梁工坊', color: '#C99128', desc: '长难句拆解与翻译' },
  listening: { name: '听力·星际电台', color: '#C9614F', desc: '听写与语音陪练' },
  writing: { name: '写作·灵感工作室', color: '#7A63C9', desc: '句型排序与改错' },
  reading: { name: '阅读·故事图书馆', color: '#2E8FA3', desc: '剧情推进读考点' }
}

// ---------- 雷达 ----------
export interface Radar {
  vocab: number
  grammar: number
  sentence: number
  listening: number
  writing: number
  reading: number
}

// ---------- 会话 ----------
export interface Session {
  id: number
  time: number
  module: ModuleKey
  comboMax: number
  correct: number
  total: number
  difficultyFlow: number[]
  energy: number
}

// ---------- 每日统计 ----------
export interface DailyStat {
  date: string
  xp: number
  energy: number
  comboMax: number
  modules: Record<ModuleKey, number>
}

// ---------- 错题本 ----------
/**
 * 一条错题记录。
 * 内容 id 由各模块自己给（词条 id、语法节点#题号、句子题 id……），
 * 同一条内容重复答错只累加 count，不新增条目。
 */
export interface MistakeRecord {
  /** `${module}:${contentId}`，同一道题同一条记录 */
  id: string
  module: ModuleKey
  /** 内容 id（词条 / 语法节点#题号 / 句子题 / 听力段 / 写作任务 / 章节节点） */
  contentId: string
  /** 题干或原句，用来在回顾列表里认出是哪一题 */
  prompt: string
  chosen?: string
  correctAnswer?: string
  /** 错因标签，取值见 engine/errorRouting.ts 的 ERROR_TAGS */
  tag: string
  explain?: string
  /** 累计答错次数 */
  count: number
  firstAt: number
  lastAt: number
}

// ---------- 进度 ----------
export interface Progress {
  id: number
  radar: Radar
  skillTree: Record<string, boolean>
  cards: string[]
  narrative: Record<string, string>
  writingLog: { taskId: string; score: number; time: number }[]
  /** 待回顾的错题（最多 80 条，按最近答错时间倒序） */
  mistakes?: MistakeRecord[]
  // 模块完成度计数
  sentencePassed: number
  listeningPassed: number
  completedSentenceIds?: string[]
  completedListeningIds?: string[]
  /** Counts imported before per-content IDs existed; retained as a non-increasing floor. */
  legacySentenceFloor?: number
  legacyListeningFloor?: number
  /** 已完成章节的星级（chapterId → 0..3），只保留最好成绩 */
  chapterStars?: Record<string, number>
  /** 关卡掉落的星尘总量 */
  stardust?: number
  writingDone: number
  writingScoreSum: number
  readingDone: number
}

// ---------- 星球 ----------
export interface Planet {
  id: number
  energy: number
  level: number
  lastActive: number
  dailyGoal: number
}

// ---------- 用户 ----------
export interface UserProfile {
  id: number
  totalXp: number
  bestCombo: number
  streakDays: number
  lastStudyDate: string | null
  /** Local date for chests; date:quest-id for automatically awarded quest XP. */
  claimedQuestDates: string[]
  unlockedAchievements: string[]
  createdAt: number
  settings: { zenMode: boolean; volume: number; voiceRate: number }
}
