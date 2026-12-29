# Changelog

All notable changes to FlowVocab are documented in this file.

## [3.0.0] — 2026-12

### Added
- **FSRS-4.5 Spaced Repetition Engine** (`src/engine/fsrs.ts`): DSR forgetting-curve scheduling, soft-landing on lapses, 10-minute intraday relearning step, leech detection (`lapses >= 4`), and user-selectable FSRS / Classic scheduler toggle.
- **Multi-Deck Engine & Ecosystem Interop** (`src/store/deckStore.ts`, `src/engine/deckImport.ts`): Built-in Programmer Tech English deck (60 terms), CET-4 / CET-6 thematic filters, custom CSV/TSV/TXT deck import, English article/SRT subtitle vocabulary extractor, and Anki TSV export for decks and mistakes.
- **Zero-Account Encrypted Cloud Sync** (`src/store/syncEngine.ts`, `src/engine/cryptoSync.ts`): Bidirectional deterministic merge for WebDAV (Jianguoyun / Nextcloud) and GitHub Gist with optional client-side PBKDF2 + AES-256-GCM encryption.
- **90-Second Quick Placement** (`src/engine/placement.ts`, `src/components/onboarding/PlacementModal.tsx`): 12-word adaptive placement test that recommends a track and marks known words as mastered.
- **Optional BYOK AI Coach** (`src/engine/byokAi.ts`): Opt-in OpenAI / DeepSeek / local Ollama mnemonic & example generator inside `ErrorCard`; 100% offline when disabled.
- **Typing Flow & Graded English Reading**: Live character slots with Web Audio key clicks, auto-pronunciation (`R` replay), `K` skip-known shortcut, UK/US spelling equivalence, rewritten A1/A2-B2 graded English stories with click-to-lookup & collect, and Bookmarklet + URL query deep links.
- **Open-Source Governance**: Bilingual README (`README.md` / `README.zh-CN.md`), `CONTRIBUTING.md`, `SECURITY.md`, `PRODUCT.md`, `DESIGN.md`, Dependabot, and PR template.

### Fixed & Hardened
- Fixed ECDICT frequency inversion, pinned 92 core/picture words to level 0, removed typos/profanity/proper-noun mismatches, and normalized Cyrillic phonetics to IPA.
- Slimmed Service Worker precache from 121 files (3.23 MB) to 10 core entry assets; lazy-split all 6 training modules and decoupled static content counts to reduce initial JS from 382 KB to ~340 KB.
- Added `BroadcastChannel` + `navigator.locks` multi-tab concurrency safety, strict allowlist validation on backup import, canonical mistake ID recomputation, DOM-safe boot fallback with CSP, and `127.0.0.1` binding + path-traversal guard on offline delivery server.
- Fixed WCAG 2.2.1 error card retention, window-level modal focus trap with `inert`, high-contrast focus rings, color-blind-safe icons, safe-area update banner, unified `PLANET_STAGES`, and strict `noUnusedLocals` / `noUnusedParameters`.
