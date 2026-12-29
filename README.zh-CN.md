# 微光港：英语星图（FlowVocab）

> [English](README.md) · **简体中文**

**从 5 道英语题开始。** 想在课间认几个词、通勤时练听音，或在电脑上练拼写，可以直接打开微光港。无需注册，答完一题就保存进度。回来时，首页会告诉你有多少词到期、多少题需要回练。

[在线版](https://runner-cpu.github.io/FlowVocab/) · [运行当前源码](#快速开始) · [手机界面](docs/screenshots/home-mobile.png) · [项目审计与改进记录](docs/quality-audit-2026-12-13.md) · [本轮优化发布记录](docs/optimization-release-2026-12-13.md)

## 2026-12 优化摘要

本轮基于全维度审计与开源竞品对标，完成了不破坏既有学习记录的 **Phase 0 安全/内容止血** 与 **Phase 1 体验/性能核心升级**：

- **词库与内容重构**：修正 ECDICT `frq` 排序方向并固定 92 个基础/图卡词进初级档；清理拼写错误词、西里尔音标与成人/专有名词污染例句；选项释义剥离生僻专业标签，完整多义项移至答后详情卡。
- **心流拼写与复习机制**：新增逐字母拼写键槽即时校验与轻量键盘音、认词/听音自动播音（`R` 重播）、英美拼写自动等价（`harbour/harbor` 等）、同词性形近干扰项优先、熟词跳过（`K`）、未到期词防刷间隔校验，以及战报页「一键重练本轮错题」。
- **真英文分级阅读与点词入库**：将故事图书馆 3 章改写为 A1/A2、B1、B2 分级英文短篇，支持朗读本段、按需切换中文译文、点击正文单词即时查本地词库并一键加入复习队列，答错展示离线错因卡。
- **首屏瘦身与模块懒加载**：6 个训练模块全部拆分为 `React.lazy` 独立分包，剥离首屏静态题库依赖，首屏 JS 从 `382.4 KB` 降至 `340.3 KB`（gzip `113.5 KB`）；Service Worker 仅预缓存 10 个首屏核心资源；消除错词森林 60 秒闪烁与雷达图悬停整图重建。
- **多标签安全、备份加固与无障碍**：接入 `BroadcastChannel` + `navigator.locks` 多标签并发同步与 `init()` 活动会话清理；备份导入严格白名单裁剪并重算规范错题 ID；`index.html` 消除 `innerHTML` 并添加 CSP；离线交付脚本绑定 `127.0.0.1` 并修复路径前缀穿越；修复窗口级焦点陷阱、色盲辅助对错图标、WCAG 2.2.1 错因卡驻留、刘海屏更新横幅与统一星球十阶段命名。

Phase 2/3（`ts-fsrs` 完整调度器、多词书与 Anki `.apkg` 导入、WebDAV/GitHub Gist 同步、可选 BYOK AI 助教与双语开源门面）将在稳定底盘之上按阶段推进。

![微光港桌面首页。左侧选择题量和题型，右侧显示今日进度、复习和错题入口。](docs/screenshots/home-desktop.png)

## 第一次练习

下方说明和截图对应当前源码，在线版随发布更新。初次打开默认 5 题混合练习。

1. 在首页选择学习路线。小学开放词汇、语法、听力和阅读，其他三条路线还开放句子和写作。各路线共享学习记录。
2. 选 **5 题 · 认词**，再点「开始认词」。也可以把题量换成 10 或 30，选择拼写或混合模式。这个浏览器会记住你的选择。
3. 认词题点选释义，或按 `1` 至 `4` 作答。拼写时按 `Enter` 提交。保存成功后，查看例句、错因提示和下次复习时间，再按 `Enter` 继续。听不到发音时可以改看单词。
4. 练完看战报。答错的词可从首页「错题本」重新练。到了复习时间，点「开始复习」只练到期词。想练其他技能，可以直接到训练场，或按航线地图依次点亮灯塔。

[小学图卡](docs/screenshots/picture-mobile.png) · [双语讲解](docs/screenshots/picture-feedback-mobile.png) · [拼写练习](docs/screenshots/spelling-mobile.png) · [本轮战报](docs/screenshots/round-summary-mobile.png)

## 复习、反馈与进度

- **两种练习路径**。普通词汇练习优先从当前可用词池选取到期词，答错后有机会在本轮再次遇到。到期专项跨路线选取最早到期的词，每词一次，最多达到所选题量。只有 2 个到期词时，5 题计划也只出 2 题。
- **复习时间**。连续答对后，下次复习依次安排在 1、3、7、15、30 天后，之后保持 30 天。答错重新从 1 天开始。连续答对 3 次计为掌握，掌握的词到期仍会出现。这里的「天」按 24 小时计算。
- **错题本**。从首页进入独立的 `#/mistakes` 页面。点「答案」可以[对照上次作答和正确答案](docs/screenshots/mistakes-mobile.png)，有讲解时一并显示。点题目可重练。词汇首题优先保留原来的认词、拼写或听音方式，后续恢复你的题型偏好。其他模块的题目如果不在当前路线，会先[确认切换路线](docs/screenshots/mistakes-switch-mobile.png)，按 `Esc` 可取消。
- **错题记录**。最近答错的排在前面，最多保存 80 条。同一题再错会累加次数，答对后移出。错因提示来自本地规则，部分单词还带形近词对照。练习中使用提示会减半本题经验。
- **难度和激励**。同一练习会话积累 10 次作答后，系统参考最近 10 题的正确率与用时调整难度，共 5 档。短轮次未满 10 题不会触发调档。连续答对 5 题可获得接下来最多 3 题的双倍经验。连击中断会保留已得经验。可在设置中调整每日 XP 目标与声音。
- **章节星级**。至少完成 2 题才结算。正确率达到 40%、70%、90% 分别获得一、二、三星，低于 40% 为零星。正确率达到 80% 且本轮最高连击至少 5 次也可获三星。重练只保留最好成绩，升星只补差额。20 星尘可兑换 50 星球能量。
- **学习数据**。成长图谱提供 7、30、90 天热力图、六维练习进度、最近的难度记录与错词森林，图表附带可展开的数据表。练习档位和进度仅反映本站记录，无法推算考试成绩。

## 六个训练模块

| 模块 | 可以怎样练 |
|---|---|
| 词汇 · 微光港 | 看词选义、听音选义、拼写，或单独练到期词 |
| 语法 · 语法花园 | 按技能树逐步练习时态、从句、非谓语和虚拟语气等 |
| 句子 · 桥梁工坊 | 分辨主干、从句与修饰成分，练习翻译选择 |
| 听力 · 星际电台 | 跟读、选词或情境对话。识别文字匹配结果只供练习参考 |
| 写作 · 灵感工作室 | 用拖动或方向键排序重组句子，辨认常见错误 |
| 阅读 · 故事图书馆 | 阅读分章故事，完成理解题，探索剧情分支 |

## 数据保存在何处

- **进度与备份**。学习记录保存在本机浏览器的 IndexedDB，题量、题型、主题等偏好保存在本地。项目没有跨设备自动同步。换设备、换域名或清除网站数据前，请在「设置」中导出学习数据，再在目标浏览器中恢复。请妥善保管备份文件。
- **离线范围**。首次打开需要联网。生产版本的 Service Worker 完成页面资源缓存后，已导入的词库分片可离线使用。新路线、未下载的词或恢复进度后缺失的词库可能需要联网。安装到主屏幕不会自动下载全部词库。出发前可以在「设置 → [离线词库](docs/screenshots/offline-bank-mobile.png)」点「补齐全部词库」，保持页面打开，等五档都显示已完整保存。
- **语音选择**。浏览器可能调用在线服务处理跟读音频，语音合成也受设备和语言包影响。无需麦克风即可使用选词或打字练习。

## 快速开始

### 环境要求
- Node.js ≥ 22.12（CI 使用 Node.js 22，本地验证 Node.js 24）
- npm ≥ 9
- 完整校验还会运行 Python 测试，本地验证使用 Python 3.11

### 安装与运行

```bash
# 1. 安装依赖
npm ci
python -m pip install -r requirements-dev.txt  # 完整校验用到 Pillow

# 2. 开发模式（热更新）
npm run dev
# 访问 http://localhost:5173

# 3. 生产构建
npm run build

# 4. 质量门禁
npm run validate
# 类型、静态检查、测试、构建、首屏预算、PWA 与内容验证

# 5. 本地预览构建产物
npm run preview
# 访问 http://localhost:4173
```

### 词库下载与离线验证
进入「词汇」模块时会按学习路线和难度按需加载 ECDICT 词库分片，并写入浏览器 IndexedDB。打开「设置 → 离线词库」只读取本机数据，显示有效词条数和五档完整状态；点「补齐全部词库」可主动下载缺少的档位。下载中断时已成功保存的档位会保留，再试时跳过这些档位。应用页面由 Service Worker 另行缓存；页面可离线打开不代表五档词库都已下载，只有设置中标为完整的档位可供完整离线练习。

用 `npm run build` 和 `npm run preview` 验证离线功能。开发模式不注册 Service Worker。用同一个浏览器和地址在线练一题，等缓存就绪，断网刷新后重新打开同一路线即可验证。

### 安装到桌面 / 主屏
浏览器支持安装时，可使用地址栏的安装图标，或在「设置 → 关于与许可」中点「安装到本机」。iPhone / iPad 需要在 Safari 里点「分享」→「添加到主屏幕」。安装后可用独立窗口打开。应用图标（192 / 512 / maskable）与 iOS 的 apple-touch-icon 都由 `scripts/build-app-icons.py` 从矢量标记确定生成，分享预览图 `public/assets/social-card.png` 由 `scripts/build-social-card.py` 生成。

### 应用更新

首次缓存完成后，页面保持在原处。后续版本在后台安装，练习期间不显示更新横幅。离开练习页后，若看到「发现新版本」，可关闭提示继续使用。等所有微光港标签页的练习结束，再点「立即更新」。这会刷新受控页面，尚未提交的答案不会保存。也可以关闭所有旧标签后重新打开。

如遇旧界面，先联网重新打开站点，并确认线上已发布对应版本。清除网站数据会同时移除本机学习记录，请先导出备份。

---

## 📚 词库与数据来源

| 数据 | 来源 | 规模 | 许可证 |
|---|---|---|---|
| 词汇词库 | 固定版本 ECDICT（由导入脚本生成） | 5,822 词，五级分片 | MIT（见 THIRD_PARTY_NOTICES.md） |
| 例句 | Tatoeba 英文句对导出（逐词匹配、逐句可溯源） | 5740/5822 词各 1 句 | CC-BY 2.0 FR（见 THIRD_PARTY_NOTICES.md） |
| 小学图卡教案 | 自编简明释义、双语例句与搭配，匹配现有插画 | 72 组，首档 72 组 | 教案 MIT，图片来源见 [素材说明](docs/ASSET_PROVENANCE.md) |
| 界面字体 | Outfit（本地打包 woff2） | 2 个子集 | SIL OFL 1.1（见 public/licenses/outfit-OFL.txt） |
| 语法/句型 | 公开英语语法规则（自建） | — | — |
| 听力/阅读/对话树 | 自编原创示例 | — | — |

**来源说明**：历史 KyleBing 派生词条只保留用于 IndexedDB 迁移的旧 ID 别名，不作为生产释义来源；当前发布词库全部由固定 ECDICT 快照生成。代码与自建内容采用 MIT 许可，第三方数据以 THIRD_PARTY_NOTICES.md 为准。

### 词库导入与更新

```bash
# 1. 将已获 MIT 许可、固定提交的 ECDICT CSV 放入
#    data-src/ecdict-source/ecdict.csv（不要提交大型源 CSV）
# 2. 运行导入脚本，生成 public/data/words/manifest.json 与分片
python scripts/import_words.py

# 3. 为分片补充离线例句（Tatoeba CC-BY，抓取一次后缓存在 data-src/）
python scripts/add_examples.py
node scripts/validate-content.mjs
```

导入器先固定 92 个基础/图卡词，再按 CET4 优先、`frq` 频率排名和拼写排序；`frq=0` 视为未知频率，排在已知频率之后。当前五档为 1,165 / 1,165 / 1,164 / 1,164 / 1,164 词，旧 ID 别名用于迁移已有本地进度。

小学普通词汇题从已加载的图卡词中选取，使用 [72 组独立教案](src/data/pictureLessons.ts)。五档分别匹配 72、0、0、0、0 组。主动复习和错题重练可以遇到其他路线的非图卡词。教案保留正式词条 ID，原始 JSON 的中文例句和搭配统计不含这一层。

`node scripts/validate-content.mjs` 会检查各档数量、词条归属、拼写与 ID 唯一性，并统计音标、中英文例句和搭配覆盖情况。`npm run test:run` 还会检查图卡与词条、插画、教案的对应关系，以及例句和搭配是否包含目标单词。

---

## ⚙️ 技术架构

| 层次 | 方案 | 职责 |
|---|---|---|
| 构建 | Vite 6 + TypeScript | 零配置开发服务器、静态构建 |
| UI 框架 | React 18（函数组件 + Hooks） | 六大模块与仪表盘界面 |
| 状态管理 | Zustand | 游戏态（连击/怒气/难度）、会话态 |
| 数据持久化 | Dexie.js（IndexedDB） | 词库主数据、学习进度、每日统计 |
| 可视化 | ECharts | 热力图、六维雷达、难度流 |
| 音效 | Web Audio API（合成器） | 实时合成学习音效 |
| 语音 | Web Speech API | 听力朗读 + 跟读识别（渐进增强） |

### 目录结构

```
FlowVocab/
├── index.html                 # 入口 HTML（含 PWA / 分享卡片元数据）
├── package.json / vite.config.ts / tsconfig.json
├── docs/
│   ├── screenshots/          # 浏览器实测截图
│   ├── quality-audit-2026-12-13.md  # 调研、改进和实测数据
│   └── 详细开发设计文档.md      # 技术设计文档
├── scripts/
│   ├── import_words.py        # ECDICT 词库导入脚本
│   ├── validate-content.mjs   # 校验五档词库并报告覆盖率
│   ├── word-content.mjs       # 分片、词性、ID 及规范化拼写校验
│   ├── build-app-icons.py     # 由矢量标记确定生成 PWA / iOS 图标
│   ├── build-social-card.py   # 生成 1200x630 分享预览图
│   ├── build-service-worker.mjs # 生成带内容哈希版本的离线预缓存清单
│   ├── pack-offline-delivery.mjs # 打包可直接双击运行的离线交付包
│   └── lint.mjs               # 发布前静态质量门禁
├── public/
│   ├── data/words/             # ECDICT manifest + 五个等级分片
│   ├── icons/                  # SVG 标记 + 192/512/maskable/apple-touch 位图
│   ├── licenses/               # 随包提供的字体许可原文
│   ├── manifest.webmanifest    # PWA 清单
│   └── sw.js                   # 离线缓存策略
└── src/
    ├── engine/                # 核心心流引擎
    │   ├── combo.ts           # 连击/暴击/怒气（3 次作答制）
    │   ├── difficulty.ts      # 动态难度阀门（10 题滑动窗口）
    │   ├── forget.ts          # 按连续答对次数安排固定间隔复习
    │   └── audio.ts           # Web Audio 合成音效
    ├── store/
    │   ├── db.ts              # Dexie 数据库（结构版本 v4）
    │   ├── wordBank.ts        # 词库服务：懒加载 + 离线缓存 + 降级
    │   ├── progressStore.ts   # 进度/雷达/持久化
    │   └── gameStore.ts       # 游戏态路由
    ├── data/                  # 各学段课程和静态题库
    │   ├── wordPictures.ts    # 单词与本地图卡的对应关系
    │   └── pictureLessons.ts  # 双语图卡教案
    ├── components/
    │   ├── game/              # HUD/反馈浮层
    │   ├── dashboard/         # 图表、学习进度与错题回顾
    │   ├── settings/          # 备份与离线词库管理
    │   └── modules/           # 六大模块组件
    └── pages/                 # Home / Mistakes / Dashboard / ModulePage
```

---

## 🎮 心流引擎详解

### 连击 / 暴击 / 怒气（`engine/combo.ts`）

```
正确作答 → combo+1
  用时 < 中位数×0.7 → 暴击（双倍经验）
  攒满 5 连击 → 怒气爆发：接下来 3 次作答双倍经验（连击继续累计）
  怒气中答对 → 消耗 1 次；答错 → 怒气结束
错误作答 → 连击归零（只归零，不惩罚资源）
```

### 动态难度阀门（`engine/difficulty.ts`）

```
滑动窗口：最近 10 次作答
正确率 > 85% 且超慢占比 < 40% → 升档（绿→蓝→紫→金→火红）
正确率 < 60% 或超慢占比 > 60%  → 降档（"帮你稳一稳"）
否则 → 保持
```

### 固定间隔复习（`engine/forget.ts`）

```
质量评分 q ∈ {0,1,2}（答错=0 / 答对=1 / 答对且快于用时中位数=2）
排期只看是否答对和连续成功次数，q=1 与 q=2 的间隔相同
复习间隔 [1, 3, 7, 15, 30] 天
词状态：new → learning → mastered（连续 3 次质量≥1）
```

---

## 🗄️ 数据持久化（IndexedDB）

| 表 | 主键 | 说明 |
|---|---|---|
| `userProfile` | id | 用户档案、XP、最佳连击、设置（禅模式/音量） |
| `userWords` | id | 每个词的学习状态与复习调度 |
| `dailyStats` | date | 每日 XP/能量/连击/分模块计数 |
| `sessions` | id | 每次练习会话记录（含难度流） |
| `progress` | id | 六维雷达、技能树、写作日志、错题与章节星级 |
| `planet` | id | 星球能量/等级/每日目标 |
| `wordBank` | id | 词库主数据（ECDICT 五级分片，懒加载写入） |
| `wordBankMeta` | id | 词库版本、分片完整性和档位词数 |

---

## 接下来优先改进的内容

1. 邀请学习者试用 5 题练习、次日复习与错题回练。记录首轮完成情况，并在第 7 天做无提示回忆测试。
2. 扩充图卡之外的分龄教案，优先校准高频多义词与常见动词，补齐译文和搭配。检查语法、听力、阅读在各路线上的题量。
3. 在低端手机上排查首页渲染和长任务，按模块拆分练习代码，评估图表预缓存对首次离线准备的影响。

## 参与改进

到 GitHub 仓库的 **Issues → New issue** 反馈问题。请勿公开姓名、学校、学习备份或录音。

- [题目与讲解纠错](.github/ISSUE_TEMPLATE/content.yml)：写明学习路线、题型、单词或题干和有争议的选项文字。选项可能会换序，仅提供序号难以定位。
- [使用问题与故障](.github/ISSUE_TEMPLATE/experience.yml)：附上浏览器、屏幕大小、网络状态、操作步骤与预期结果。遇到进度异常，先保留本机数据。

修改教案时，请保留原词条 ID，为新内容注明来源，并运行 `npm run validate`。

## 浏览器与输入

手机与桌面均可使用。选择题按页面上的数字标记作答，确认方式随题型变化。输入框、输入法组合输入和模态弹窗优先接收按键。语音、安装和离线缓存能力取决于浏览器与系统设置。

参赛资料保存在 [docs/competition/](docs/competition/) 和 [赛道方案](docs/competition-plan-2026-10-12.md) 中。

---

## 📄 许可证

项目代码与自建内容采用 MIT License（见 LICENSE）。ECDICT 的版权与 MIT 原文见 THIRD_PARTY_NOTICES.md。历史 KyleBing 派生数据没有明确许可证，不作为生产内容分发；仓库中仅保留旧 ID 别名以迁移已有本地学习进度。

### ECDICT replacement procedure

The checked-in lexical payload contains 5,822 stable ECDICT IDs and five
difficulty levels. Its phonetics and meanings are regenerated from the cached
ECDICT snapshot at commit
bc015ed2e24a7abef49fc6dbbb7fe32c1dadaf8b. Run
python scripts/import_words.py to reproduce it. The importer currently emits
5,822 words, uses 5,793 available phonetics, and leaves 29 phonetics empty;
it never invents missing pronunciation data and does not copy the unlicensed
legacy phrases. Tatoeba contributes 5,740 filtered English examples; Chinese
translations remain intentionally empty until a clearly licensed bilingual
source is selected. See THIRD_PARTY_NOTICES.md for the exact ECDICT MIT notice.

---

## 🚀 部署

GitHub Actions 在 PR 上执行质量检查，仅 main 推送或 main 手动触发可部署 Pages。工作流只上传 dist/；构建不会修改仓库根目录入口。首次在线加载并成功安装 Service Worker 后，应用界面资源可离线使用；词库仅限已下载分片。新版本会等待关闭旧标签或主动确认更新。缓存隔离在应用路径下，不影响同一 GitHub Pages 域名的其他站点。

学习记录和备份保存在本机，建议定期在“设置”中导出。可选的浏览器语音识别可能把音频交给浏览器厂商的在线服务，选词模式不需要麦克风。本应用没有默认上传学习记录或第三方分析埋点。

历次审查记录

[2026-12-13 学习体验与工程质量审计](docs/quality-audit-2026-12-13.md)、
[2026-10-07 质量审查](docs/quality-audit-2026-10-07.md)、
[2026-10-12 设计审计](docs/design-audit-2026-10-12.md)、
[2026-10-15 参赛就绪度审查](docs/competition-readiness-audit-2026-10-15.md)。

## 🙏 致谢

- 词库数据：固定版本 ECDICT（MIT，详见第三方声明）
- 练习设计借鉴 Qwerty Learner、TypeWords、Anki 和 Duolingo。详见[产品对照与学习研究](docs/quality-audit-2026-12-13.md#同类产品与受众差距)
- 技术栈：React、Vite、Zustand、Dexie、ECharts
