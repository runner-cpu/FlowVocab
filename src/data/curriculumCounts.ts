import type { ModuleKey } from '../types'

/**
 * 各模块静态题库总量（与对应 data/*.ts 数组长度保持一致，由单测校验防漂移）。
 * 抽离轻量常量，避免首页与进度 store 仅为了读取数组长度就把整套静态题库打进首屏 JS。
 */
export const CONTENT_TOTALS: Record<Exclude<ModuleKey, 'vocab'>, number> = {
  grammar: 15,
  sentence: 8,
  listening: 8,
  writing: 8,
  reading: 3
}
