/**
 * ECDICT 的释义里含字面量 `\n` 转义序列（不是真实换行），直接渲染会出现
 * “n. 网, ...\na. 净的...” 这样的乱码。这里统一在展示边界做一次规整：
 * - 字面量 \n / \r\n / 真实换行 / 制表符 → 中文分号
 * - 连续分隔符去重、首尾空白清理
 * 只影响展示文本，不回写词库。
 */
export function formatMeaning(meaning: string | undefined | null): string {
  if (!meaning) return ''
  const normalized = meaning
    .replace(/\r\n/g, '\n')
    .replace(/\\r\\n|\\n|\\r/g, '\n')
    .replace(/[\t\n]+/g, '\n')
  return normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('；')
    .replace(/；{2,}/g, '；')
    .replace(/^；|；$/g, '')
    .trim()
}

const DOMAIN_TAG_RE = /\[(?:医|计|法|化|经|生|机|电|建|音|体|军|海|航|农|矿|数|物|天|地|哲|宗|心|语|逻|史|文|艺|戏|影|印|商|财|税|政|外交|美|英|古|俚|方|俗|贬|褒|委|人名|地名|网络|拉|希|德|法|意|西|日|俄|葡|荷|瑞典|挪|丹|苏格兰|爱尔兰|澳|新|加|印|南非)[^\]]*\]\s*/g

/**
 * 选项按钮使用的精简释义：剥离生僻专业标签（如 [医][计][法]）并最多保留前 2 条核心义项，
 * 完整多义项仍在答题后详情卡展示，避免选择题按钮变成大段文字墙。
 */
export function formatShortMeaning(meaning: string | undefined | null): string {
  const full = formatMeaning(meaning)
  if (!full) return ''
  const parts = full.split('；').map((part) => part.replace(DOMAIN_TAG_RE, '').trim()).filter(Boolean)
  const cleaned = parts.length ? parts : [full]
  const selected = cleaned.slice(0, 2).join('；')
  if (selected.length <= 44) return selected
  const first = cleaned[0]
  return first.length <= 44 ? first : `${first.slice(0, 42)}…`
}

/** 同一释义在规整后是否等价，用于干扰项去重。 */
export function sameMeaning(left: string | undefined, right: string | undefined): boolean {
  return formatMeaning(left) === formatMeaning(right)
}
