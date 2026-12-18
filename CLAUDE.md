# CLAUDE.md — berry-mellow-booth

Guidance for Claude / Claude Code (and any other AI assistant) working in this repository.

## What this project is

Berry Mellow booth book: an **offline-first PWA** (Vite + React + TypeScript) used on an iPhone or iPad at trade shows to capture buyer leads, style packs and **show prices**, then export the day (CSV / JSON backup) for follow-up.

- Leads stay on the device (IndexedDB, localStorage fallback). There is no backend.
- The app shell is cached by a service worker (`vite-plugin-pwa`) after the first online open.
- Base path is `/berry-mellow-booth/` (GitHub Pages project site).

## Public repository — data rules (strict)

This repository is **public**, and every push to `main` is deployed to public GitHub Pages.

- Use **show prices only**. Never add internal pricing data of any kind: no internal pricing, landed or factory pricing, or profit figures of any kind.
- Never add internal buyer notes, buyer tier strategy, private buyer contact lists, or real buyer emails/phones. Test data must stay fictional (e.g. `mina@example.com`, `213-555-0101`).
- Never add raw APN (cm.apnedi.com) exports, screenshots of internal systems, credentials, API keys or tokens.
- Never add network calls to external services. The app must keep working fully offline.
- The existing internal-pricing guard test (`describe("screen copy")` in `src/logic.test.ts`) must stay green. Do not weaken, skip or delete it.
- Before proposing any change, scan the diff for internal pricing words and for anything internal.

## Git and deployment rules

- **Never push directly to `main`.** `main` auto-deploys to public GitHub Pages via `.github/workflows/deploy-pages.yml`.
- Work on a branch and open a pull request. Merging to `main` happens only after Sura reviews and approves.
- Do not change the deploy workflow's triggers or permissions without Sura's approval.
- Do not commit build output (`dist/`), `node_modules/`, or generated icons that CI builds.

## Offline-first constraints

- No runtime dependency on the network: no remote fonts, CDNs, analytics, or API calls.
- Keep all new assets local and included in the service worker precache.
- Keep data on the device; exports happen only when the user taps Export / Copy.

## Commands

```bash
npm ci
npm test          # vitest unit tests, including the internal-pricing guard test
npm run build     # tsc --noEmit && vite build
npm run preview   # http://127.0.0.1:4173/berry-mellow-booth/
npm run test:e2e  # playwright (needs Chrome; see playwright.config.ts)
```

Always run `npm test` and `npm run build` before proposing a change, and report the exact results.

## Code map

- `src/persist.ts` — seeded shows (LA Market, Dallas, MAGIC LV) and storage choice
- `src/db.ts`, `src/backup.ts` — IndexedDB / localStorage and JSON backup
- `src/calc.ts`, `src/money.ts` — pack and dollar totals
- `src/csv.ts`, `src/summary.ts` — CSV exports (UTF-8 BOM) and the copy-summary text
- `src/components/` — UI
- `src/logic.test.ts` — unit tests and the internal-pricing guard test
- `e2e/booth.spec.ts` — offline, export and layout checks

## Show names

Seeded shows are names and dates only. Booth numbers and show operations are managed outside this app; do not add internal show notes here.
