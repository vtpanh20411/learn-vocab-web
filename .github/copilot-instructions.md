# Repository instructions

- Use strict TypeScript and small, pure functions for shared logic.
- Keep all English UI strings in `src/i18n/en.ts`; do not hardcode UI copy in components.
- Keep language-specific card UI and practice behavior inside `src/languages`.
- Add focused tests for core logic and run lint, tests, and build for relevant changes.
- Never commit secrets. Client-side Supabase code may use only the project URL and anon key; never put the service-role key in the repository or client bundle.
