# Product

Flashcards is a small language-learning app for a few people. It starts with Chinese (HSK 1) and an English placeholder. Review and flip behavior is shared; card presentation and practice tools belong to each language mode. Users will be able to import additional decks later.

## Daily review

- Offer up to 5 new items each day per mode; review due cards before introducing new items.
- Choose meaning-to-term 70% of the time and term-to-meaning 30% of the time. This ratio is configurable per mode.
- Ratings are Forgot, Hard, and Good.
- Box intervals are 1, 2, 4, 7, 15, 30, and 60 days. Forgot resets to box 1 and a 1-day interval, and requeues the item in the current session. Hard keeps the current box. Good advances one box, up to the final box.
- Track reps, lapses, box, due date, and last-reviewed time for every user's card.

## Language modes

- Chinese (HSK 1 first): show characters, pinyin, meaning, Chinese speech audio, and a stroke-order link. Handwriting practice will start as a canvas/ghost-character stub.
- English: placeholder until its deck and card experience are ready.
- All interface copy is English and lives in `src/i18n/en.ts`.

## Data and access

Decks may be public or owned by a user. Users can read public and their own decks, and can write only their own rows. Review state and review logs are private to the user. Supabase service-role credentials must never be shipped to the client.


# My note
## Stack
TypeScript, Vite + React (PWA), Supabase (Postgres, Auth, Row Level Security), Vitest, GitHub Actions. Hosting: Cloudflare Pages or Vercel (free tier). UI language: English only, all UI strings in src/i18n/en.ts (no hardcoded strings in components).

## Architecture
- src/core: srs.ts (pure functions) + tests, session queue logic, shared types.
- src/languages: a LanguageMode interface { id, label, ttsLang, CardFront, CardBack, PracticeTools }, a registry, and two modules:
  - zh: card back shows each hanzi in a 4-cell (cross) grid, pinyin, audio button (speechSynthesis zh-CN), link to stroke order; a one-character handwriting canvas with an optional faint ghost character (implement later, stub now).
  - en: placeholder module showing "Coming soon"; ttsLang en-US.
- src/data/hsk1.json: 150 HSK 1 words {term, pronounce (pinyin), meaning (Vietnamese), meaning_lang: "vi"}. Include 10 samples; I will fill the rest.

## Note for now
Create ONLY these files, minimal but working:
1. README.md, docs/PRODUCT.md (rules above), docs/IMPORT_FORMAT.md (CSV/JSON import format: language, term, pronounce, meaning, meta)
2. .github/copilot-instructions.md (TypeScript strict, small pure functions, English UI strings via i18n file, no secrets in repo, tests for core logic, keep language-specific code inside src/languages)
3. package.json, tsconfig.json, vite.config.ts, .gitignore, .env.example (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
4. src/core/srs.ts + src/core/srs.test.ts
5. src/languages/types.ts, registry.ts, zh/index.tsx, en/index.tsx (stubs)
6. src/i18n/en.ts, src/data/hsk1.json
7. supabase/migrations/0001_init.sql: decks(id, language check in ('zh','en'), name, owner_id nullable), items(id, deck_id, term, pronounce, meaning, meaning_lang, meta jsonb), cards(user_id, item_id, reps, lapses, box, due_date, last_reviewed), review_logs(user_id, item_id, rating, direction, reviewed_at). RLS: users read public decks (owner_id null) and their own; write only their own rows.
8. .github/workflows/ci.yml: install, lint, test, build
9. src/main.tsx, src/App.tsx: placeholder with a mode switcher (Chinese / English)

Do not implement auth flows, import UI or styling yet. Never put the service-role key in client code. List assumptions at the end.