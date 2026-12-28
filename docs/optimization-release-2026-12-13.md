# FlowVocab 优化发布记录（2026-12-13）

本记录对应审计方案中的 **Phase 0 + 高收益 Phase 1 子集**。目标是先修复会直接伤害学习结果、首装性能、进度可信度和键盘/屏幕阅读器体验的问题，同时不破坏已有本地学习记录。

## 已完成

### 1. 词库与内容质量

- 修正 `scripts/import_words.py` 的 `frq` 排序方向：ECDICT 频率排名越小越常见；`frq=0` / 缺失值使用未知频率哨兵，不再排到初级档前面。
- 保留现有词条哈希 ID 和 `legacyIds`，删除 `reservior`、`uptodate`、`reflexion` 三个明显问题词。
- 92 个基础词与图卡词固定进入 level 0，其中包含 `apple`、`book`、`water`、`school`、`family`、`friend`、`house`、`student` 等首轮学习应该能遇到的词。
- 词库从 5,805 条扩展到 5,822 条，五档数量为 `1165 / 1165 / 1164 / 1164 / 1164`。
- 在例句选择器加入明确成人/辱骂内容和高风险专有名词误匹配过滤，并将音标中的西里尔字母 look-alike 统一为 IPA 字符。
- 重新生成 Tatoeba 例句：5,740 / 5,822 条有英文例句（98.59%）；没有可靠的授权双语来源前，不伪造中文译文或搭配。

### 2. 离线与性能

- Service Worker 不再递归预缓存全部 `assets/`。
- 现在只预缓存 Vite 入口依赖图、入口 CSS、字体、manifest 和两个必要图标；训练模块、图表、场景插画和词库分片按访问后运行时缓存。
- 本次生产构建的首装预缓存从基线的 121 个资源降为 10 个资源；词库继续使用 stale-while-revalidate，已下载档位可离线复习。
- 发布合约新增了 Vite manifest 驱动的首装清单测试，防止未来重新把动态路由塞回 precache。

### 3. 学习闭环

- 高级路线与 CET 路线重新接入 `relative-nonrestrictive`、`predicative-clause`、`participle`、`subjunctive-past`、`subjunctive-implied` 五个语法尾节点。
- `w-err-4` 接入高级与 CET 写作路线。
- 语音陪练的播放按钮现在朗读当前题目句，而不是场景 hero 文案。
- 语音陪练每次作答写入统一 `answer()` 链路，包含 XP、每日统计、错题记录、会话计数和恢复后的进度。

### 4. 无障碍与安装体验

- 设置弹窗打开时对背景兄弟节点加 `inert`，保留 Escape、点击背景关闭和原始触发按钮焦点恢复。
- 低对比度的硬编码 focus ring 改为主题 token `--focus-ring`。
- `beforeinstallprompt` 在应用模块加载时就开始监听，不再依赖懒加载设置面板，避免错过一次性安装事件。

## 验证结果

```text
Vitest:       61 个测试文件，570 项通过
Python:       24 项通过
Node release: 27 项通过
词库:         5,822 条，POS 覆盖 99.09%
音标:         5,793 条有值，29 条为空（不伪造）
例句:         5,740 条有值，敏感/专名过滤通过
首装缓存:     10 个资源
```

完整门禁：

```bash
npm run validate
```

## 暂缓项

为避免一次性重写数据层，本轮没有引入 `ts-fsrs`、多词书数据库、CSV/Anki 导入、WebDAV/Gist 同步、BYOK AI、完整英文分级阅读或浏览器扩展。这些项目应在稳定的内容质量和发布链路之上单独规划并逐步上线。
