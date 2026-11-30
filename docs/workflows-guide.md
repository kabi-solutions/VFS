# VFS / Vector by Vault — Client Workflows Guide

**Purpose:** Durable source of truth for every role workflow so the team can track product coverage and present to the client.  
**Live:** https://vfs-swart.vercel.app  
**Client canvas:** Cursor Canvas `vfs-workflows-guide` (interactive role tabs — open beside chat in Cursor).  
**Update rule:** When UX or lifecycle flows change, update this file (and the Cursor Canvas overview if the client presentation changes). See `AGENTS.md`.

---

## 1. Roles

| Role | Portal | Primary job |
| --- | --- | --- |
| **Borrower** | `/portal/borrower` | Apply, finish package, respond to info requests, authorize credit checks, request draws, track gates |
| **Vault** (ops) | `/portal/vault` | Intake, LOI, assignments, credit checks, conditions oversight, orgs, attribution |
| **Processor** | `/portal/processor` | Package assembly, info requests, docs, credit request, draw ops |
| **Lender** | `/portal/lender` | Underwriting, conditions, clear to close, credit request, draw decisions |
| **Escrow** | `/portal/escrow` | Closing prep / signing & funding document intake |
| **Brokers** (marketing, not a portal role) | `/brokers` | Referral form → Vault notification; borrower still Applies |

Org types in schema also include `capital_partner` (partner apply surface); capital partners deploy as **lender** orgs on files.

---

## 2. Auth paths

| Path | Route | Behavior |
| --- | --- | --- |
| **Apply password** | `/apply` → create application | Sets portal password on the borrower user; opens borrower session when possible (“Open my portal”) |
| **Client Login** | `/login` | Email + password or magic link; role comes from `users.role`, not the browser |
| **Forgot / update password** | `/forgot-password`, `/update-password` | Supabase auth reset flow |
| **Role portals** | `/portal/{borrower\|vault\|processor\|lender\|escrow}` | Middleware + session; demo role switcher only when `NEXT_PUBLIC_ENABLE_DEMO_ROLE_SWITCHER=true` |
| **Auth callback** | `/auth/callback` | Magic-link / OAuth return |

Mock mode (`NEXT_PUBLIC_DATA_SOURCE=mock`) uses local demo users; production uses Supabase Auth + `users` profile.

---

## 3. End-to-end lifecycle (six client gates + internal statuses)

Marketing “six gates” map to portal statuses:

| Client gate | Portal status(es) | Who moves it |
| --- | --- | --- |
| 1. Application | `application_submitted` | Borrower submits Apply |
| 2. Initial review | `initial_review` | Vault starts review |
| 3. Package | `loi_issued` → `package_submission` (+ soft completeness) | Vault issues LOI; processor/borrower finish package |
| 4. Underwriting | `underwriting` | Processor submits package to lender |
| 5. Clear to close | `clear_to_close` | Lender clears after conditions |
| 6. Funding | `closing_prep` → `signing_funding` → `funded` | Vault/escrow path; Vault marks funded |

Also: `info_requested` (loop), `denied`.

Canonical order:

`application_submitted` → `initial_review` → `loi_issued` → `package_submission` → (`info_requested` ↔ resume) → `underwriting` → `clear_to_close` → `closing_prep` → `signing_funding` → `funded`

### 3.1 Info-request loops

1. Vault / processor / lender **Request info** with a note → status `info_requested`, `info_requested_from` stores prior stage; borrower notified (+ message).
2. Borrower supplies docs/package updates.
3. Ops **Resolve info** → file returns to `info_requested_from` (default `package_submission`).

### 3.2 LOI

- Vault **Generate LOI** on `initial_review` → PDF attached as `doc_type: loi`, status `loi_issued`, notification fired.
- Implementation: `src/lib/apply/loi-pdf.ts` + portal action `generate_loi`.

### 3.3 Conditions (satisfy / waive)

- Lender (or vault/processor) **Issue conditions** (sample or custom) while in underwriting.
- Ops marks each condition `satisfied` | `waived` | `open`.
- Clear to close is a separate status transition after diligence is ready — conditions UI does not auto-CTC.

### 3.4 Assignments

| Assignment | Actor | Effect |
| --- | --- | --- |
| Processor user | Vault | Sets `assigned_processor_id` + `processor_org_id` |
| Lender org | Vault / processor | Sets `lender_org_id` |
| Escrow org | Vault / processor / lender | Sets `escrow_org_id` |

Access to a file is RLS-scoped via `private.can_access_application`.

### 3.5 Draws

- Applies to `rehab_fix_flip`, `ground_up`, `new_construction`.
- Ops **Create draw schedule** (default milestone weights of loan amount).
- Borrower **Request draw** → ops/lender Approve / Fund / Reject.
- Table: `draw_schedules`; notifications on request and decisions.

### 3.6 Notifications

- In-app `notifications` table; optional Resend email + Slack webhook.
- Triggers today include: application submitted, info requested, LOI, conditions, draws, funded/denied/CTC, broker referral, **credit check requested/completed/fee**.
- Inbox: `/portal/{role}/notifications`.

### 3.7 Broker referral

- `/brokers` form → `POST /api/brokers/refer` → `broker_referrals` row + Vault staff notify (+ Slack when configured).
- Brokers do not get a portal role; borrowers still enter via Apply / screener.

### 3.8 Deal screener & calculators

