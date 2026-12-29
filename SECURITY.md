# Security Policy

## Architecture Principles

- **Local-First & Zero Telemetry**: All learning progress, custom decks, and optional credentials (WebDAV / GitHub Gist / BYOK AI key) stay inside the user's browser storage and are never sent to any FlowVocab-operated server.
- **Client-Side Encryption**: When a sync passphrase is provided, sync payloads are encrypted locally via WebCrypto (`PBKDF2-SHA256`, 100,000 iterations + `AES-256-GCM`) before upload.
- **Strict Input Validation**: Backup imports validate every table against explicit field allowlists, cap unbounded arrays, and recompute canonical mistake IDs.
- **Content Security Policy**: `index.html` declares a strict CSP and builds boot-fallback DOM nodes without `innerHTML`.

## Reporting a Vulnerability

Please do not open a public issue for security vulnerabilities. Report privately via GitHub Security Advisories on `runner-cpu/FlowVocab`, including reproduction steps and impact assessment.
