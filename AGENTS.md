<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## VFS product workflows (keep current)

- **Source of truth:** [`docs/workflows-guide.md`](docs/workflows-guide.md) — exhaustive role workflows (who / preconditions / required fields & docs / optional / system effects / next & failure paths), six-gate status machine, Apply soft+hard requirements, credit-check fees, RLS expectations.
- **Keep in sync with code:** `src/lib/apply/package.ts` (soft package completeness), `ApplyWizard` / `ApplyPhasePanels` (hard Apply gates), `src/app/api/portal/applications/[id]/actions/route.ts` + `src/lib/data/actions.ts` (ops gates), `credit-checks/route.ts`, `src/lib/credit/*` (attestation, parse-report, validity, contact-prefill), `status-labels.ts`, `fit-criteria.ts`, and RLS migrations.
- When you change Apply → portal gates, role actions, notifications, draws, LOI, screener/calculators, broker referral, or credit checks, **update that guide** in the same change.
- If the client-facing presentation of those flows changes, also refresh the workflows Cursor Canvas overview (high level; markdown remains detailed SoT).
- Do not invent hard credit-score cutoffs on marketing pages.
