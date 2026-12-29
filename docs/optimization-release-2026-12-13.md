# FlowVocab 优化发布记录（2026-12-13）

本记录对应全景审计方案中的 **Phase 0 全量修复 + Phase 1 核心升级**。目标是彻底修复影响学习效果、数据安全、首装性能与无障碍的短板，同时保持既有 IndexedDB 学习记录无损兼容。

## 已完成

### 1. 词库与内容质量

- 修正 `scripts/import_words.py` 的 `frq` 排序方向：ECDICT 频率排名越小越常见；`frq=0` / 缺失值排在已知频率之后。
- 保留现有词条哈希 ID 和 `legacyIds`，删除 `reservior`、`uptodate`、`reflexion` 三个问题词；92 个基础词与图卡词固定进入 level 0（共 5,822 词，五档 `1165 / 1165 / 1164 / 1164 / 1164`）。
- 例句过滤成人、辱骂、暴力和高风险专有名词误匹配；音标中的西里尔字母统一清理为标准 IPA。
- 新增 `formatShortMeaning`：选择题按钮自动剥离 `[医]/[计]/[法]` 等生僻专业标签并控制在核心义项内，完整多义项在答后详情卡展示。
- 重写 `src/data/reading.ts` 为 A1/A2、B1、B2 分级英文原创故事，配合按需中英对照、整段朗读、点击任意单词查词并一键加入生词复习队列。

### 2. 学习科学与心流交互

- **防刷间隔校验**：未到期词提前重复答对不再虚增间隔与连续成功次数，保障复习排期真实可信。
- **逐字母心流拼写与键音**：拼写模式新增逐字母键槽即时比对、轻量键击音效与英美拼写自动等价（70+ 常见对照）。
- **自动播音与快捷控制**：认词/听音在非静音状态自动发音，支持 `R` 键重播、`K` 键「已掌握」熟词跳过；按模块隔离 `rollingTimes` 中位数，避免拼写/长句思考拖累速度判定。
- **有效提示与形近干扰项**：`AnswerHint` 改为挖空语境例句 + 首尾字母提示，答后自动隐藏未使用的禁用按钮；`vocabRound` 优先抽取同词性形近干扰项。
- **学习闭环补齐**：高级语法 5 个尾节点与 `w-err-4` 重新接入路线；语音陪练朗读当前题目句并写入统一 `answer()` 进度链路；词汇战报页新增「一键重练本轮错题」并在结算时隐藏陈旧顶栏 HUD，答题中隐藏顶部易误触的「下一站」跨模块按钮。

### 3. 性能、拆包与离线缓存

- **6 模块按需懒加载**：`ModulePage.tsx` 对 6 个训练模块全部改用 `React.lazy`，`ModulePage` 入口包从 `131.2 KB` 降至 `8.5 KB`。
- **首屏静默数据剥离**：抽取 `src/data/curriculumCounts.ts`（配单测守门），`index-*.js` 从 `140.1 KB` 降至 `97.9 KB`，首屏完整 JS 依赖图从 `382.4 KB`（gzip `132.0 KB`）降至 `340.3 KB`（gzip `113.5 KB`）。
- **Service Worker 预缓存瘦身**：基于 Vite manifest 仅预缓存 10 个首屏核心资源，动态模块、图表、插画与词库按需运行时缓存。
- **热路径防抖**：稳定 `WordForest` 的 `wordIdsKey` 消除 60 秒闪烁；`RadarChart` 改用原生 `emphasis` 避免悬停重建整图；`DifficultyFlow` 去重悬停状态；`VocabGame` 用 ref 稳定全局键盘监听。

### 4. 并发安全、备份与离线脚本加固

- **多标签安全**：在 `progressStore.ts` 接入 `navigator.locks` + `BroadcastChannel('flowvocab-sync')`，在 `db.ts` 监听 `versionchange`；`init()` 重置内存 `session / combo / difficulty / feedback`，彻底消除备份恢复或重置后的旧会话复活问题。
- **备份导入白名单**：`backup.ts` 全部 `normalize*` 改为显式白名单字段复制与长度上限裁剪；`sanitizeMistakes` 强制重算 `module:contentId` 规范 ID 消灭幽灵错题；导出文件名附带日期。
- **前端与交付脚本安全**：`index.html` 兜底脚本改用原生 DOM API 消除 `innerHTML` 并添加 CSP meta；`pack-offline-delivery.mjs` 改为仅绑定 `127.0.0.1`、修复 `rootDir + sep` 路径前缀穿越、增加 `decodeURIComponent` 异常捕获并补齐 `.png` MIME 类型。

### 5. 无障碍、响应式与视觉一致性

- 统一 `PLANET_STAGES` 单一数据源（`src/engine/progression.ts`），星球停滞改为按自然日判定。
- 设置弹窗实现背景 `inert` + `window` 级 `Tab/Escape` 焦点陷阱与原触发焦点恢复；`beforeinstallprompt` 在启动期即全局捕获。
- 移除 `SentenceGame` 错题卡 1 秒自动消失（WCAG 2.2.1）与 `GrammarGame` 重复讲解框；为阅读/语法/句子/写作补齐色盲友好对错图标；热力图表格支持键盘点击查看当日明细。
- 修复 `.fx-combo`、`.fx-miss`、`.planet-orbit` 主题对比度，修复 `.update-banner` 的 `env(safe-area-inset-bottom)` 与 640px 断点对齐，`.planet-stage-toggle` 满足 44px 触控高度，`prefers-color-scheme` 与 `theme-color` 自动同步，补充 `prefers-reduced-transparency` 回退，阅读正文收敛至 `65ch`，桌面练习区收敛至 `960px`。

## 后续规划（Phase 2 / Phase 3）

- 引入 `ts-fsrs` 完整调度算法与自定义学习参数。
- 扩展多词书（中考/高考/CET4/CET6/考研/IELTS/程序员词库）与 CSV / Anki `.apkg` 导入导出。
- WebDAV / GitHub Gist 端到端可选同步、可选 BYOK AI 助教、Playwright E2E 与双语开源门面。
