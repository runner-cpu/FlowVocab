# FlowVocab — Offline-First English Flow Studio

> **English** · [简体中文](README.zh-CN.md)

**Start with 5 English questions — zero account, zero ads, offline-first.** FlowVocab combines **FSRS-4.5 spaced repetition**, **key-slot typing flow**, **10-category offline error diagnostics**, **graded English stories with click-to-collect lookup**, **multi-deck / Anki / article import**, and **optional AES-256-GCM WebDAV & GitHub Gist sync** in a fast local-first PWA.

[Live Demo](https://runner-cpu.github.io/FlowVocab/) · [Quick Start](#quick-start) · [中文说明](README.zh-CN.md) · [Product & Design Contracts](PRODUCT.md) · [Contributing & Custom Decks](CONTRIBUTING.md)

![FlowVocab desktop workspace showing quick practice launcher and daily progress](docs/screenshots/home-desktop.png)

## Why FlowVocab?

| Capability | FlowVocab | Typical Static Vocab Apps |
| :--- | :--- | :--- |
| **Spaced Repetition** | Built-in **FSRS-4.5** scheduler (with classic 1/3/7/15/30d option), anti-gaming repeat guard, leech detection | Fixed interval ladder only |
| **Typing & Listening Flow** | Live character slots, subtle Web Audio key clicks, auto-pronunciation (`R` replay), UK/US spelling equivalence, `K` skip-known | Plain input box, manual audio |
| **Error Diagnostics** | 10-category offline rule engine + 48 curated confusable-word contrast cards + optional BYOK AI mnemonic coach | Right/wrong only |
| **Context Reading** | Graded English stories (A1/A2 -> B1 -> B2), on-demand Chinese toggle, paragraph TTS, click-any-word lookup & collect | Isolated word lists |
| **Open Decks & Ecosystem** | 5,822 ECDICT words + Programmer Tech English deck + CSV/TSV/TXT import + English article/SRT extractor + Anki TSV export | Locked single word bank |
| **Privacy & Sync** | 100% local IndexedDB, zero telemetry, optional **WebDAV / GitHub Gist** bidirectional merge with client-side **AES-256-GCM** | Account wall or single-device silo |
| **Dual-Device Ergonomics** | PC keyboard shortcuts (`1-4`, `Enter`, `R`, `K`) + mobile touch ergonomics & 10-asset lightweight PWA shell | Desktop-only or heavy bundle |

## Quick Start

Requires **Node.js >= 22.12.0**.

```bash
npm install
npm run dev
```

Run the full quality gate (TypeScript strict unused checks, lint, Vitest, Python tests, production build, bundle budget, PWA/release contracts, and lexical validation):

```bash
npm run validate
```

Build an offline-deliverable bundle with a localhost-only static server:

```bash
npm run build && npm run pack:offline
```

## Architecture & Deep Links

- **Hash Deep Links**: `#/module/vocab?deck=programmer-core&mode=spelling`, `#/module/vocab?due=1`, or `#/module/vocab?collect=resilient` (powers the built-in browser Bookmarklet).
- **Lazy Code Splitting**: All 6 training modules, Dashboard charts (ECharts), Settings panels, and Placement modal are dynamically split; initial JS stays under the 400 KiB budget and the Service Worker precaches only the 10-file entry shell.
- **Multi-Tab Safety**: IndexedDB writes are serialized via `navigator.locks`, synced across tabs via `BroadcastChannel`, and validated with strict allowlists on backup import.

## Data Provenance & Licensing

- Source code: **MIT** (see [LICENSE](LICENSE))
- Core vocabulary (5,822 words, 5 levels): **ECDICT** (MIT — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
- Filtered English examples (5,740 sentences): **Tatoeba** (CC-BY 2.0 FR — see `public/data/words/examples-attribution.json`)
- Bundled font: **Outfit** (SIL OFL 1.1 — see `public/licenses/outfit-OFL.txt`)
- Artwork & picture lessons: see [docs/ASSET_PROVENANCE.md](docs/ASSET_PROVENANCE.md)

## Documentation

- [README.zh-CN.md](README.zh-CN.md) — 完整中文介绍与目录说明
- [PRODUCT.md](PRODUCT.md) — Product positioning, core loops, and roadmap
- [DESIGN.md](DESIGN.md) — Design tokens, motion, accessibility, and contrast contracts
- [CONTRIBUTING.md](CONTRIBUTING.md) — Development workflow & community deck JSON/CSV schema
- [CHANGELOG.md](CHANGELOG.md) — Release history
- [SECURITY.md](SECURITY.md) — Security architecture & vulnerability disclosure
- [docs/optimization-release-2026-12-13.md](docs/optimization-release-2026-12-13.md) — Full optimization release report
