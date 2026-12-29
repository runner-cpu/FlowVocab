# Contributing to FlowVocab

Thanks for your interest in improving FlowVocab! Whether you are fixing a bug, polishing accessibility, or contributing a new themed vocabulary deck, this guide will help you get started.

## Development Workflow

1. Fork the repository and create a topic branch from `main`.
2. Install dependencies with Node.js >= 22.12.0:
   ```bash
   npm install
   npm run dev
   ```
3. Before opening a Pull Request, run the full validation suite:
   ```bash
   npm run validate
   ```
   This verifies strict TypeScript (`noUnusedLocals`, `noUnusedParameters`), design token contracts, Vitest unit tests, Python data tests, bundle size budget, PWA contracts, and word-bank integrity.

## Contributing a Community Vocabulary Deck

FlowVocab welcomes clean, openly licensed (MIT / CC0 / CC-BY) vocabulary decks (e.g., IELTS, TOEFL, GRE, Postgraduate, Business, Domain-Specific English).

### CSV / TSV Format (Direct User Import)

```csv
word,meaning,phonetic,example
idempotent,adj. 幂等的,/ˌaɪdemˈpəʊtənt/,Retrying an idempotent PUT request is always safe.
resilient,adj. 有韧性的,/rɪˈzɪliənt/,Resilient systems recover gracefully from partial outages.
```

### Built-in Deck JSON Schema

```json
{
  "id": "my-open-deck",
  "name": "Deck Display Name",
  "license": "MIT",
  "words": [
    {
      "id": "my-open-deck:resilient",
      "word": "resilient",
      "phonetic": "/rɪˈzɪliənt/",
      "meaning": "adj. 有韧性的；能迅速恢复的",
      "example": "Resilient systems recover gracefully from partial outages.",
      "exampleCn": "",
      "level": 2,
      "pos": "adj",
      "tags": ["my-open-deck"]
    }
  ]
}
```

### Content Quality Rules

- Use standard IPA symbols (no Cyrillic look-alikes like `ә`).
- Exclude profanity, slurs, adult content, and proper-noun mismatches from examples.
- Every deck PR must cite its data source and open license in `THIRD_PARTY_NOTICES.md`.
