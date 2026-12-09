# Flashcards

A small, installable language-learning app scaffold built with TypeScript, React, and Vite. Chinese (starting with HSK 1) and English share review logic while keeping their card experiences separate.

## Get started

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add the Supabase project URL and anon key when connecting a project. Never expose a service-role key in the browser.
4. Run `npm run dev`.

The current app is a language-mode placeholder. HSK 1 sample data is in `src/data/hsk1.json`; add future imported words using the format in [docs/IMPORT_FORMAT.md](docs/IMPORT_FORMAT.md). Product behavior is documented in [docs/PRODUCT.md](docs/PRODUCT.md).

## Checks

- `npm run lint`
- `npm test`
- `npm run build`

The Supabase schema and row-level security policies are in `supabase/migrations/`. Hosting can use Cloudflare Pages or Vercel; configure `npm run build` as the build command and `dist` as the output directory.
