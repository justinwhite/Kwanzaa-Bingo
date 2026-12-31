# AGENTS.md

Repository guidelines for automated agents and contributors working on **Kwanzaa Bingo Caller**.

## 1. Public-First Privacy & Security Policy

Treat every file, commit, asset, test fixture, and comment as public.

### Never Commit Sensitive or Personal Data
- **No PII or personal/family details:** Never include real names (especially family or children's names), nicknames, ages/birthdays, school/workplace names, personal emails, home locations, or personal photos in code, UI copy, comments, fixtures, sample data, or commit messages. Use generic placeholder labels (e.g., `"Player 1"`, `"Example User"`).
- **No secrets or credentials:** Never commit API keys, OAuth tokens, passwords, `.env` files, service-account JSONs, private keys (`*.pem`, `*.key`), or private/internal URLs or personal domains. If environment variables are ever introduced, document placeholder names only in `.env.example` and keep real `.env*` files gitignored.
- **No third-party copyrighted assets:** Use original/generated art, procedural canvas/SVG, Web Audio synthesis, or openly licensed assets with clear attribution.

### Pre-Commit Checklist (Every Commit & PR)
Before committing or pushing:
1. Run `git status` and `git diff --staged` to verify no unintended files, hardcoded domains/emails, personal info, or secrets are included.
2. Confirm no `.env*`, credential files, scratch files, or build/test artifacts (`dist/`, `node_modules/`, `playwright-report/`, `test-results/`, `coverage/`) are staged.
3. Keep commit messages and PR descriptions generic and free of personal details.
4. Ensure git commits use a public or GitHub `noreply` author email.

## 2. Architecture Conventions

- **Zero-dependency, offline-ready app:** [`index.html`](index.html) is a self-contained single-file static web application (HTML, CSS, JS, base64 `TILE_IMAGES`, and embedded `PRINTED_CARDS`). It must remain directly openable in any modern browser and deployable on static hosting (e.g., GitHub Pages) with no runtime build step or external CDN dependencies.
- **Printed card parity:** The 25 embedded 5×5 grids in `PRINTED_CARDS` inside `index.html` must stay synchronized with [`kwanzaa_bingo_illustrated_25_cards_corrected.pdf`](kwanzaa_bingo_illustrated_25_cards_corrected.pdf) (24 unique Kwanzaa squares plus center `"FREE SPACE"`).
- **Pure logic vs. UI boundaries:** Keep deterministic game logic (`cryptoRandInt`, `createShuffledDeck`, `isValidDeckState`, `evaluateCard`, `loadState` validation) cleanly separated from DOM rendering (`render`), audio (`playChime`), and speech synthesis (`speakSquare`) so it remains directly unit-testable.
- **Safe DOM rendering:** Always construct dynamic DOM content with `document.createElement` and `textContent` (never `innerHTML` with user-supplied input such as winner names).
- **Branch + PR workflow:** Work on feature branches and open Pull Requests against `main`. Do not push directly to `main`, and wait for explicit user approval before merging PRs.

## 3. Testing & Regression Guards

Development and test tooling lives in `package.json`, `scripts/`, and `tests/` and is never required at runtime to open `index.html`.

- **Before pushing any PR**, run:
  - `npm run check` — validates `index.html` syntax and static integrity
  - `npm run test:unit` — runs Node unit tests against the pure game logic and embedded card/tile data in `index.html`
  - `npm run test:e2e` — runs Playwright E2E smoke and layout tests against `index.html` served statically
- **Unit test guard:** Add or update tests in `tests/unit/` whenever changing shuffling, win-pattern evaluation, card data, or `localStorage` state loading/validation.
- **E2E regression guard:** Add or extend tests in `tests/e2e/` whenever adding a new view, modal, or control, or fixing a user-facing layout or UX bug (including mobile/desktop overflow checks).