| Tool | Route | Algo / behavior |
| --- | --- | --- |
| Deal screener | `/screener` | Four fields → fit band `likely` / `edge` / `unclear` from loan size vs `FIT_LOAN_SIZE_*` — **not a credit decision** |
| Fix & flip | `/resources/tools/fix-flip` | Client-side ARV / basis / profit framing |
| Bridge cash-to-close | `/resources/tools/bridge-cash-to-close` | Cash-to-close estimate |
| DSCR | `/resources/tools/dscr` | DSCR calculator (no published minimum DSCR as policy) |
| Draw schedule | `/resources/tools/draw-schedule` | Milestone % helper |

Calculators carry a diligence disclaimer (`src/lib/config/calculator-disclaimer.ts`). Do **not** invent hard credit-score cutoffs on marketing pages.

---

## 4. Apps / algorithms

| Capability | Where | Notes |
| --- | --- | --- |
| **Package completeness scoring** | `getPackageCompleteness()` in `src/lib/apply/package.ts` | Soft-required gaps; `package_complete` boolean; UI `PackageCompletenessPanel` |
| **Fit / screener evaluation** | `DealScreener` + `fit-criteria.ts` | Size/product shape only |
| **Calculators** | `src/components/marketing/tools/*` | Client-side; no underwriting commitment |
| **Draw schedule logic** | Portal seed weights 25/35/25/15 of loan amount | Editable notes/status; not a funding commitment |
| **LOI generation** | `buildLoiPdf` | PDF + `loi_documents` registry |
| **Notification triggers** | `src/lib/notify.ts` + action routes | Service-role insert; optional email/Slack |
| **Credit check** | `src/lib/credit-check/*` | Provider interface + fees — see §5 |

---

## 5. Credit check workflow

Credit checks run **when diligence needs them** (package / underwriting / condition “credit report”), not as a hard Apply day-one step unless the soft package already expects a report after credit authorization.

### 5.1 Paths

| Path | Who starts | Who finishes | Result |
| --- | --- | --- | --- |
| **Path 1 — Provider run** | Vault / processor / lender **Request (provider run)** | Same roles **Run & attach report** | Provider pulls; score summary stored; PDF attached as `documents.doc_type = credit_report`; fee due |
| **Path 2 — Borrower initiated** | Ops **Request (borrower path)** | Borrower (or ops) **Authorize & start** | We retrieve score + docs from provider; attach report; fee due |

Statuses: `requested` | `awaiting_authorization` | `in_progress` | `completed` | `failed` | `cancelled`.

### 5.2 Fee model

```
total_fee_cents = provider_fee_cents + vault_fee_cents
```

- **Provider fee** — vendor charge (env default sandbox `$24.99`).
- **Vault fee** — Vault markup (env default `$5.00`).
- **Fee status** — `due` | `paid` | `waived` (ops updates on the file).

No invented FICO cutoffs are published on marketing pages; score summary on the file is diligence data only.

### 5.3 Role cheat sheet

| Role | Actions |
| --- | --- |
| Vault / Processor / Lender | Request either path; run provider pull; cancel open checks; mark fee paid/waived |
| Borrower | Authorize & start on borrower-path checks; see status/fee/score summary; download attached report from Documents |
| Escrow | Read-only via document access if assigned; credit panel hidden |

### 5.4 Package / conditions linkage

- Soft package lists **Credit report** as soft-required once `credit_authorization_acknowledged` is true; attaching `credit_report` clears that gap.
- Lenders may also issue a condition such as “Current credit report” and satisfy/waive it independently.

### 5.5 Provider interface & env

```
CREDIT_CHECK_PROVIDER=mock|http          # default mock
CREDIT_CHECK_PROVIDER_FEE_CENTS=2499
CREDIT_CHECK_VAULT_FEE_CENTS=500
CREDIT_CHECK_HTTP_BASE_URL=              # required when provider=http
CREDIT_CHECK_HTTP_API_KEY=               # required when provider=http
```

- `CreditCheckProvider` with `mock` (sandbox) and generic `http` stub (`POST {base}/v1/credit-checks`).
- Plug SoftPull / Experian Connect / Array later by pointing HTTP env at an adapter — no redesign required.
- Table: `credit_checks` (migration `20261130240000_credit_checks`); RLS aligned with application access.

### 5.6 Notifications

- `credit_check_requested` — borrower + vault
- `credit_check_completed` — borrower + vault
- `credit_check_fee` — vault when fee status changes

---

## 6. Quick role maps

### Borrower
Apply → portal → complete soft package → respond to info requests → authorize credit (if asked) → request draws → watch notifications through funding.

### Vault
Pipeline → start review → generate LOI → assign processor/lender/escrow → request credit when needed → oversee conditions/draws → closing/funding marks → orgs/reporting.

### Processor
Workqueue → package completeness → info requests → docs → credit request → submit to underwriting → draw ops.

### Lender
Underwriting queue → conditions → credit request → clear to close → draw decisions.

### Escrow
Closing queue → document intake through signing & funding.

### Broker
`/brokers` referral → Vault follows up; introduce borrower to Apply / screener.

---

## 7. Maintenance checklist (contributors)

When you change product workflows:

1. Update **this file** (`docs/workflows-guide.md`).
2. Update the **Cursor Canvas** workflows overview if the client-facing story changes.
3. Keep portal actions, notifications, and soft-package rules consistent with the narrative above.
4. Do not add hard credit-score cutoffs to marketing copy.
