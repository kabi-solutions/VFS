# VFS / Vector by Vault — Client Workflows Guide

**Purpose:** Exhaustive source of truth for every role workflow so the team can track product coverage and present to the client.  
**Live:** https://vfs-swart.vercel.app  
**Client canvas:** Cursor Canvas `vfs-workflows-guide` (high-level role tabs — open beside chat in Cursor).  
**Code sync:** Keep requirements aligned with `src/lib/apply/package.ts` (soft package), `src/components/apply/ApplyWizard.tsx` + `ApplyPhasePanels.tsx` (Apply hard gates), `src/app/api/portal/applications/[id]/actions/route.ts` + `src/lib/data/actions.ts` (ops gates), `src/app/api/portal/applications/[id]/credit-checks/route.ts`, `src/lib/labels/status-labels.ts`, `src/lib/config/fit-criteria.ts`, and RLS in `supabase/migrations/*`. See `AGENTS.md`.

---

## 1. Roles

| Role | Portal home | Primary job |
| --- | --- | --- |
| **Borrower** | `/portal/borrower` | Apply, finish soft package, respond to info requests, authorize credit checks, request draws, track gates |
| **Vault** (ops) | `/portal/vault` | Intake, LOI, assignments, credit checks, conditions/draws oversight, closing/funding marks, orgs, attribution |
| **Processor** | `/portal/processor` | Package assembly, info requests, docs, credit request, submit to UW, draw ops |
| **Lender** | `/portal/lender` | Underwriting, conditions, clear to close, credit request, draw decisions, escrow assign |
| **Escrow** | `/portal/escrow` | Closing prep → signing & funding document path; can mark funded |
| **Brokers** (marketing, not a portal role) | `/brokers` | Referral form → Vault notification; borrower still Applies |

Org types in schema also include `capital_partner` (partner apply surface); capital partners deploy as **lender** orgs on files.

### 1.1 RLS / file access (`private.can_access_application`)

| Role | Can see a file when |
| --- | --- |
| **vault** | Always |
| **borrower** | `borrower_id = current user` |
| **processor** | `assigned_processor_id = current user` **or** `processor_org_id = current org` |
| **lender** | `assigned_lender_id = current user` **or** `lender_org_id = current org` |
| **escrow** | `assigned_escrow_id = current user` **or** `escrow_org_id = current org` |

Related tables (`documents`, `conditions`, `draw_schedules`, `credit_checks`, `messages`, etc.) gate on the same application access helper. `broker_referrals` select is vault-only. Notifications: own rows, or vault can select all.

### 1.2 Who assigns whom (person + org)

Assignments pick a **specific staff user**; the API also stamps that user’s organization.

| Role to assign | When (status) | Who can assign (UI) | Action | Persisted fields |
| --- | --- | --- | --- | --- |
| **Processor** | `initial_review` | Vault | `assign_processor` + `processorUserId` | `assigned_processor_id`, `processor_org_id` |
| **Lender** | `package_submission` | Vault or Processor | `assign_lender` + `lenderUserId` | `assigned_lender_id`, `lender_org_id` |
| **Escrow** | `clear_to_close` | Vault or Lender | `assign_escrow` + `escrowUserId` | `assigned_escrow_id`, `escrow_org_id` |

Assignee receives an in-app notification (`processor_assigned` / `lender_assigned` / `escrow_assigned`). File workspace and `/portal/vault/assignments` show the person (and org). Demo staff password: `VfsDemo-Admin-2026!` (`vault.ops@vaultfs.com`, `processor@apexprocessing.example`, `uw@summitpc.example`, `closing@pacificescrow.example`, plus `*2@` counterparts).

---

## 2. Auth paths

| Path | Route | Who | Required | System effects | Failure / next |
| --- | --- | --- | --- | --- | --- |
| **Apply password** | `/apply` → submit | Borrower | Email + optional “Choose a Vector by Vault password” (server generates `Vfs-…!` if blank); hard Apply fields (§4) | Creates/updates Auth user + `users` (role `borrower`); sets password; inserts `loan_applications` at `application_submitted`; status event; optional doc metadata; attempts `signInWithPassword` / magiclink OTP (`establishSession: true`); notifications `application_submitted` to borrower + vault (+ Slack when configured) | Auth/create errors surface as submit error; upload failures warn to re-upload in portal |
| **Client Login** | `/login` | Any role | Email + password **or** magic link | Session; role from `users.role` (not browser) | Wrong credentials / missing email delivery |
| **Forgot / update password** | `/forgot-password`, `/update-password` | Any | Supabase reset flow | Password updated | Token expired → restart reset |
| **Role portals** | `/portal/{borrower\|vault\|processor\|lender\|escrow}` | Matching role | Valid session | Middleware + session; demo role switcher only if `NEXT_PUBLIC_ENABLE_DEMO_ROLE_SWITCHER=true` | Unauthorized → login |
| **Auth callback** | `/auth/callback` | Any | Magic-link / OAuth return | Completes session | Invalid token |

Mock mode (`NEXT_PUBLIC_DATA_SOURCE=mock`) uses local demo users; production uses Supabase Auth + `users` profile.

---

## 3. End-to-end lifecycle (six client gates + internal statuses)

Marketing “six gates” map to portal statuses (`applicationStatusLabels` in `src/lib/labels/status-labels.ts`):

| Client gate | Portal status(es) | Who moves it (primary UI) | Action API |
| --- | --- | --- | --- |
| 1. Application | `application_submitted` | Borrower submits Apply | Create application (not portal actions) |
| 2. Initial review | `initial_review` | Vault **Start review** | `transition` → `initial_review` |
| 3. Package | `loi_issued` → `package_submission` (+ soft completeness) | Vault **Generate LOI** then **Move to package** | `generate_loi`; `transition` → `package_submission` |
| 4. Underwriting | `underwriting` | Processor **Submit to lender** (or lender issues conditions) | `transition` → `underwriting`; or `issue_conditions` |
| 5. Clear to close | `clear_to_close` | Lender **Clear to close** | `transition` → `clear_to_close` |
| 6. Funding | `closing_prep` → `signing_funding` → `funded` | Lender **Move to closing prep**; Escrow **Signing & funding** / **Mark funded** (Vault demo override also) | `transition` |

Also: `info_requested` (loop), `denied`.

**Canonical happy path:**

`application_submitted` → `initial_review` → `loi_issued` → `package_submission` → (`info_requested` ↔ resume) → `underwriting` → `clear_to_close` → `closing_prep` → `signing_funding` → `funded`

**Status event side effects** (`pushStatus` in actions route):

- Writes `status_events` row (`from_status`, `to_status`, `note`, `actor_id`).
- Sets `denied_at` when `denied`; `funded_at` when `funded`.
- Clears `info_requested_from` unless moving **to** `info_requested`.
- Notifications on selected transitions: `denied`, `clear_to_close`, `funded` (see §12).

Vault UI also exposes a **Demo override** chip strip for forced status jumps (demo / mock tooling).

---

## 4. Apply workflow (Borrower) — exhaustive substeps

**Who:** Prospective borrower (unauthenticated until submit).  
**Entry:** `/apply` (optional query prefill from screener/calculators — see §14).  
**Draft:** `applyDraftStore` persists package locally; resume prompt on return.  
**Soft vs hard:** Soft package gaps never block submit. Hard gates block Next/Submit only on Deal phase items below.

### 4.0 Soft-completeness engine (ops backend; not borrower-facing)

- Function: `getPackageCompleteness(pkg, loanType, docTypes)` in `src/lib/apply/package.ts`.
- Severity: items are `required_for_package` (soft) or conceptually recommended.
- On submit / package save: `loan_applications.package_complete = (missing.length === 0)` — retained for ops / reporting.
- **Borrower / application UI:** do **not** surface Package completeness meters, “N items outstanding,” or missing-item badges. Borrower portal uses `PackageContinuationForm` without a completeness panel.

### 4.1 Phase: Your deal (~2 minutes) — hard gates

#### Step: Property (`deal` / `property`)

| Item | Required? | Notes |
| --- | --- | --- |
| Subject property street address (`subject_property.address`) | **Hard** to continue | Min length 3 |
| Property type (`property_type`: `sfr` \| `condo` \| `pud` \| `units_2_4` \| `units_5_plus`) | Soft later | Chip “helps” on Deal; soft-required in profile detail |
| Transaction type (`purchase` \| `rate_term_refinance` \| `cash_out_refinance`) | Soft later | Shown on Deal loan-adjacent UI |

**Next:** Loan. **Failure:** Stay on step with hard error.

#### Step: Loan (`deal` / `loan`)

| Item | Required? | Notes |
| --- | --- | --- |
| Loan type (`loan_type`) | **Hard** | `private_money`, `rehab_fix_flip`, `bridge`, `ground_up`, `new_construction`, `dscr_non_qm` |
| Loan amount (`loan_request.loan_amount`) | **Hard** | Parsed money > 0 |
| Ground-up force | **Hard** when triggered | If Level 5 / 50%+ expansion / `requesting_ground_up`, loan type must be `ground_up` or `new_construction` (`resolveForcedGroundUpLoanType`) |
| Loan term (`loan_term_years`: `1` \| `2`) | Soft | |
| Exit strategy / hold months (Deal helpers) | Soft | Prefill may set hold from screener timeline |
| Purchase price / ARV / rehab budget fields | Soft | Soft rules in package detail |

**Next:** Contact. **Failure:** Hard errors block Next.

#### Step: Contact (`deal` / `contact`)

| Item | Required? | Notes |
| --- | --- | --- |
| First name | **Hard** | |
| Last name | **Hard** | |
| Email | **Hard** | Valid email format |
| Cell phone | **Hard** | Min length 7 |
| Business-purpose attestation (`business_purpose_attested`) | **Hard** | Exact copy: `BUSINESS_PURPOSE_ATTESTATION` |
| Portal password | Optional | If blank, server generates; shown once after submit |
| Co-borrower toggle | Optional | Soft package expands if on |

**Next:** Profile (or Submit from contact when finishing Deal-only path via Continue). Submit allowed with soft gaps.

### 4.2 Phase: Your profile — soft package (complete in Apply or portal)

#### Step: Borrower (`profile` / `borrower`)

Soft-required for **borrower** (and **co-borrower** if `has_co_borrower`):

| Field | Soft-required |
| --- | --- |
| `first_name`, `last_name` | Yes |
| `marital_status` (`married` \| `unmarried` \| `separated`) | Yes |
| `primary_residence_address` | Yes |
| `owns_primary_residence` | Yes (boolean) |
| `years_at_primary_residence` | Yes |
| `mailing_address` | Yes unless `mailing_same_as_primary` |
| `estimated_credit_score` | Yes |
| `estimated_annual_income` | Yes |
| `estimated_liquid_assets` | Yes |
| `cell_phone`, `email` | Yes |
| Employment: `self_employed`, `employer_name`, `position_title`, `employer_phone`, `employer_address` | Yes |
| `middle_name`, `secondary_phone` | Optional |
| SSN / DOB | **Not collected** in public Apply yet (TODO in code) |

#### Step: Declarations (`profile` / `declarations`)

| Item | Soft-required |
| --- | --- |
| `business_purpose_attested` | Yes (also hard on Deal contact) |
| `ecoa_appraisal_acknowledged` | Yes — `ECOA_APPRAISAL_ATTESTATION` |
| `credit_authorization_acknowledged` | Yes — `CREDIT_AUTHORIZATION_ATTESTATION` |
| All declaration booleans (must not be `null`): `outstanding_judgments`, `bankrupt_last_7_years`, `foreclosure_history`, `party_to_lawsuit`, `delinquent_federal_debt`, `felony_conviction`, `civil_union_or_non_borrowing_spouse`, `us_citizen`, `permanent_resident_alien`, `intend_occupy_primary` | Yes |
| `intend_occupy_primary === true` | Soft **conflict** gap (investor loans require non-owner occupancy) |

#### Step: Property & loan detail (`profile` / `details`)

**Subject property soft-required:** `address`, `city`, `state`, `postal`, `property_type`, `number_of_units`, `occupancy` (`leased` \| `vacant`), `estate_held` (`fee_simple` \| `leasehold`), `construction_method` (`site_built` \| `manufactured`), `cross_collateralization`; if true → `cross_collateral_property_count`.

**Loan request soft-required:** `transaction_type`, `loan_amount`, `loan_term_years`, `purchase_price`, `estimated_property_value`, `requesting_rehab_financing`, `requesting_ground_up`.  
If rehab or ground-up requested: `budget_amount`, `estimated_arv`.  
If refinance (`rate_term_refinance` \| `cash_out_refinance`): `refinance_current_debt`, `refinance_original_cost`, `refinance_year_acquired`, `refinance_as_is_value`, `refinance_rehab_completed`, `refinance_rehab_to_complete`.

**Vesting soft-required:** `vesting_in` (`entity` \| `individual`); if entity: `entity_name`, `entity_type` (`llc` \| `corp` \| `trust` \| `llp` \| `individual` \| `other`), `entity_state`, `ein`.

#### Step: Contacts (`profile` / `contacts`)

| Contact block | Soft-required fields |
| --- | --- |
| Interior access | `name`, `phone`, `email`, `relationship` |
| Escrow / title | `name`, `company`, `phone`, `email` |
| Insurance | `name`, `company`, `phone`, `email` |

#### Step: Strategy (`profile` / `strategy`)

Always soft-required: `plan_for_property` (`flip` \| `rental` \| `bridge`), `anticipated_hold_months`, `investment_strategy`, `exit_strategy` (`sell` \| `refinance` \| `other`), `exit_strategy_detail`, `rehab_or_upgrade`.

If `rehab_or_upgrade`: `estimated_rehab_cost`, `estimated_arv`, `scope_of_work`, `adding_square_footage`, `expands_structure_50_percent`, `work_already_begun`; if adding sqft → `added_square_footage`.

If plan `rental`: `projected_monthly_rent`, `plan_increase_rents`; if increasing → `future_monthly_rent`.

If cash-out refinance: `cash_out_proceeds_use`.

### 4.3 Phase: Your package — soft package

Budget / Contractor substeps appear only when `needsConstructionBudgetPackage` / `needsContractorPackage` are true (rehab financing, ground-up flags, strategy rehab, or loan types `rehab_fix_flip` \| `ground_up` \| `new_construction`).

#### Step: Track record (`package` / `track`)

**When soft-required:** loan type ∈ `private_money`, `bridge`, `rehab_fix_flip`, `ground_up`, `new_construction`, `dscr_non_qm`.  
**Requirement:** ≥1 complete row: `status`, `project_type`, `titled_owner`, `property_address`, `city`, `state`, `zip`, `purchase_date`, `purchase_price`, `renovation_costs` (disposition fields optional). Label: “At least one complete track-record project (last 24 months)”.

#### Step: SREO (`package` / `sreo`)

**When soft-required:** same loan types as track **or** `cross_collateralization === true`.  
**Requirement:** ≥1 complete row (or ≥ `cross_collateral_property_count` when cross-collateral): needs `street_number`, `street_name`, `city`, `state`, `zip`, `property_type`, `purchase_price`, `estimated_as_is_value`, `monthly_gross_rent`. Other SREO columns optional for completeness.

#### Step: Budget (`package` / `budget`) — when shown

Soft-required: `construction_level` (1–5), `finish_level` (`basic` \| `mid_range` \| `high_end`), `renovation_description`, and either in-form line items (line + amount > 0) **or** uploaded `construction_budget` / `rehab_budget` **or** `strategy.rehab_budget_attached === true`. Default line-item template: `DEFAULT_CONSTRUCTION_LINE_ITEMS`.

**Level 5 / expansion:** forces ground-up loan request flags / loan type (`applyGroundUpLoanRequestFlags`, `resolveForcedGroundUpLoanType`).

#### Step: Contractor (`package` / `contractor`) — when shown

Soft-required:

| Item | Rule |
| --- | --- |
| `role` | `owner_builder` **or** `general_contractor` (mutually exclusive) |
| Owner-builder | `owner_builder_name`, `owner_builder_street`, `planned_project_levels` (≥1) |
| GC | `business_entity_name`, `phone`, `email` |
| `release_authorized` | Yes |
| License | `license_state` + `license_number` unless `no_contractor_license` |
| Docs (by role) | See §4.4 contractor docs |

Optional rich fields (sales history, references, etc.) exist on the form but are not soft-required unless listed above.

#### Step: Documents (`package` / `documents`)

Upload constraints: MIME ∈ `ALLOWED_UPLOAD_MIME_TYPES`; max `MAX_UPLOAD_BYTES` (25 MB). After submit, files go to Storage bucket `application-documents`.

**Core soft docs:**

| `doc_type` | Soft-required when |
| --- | --- |
| `bank_statements` | Always |
| `photo_id` | Always |
| `entity_docs` | `vesting_in === entity` |
| `purchase_contract` | `transaction_type === purchase` |
| `payoff_statement` | Refinance types |
| `lease_agreement` | `occupancy === leased` |
| `credit_report` | Once `credit_authorization_acknowledged` (usually attached later via Credit check) |

**Contractor soft docs** (`contractorDocRequirements`):

| Condition | Docs |
| --- | --- |
| Licensed | `contractor_license` |
| GC | `commercial_gl_insurance`, `contractor_drivers_license`, `contractor_w9` |
| `has_employees === true` | `workers_comp_insurance` |
| Owner-builder | `commercial_gl_insurance` **or** `personal_liability_insurance` |

Upload picker also allows: `insurance`, `rehab_budget`, `construction_budget`, `sreo_schedule`, `track_record_schedule`, `other`, etc. (`docTypeLabels`).

### 4.4 Apply submit — system effects

**Preconditions:** Hard Deal fields valid; ground-up force satisfied if applicable.

**Effects:**

1. `users` + Auth password sync; role `borrower`.
2. `loan_applications` insert: status `application_submitted`, `package` JSON, `package_complete`, `attribution_source_id` default `direct_apply`, property/loan snapshot columns, optional `prior_application_id`.
3. `status_events` → `application_submitted`.
4. Metadata-only `documents` rows (`status: pending`, `/meta/` path) for draft docs without File bytes; real files uploaded post-session via `/api/applications/[id]/documents`.
5. Session established when possible; password returned once in UI.
6. Notifications: borrower + vault (`application_submitted`); Slack for that kind when webhook set.
7. Draft cleared from local store.

**Next:** Borrower portal file; Vault pipeline **Start review**. Soft gaps remain until package continuation.

**Failure paths:** Create/auth errors; partial upload warning → re-upload in portal.

---

## 5. Ops gate workflows (by status)

Each step lists actor, preconditions, required inputs, optional inputs, system effects, next / failure.

### 5.1 Start initial review

| | |
| --- | --- |
| **Who** | Vault |
| **UI** | **Start review** when status = `application_submitted` |
| **Preconditions** | File exists; vault access |
| **Required** | None beyond status |
| **Optional** | Note via transition API |
| **Effects** | Status → `initial_review`; status event note default “Vault opened initial review.” |
| **Next** | Generate LOI **or** Deny |
| **Failure** | Deny (§5.12) |

### 5.2 Generate LOI

| | |
| --- | --- |
| **Who** | Vault |
| **UI** | **Generate LOI** when status = `initial_review` |
| **Preconditions** | `initial_review` |
| **Required** | Application snapshot fields for PDF (`buildLoiPdf` / `loiPdfInputFromApplication`) |
| **Optional** | — |
| **Effects** | PDF uploaded to `application-documents`; `documents` row `doc_type: loi`, `status: received`; `loi_documents` registry row; status → `loi_issued`; notify `loi_issued` |
| **Next** | Assign processor; **Move to package** |
| **Failure** | Storage/upload or insert error |

Also on `initial_review`: **Assign processor** (select processor **person** → `assign_processor`).

### 5.3 Assign processor

| | |
| --- | --- |
| **Who** | Vault |
| **Action** | `assign_processor` + `processorUserId` |
| **Required** | User with `role = processor` |
| **Effects** | Sets `assigned_processor_id`, `processor_org_id` from processor’s org; notifies assignee |
| **Next** | Processor sees file via RLS |

### 5.4 Move to package submission

| | |
| --- | --- |
| **Who** | Vault |
| **UI** | **Move to package** when `loi_issued` |
| **Effects** | Status → `package_submission` |
| **Next** | Processor package work / borrower soft package |

### 5.5 Assign lender (person + org)

| | |
| --- | --- |
| **Who** | Processor or Vault (UI on `package_submission`) |
| **Action** | `assign_lender` + `lenderUserId` |
| **Required** | User with `role = lender` |
| **Effects** | Sets `assigned_lender_id`, `lender_org_id` from lender’s org; notifies assignee |
| **Next** | Assigned lender (and org peers) access file via RLS |

### 5.6 Request info

| | |
| --- | --- |
| **Who** | Processor (UI on `package_submission`); Vault/lender can use same API |
| **Required** | `note` (UI default: “Please provide the outstanding package items.”) |
| **Effects** | Saves current status to `info_requested_from`; status → `info_requested`; notify borrower (`info_requested`, email); inserts `messages` row visibility `borrower_visible`; Slack when configured |
| **Next** | Borrower updates package/docs |
| **Resolve** | §5.7 |

### 5.7 Resolve info

| | |
| --- | --- |
| **Who** | Processor (UI **Mark info resolved** when `info_requested`) |
| **Effects** | Status → `info_requested_from` or default `package_submission`; notify `info_resolved` |
| **Next** | Resume prior stage |

### 5.8 Submit package to lender (enter underwriting)

| | |
| --- | --- |
| **Who** | Processor |
| **UI** | **Submit to lender** when `package_submission` |
| **Required** | None enforced for completeness (soft package may still be incomplete) |
| **Effects** | Status → `underwriting`; note “Package submitted to lender for underwriting.” |
| **Next** | Lender conditions / CTC / deny |

### 5.8a External lender website handoff (no lender Vault login)

Many lenders intake files on **their own** online submission sites. Vault login is **not** required for that path.

| | |
| --- | --- |
| **Who** | Vault or Processor on a file workspace |
| **UI** | **Submit to lender portal** panel (`LenderHandoffPanel`) — prepare handoff export; open portal when URL is set |
| **Config** | Per lender org: `organizations.lender_portal_url` + optional `lender_field_map` jsonb; stubs also in `src/lib/lender-handoff/config.ts` |
| **Service** | `buildLenderHandoffExport` → JSON / CSV / clipboard + browser-fill instructions from configurable selectors (best-effort; **does not scrape** live pages without a client URL) |
| **Admin** | `/portal/vault/organizations` — paste portal URL when the client provides links; mappings remain placeholders until then |
| **Note** | Internal **Submit to lender** (status → underwriting) remains available for Vault-portal lenders; external handoff is additive |

### 5.9 Issue conditions

| | |
| --- | --- |
| **Who** | Lender (UI **Issue sample conditions**); vault/processor via API |
| **Required** | `descriptions[]` non-empty after trim |
| **Sample strings** | “Updated title commitment with Vesting Schedule A”; “Evidence of hazard insurance naming lender as mortgagee”; “Current credit report on file”; “Final construction draw schedule signed by borrower” |
| **Effects** | Inserts `conditions` with `status: open`; if status not already `underwriting` or `clear_to_close`, forces `underwriting`; notify `conditions_issued` |
| **Next** | Satisfy / waive; then CTC |

### 5.10 Satisfy / waive conditions

| | |
| --- | --- |
| **Who** | Vault, Processor, Lender |
| **Actions** | Mark each condition `satisfied` \| `waived` \| `open` |
| **Effects** | Updates `conditions.status`; sets `satisfied_at` when satisfied/waived; clears when reopened |
| **Note** | Does **not** auto-transition to `clear_to_close` |

Borrowers can **view** conditions; cannot change status.

### 5.11 Clear to close

| | |
| --- | --- |
| **Who** | Lender |
| **UI** | **Clear to close** when `underwriting` |
| **Preconditions** | UI does not enforce all conditions closed — operational judgment |
| **Effects** | Status → `clear_to_close`; notify `clear_to_close` |
| **Next** | Assign escrow; Move to closing prep |
| **Failure** | **Deny** from underwriting |

### 5.12 Deny

| | |
| --- | --- |
| **Who** | Vault (from `application_submitted` / `initial_review`); Lender (from `underwriting`) |
| **Effects** | Status → `denied`; `denied_at`; notify `denied` (borrower + vault) |
| **Next** | Terminal (contact Vault) |

### 5.13 Assign escrow (person + org)

| | |
| --- | --- |
| **Who** | Lender or Vault (UI on `clear_to_close`); processor may use API |
| **Action** | `assign_escrow` + `escrowUserId` |
| **Required** | User with `role = escrow` |
| **Effects** | Sets `assigned_escrow_id`, `escrow_org_id` from escrow’s org; notifies assignee |
| **Next** | Assigned escrow (and org peers) access file via RLS |

### 5.14 Closing prep → signing & funding → funded

| Step | Who (primary UI) | From → To | Notify |
| --- | --- | --- | --- |
| **Move to closing prep** | Lender | `clear_to_close` → `closing_prep` | — |
| **Signing & funding** | Escrow | `closing_prep` → `signing_funding` | — |
| **Mark funded** | Escrow | `signing_funding` → `funded` | `funded` (borrower + vault); sets `funded_at` |

Vault demo override can jump statuses directly.

---

## 6. Documents (ops + borrower)

| Action | Who | Required | Effects |
| --- | --- | --- | --- |
| Upload | Borrower (Apply or portal); ops via APIs | File + `doc_type`; allowed MIME; ≤25 MB | Storage + `documents` row (`pending` / `received`) |
| Mark status | Vault / Processor / Lender / Escrow (`canMarkDocs`: not borrower) | `received` \| `approved` \| `rejected` | Updates `documents.status` |
| Download | Anyone with file access | Non-`/meta/` path | Signed URL |

Metadata-only Apply stubs must be re-uploaded for real bytes.

---

## 7. Credit check workflow

Runs when diligence needs them (package / UW / condition “Current credit report”), **not** a hard Apply day-one step. Soft package lists `credit_report` once `credit_authorization_acknowledged`.

### 7.1 Paths

| Path | Who starts | Required | Initial status | Who finishes | Result |
| --- | --- | --- | --- | --- | --- |
| **provider_run** | Vault / Processor / Lender **Request (provider run)** | `path`; optional `notes` | `requested` | Same roles **Run & attach report** (`complete_provider_run`) | Provider pull; parse scores; PDF `doc_type: credit_report`; `completed_at` + `expires_at` (+10 days); fee due |
| **borrower_initiated** | Ops **Request (borrower path)** | `path`; optional `notes` | `awaiting_authorization` | Borrower (file owner) or ops **Authorize & start** + **§1014 attestation checkbox** | Retrieve score + docs; parse; attest audit fields; fee due |
| **reuse_valid_check** | Ops or borrower (same borrower) | Valid non-expired prior check | — | Creates completed row on this file | Copies score/doc within validity; fee waived; `source_credit_check_id` set |
| **upload credit_report** | Anyone with file access | `attestation_accepted=true` | — | Document + completed check | Parser extracts scores; 10-day validity |

Statuses: `requested` \| `awaiting_authorization` \| `in_progress` \| `completed` \| `failed` \| `cancelled`.

### 7.2 Attestation (18 U.S.C. § 1014)

Borrower-path authorize/start and credit-report document uploads require a checked attestation before submit. UI copy (version `credit-report-attest-v1`) lives in `src/lib/credit/attestation-copy.ts`:

> I certify that the credit report and related information I am submitting are true and accurate to the best of my knowledge. I understand that knowingly submitting incorrect or misleading information for the purpose of influencing a financial institution is a federal crime under 18 U.S.C. § 1014.

Persisted on `credit_checks`: `attestation_accepted_at`, `attestation_user_id`, `attestation_version`, `attestation_text_hash` (SHA-256 of version + text). Counsel should review final wording before production reliance.

### 7.3 Score extraction

`src/lib/credit/parse-report.ts` extracts FICO / Vantage / labeled scores from provider JSON and heuristic PDF/text. Invoked on provider complete and `doc_type: credit_report` upload. Results write `score_summary` (primary + optional `scores[]`) and surface in the portal Credit check panel. Mock provider PDFs include parseable `FICO Score: NNN` literals.

### 7.4 Fee model

```
total_fee_cents = provider_fee_cents + vault_fee_cents
```

- Defaults: provider `$24.99` (`CREDIT_CHECK_PROVIDER_FEE_CENTS=2499`), Vault `$5.00` (`CREDIT_CHECK_VAULT_FEE_CENTS=500`).
- Fee status: `due` \| `paid` \| `waived` (ops `set_fee_status` → notify vault `credit_check_fee`).
- Provider: `CREDIT_CHECK_PROVIDER=mock|http` (+ HTTP base URL / API key when http).
- Reused / uploaded checks: fee `waived` (staff may still request a fresh paid pull).

### 7.5 10-day validity & reuse

- On complete: `completed_at` set; `expires_at = completed_at + 10 days` (`CREDIT_CHECK_VALIDITY_DAYS`).
- UI shows **Valid until** / **Expired**.
- If a non-expired completed check exists for the same borrower on another file, portal offers **Reuse valid check** (`reuse_valid_check`) instead of forcing a new paid pull. Expired checks cannot be reused — prompt a new check. Staff can always request a fresh pull.

### 7.6 Role cheat sheet

| Role | Can |
| --- | --- |
| Vault / Processor / Lender | Request either path; complete provider run; reuse valid; cancel non-completed; set fee status |
| Borrower | Authorize & start (with attestation) on borrower-path checks for own file; reuse valid; see status/fee/score/validity; download report |
| Escrow | Credit panel **hidden**; may still see attached docs via Documents |

### 7.7 Cancel / failure

- **Cancel:** ops only; not if `completed`.
- Provider/retrieve errors → 500; check may sit `in_progress` until completed.
- No published FICO cutoffs on marketing pages.

### 7.8 Notifications

- `credit_check_requested` — borrower + vault  
- `credit_check_completed` — borrower + vault  
- `credit_check_fee` — vault staff  

---

## 8. Draws

**Applies to loan types:** `rehab_fix_flip`, `ground_up`, `new_construction` only (`seed_draws` returns 400 otherwise).

| Step | Who | Preconditions | Required | Effects | Next / failure |
| --- | --- | --- | --- | --- | --- |
| **Create draw schedule** | Vault / Processor / Lender | No existing draws | Optional custom `lines`; else defaults 25/35/25/15 of `loan_amount` | Inserts `draw_schedules` (`scheduled`); notify `draws_seeded` | Borrower can request |
| **Request draw** | Borrower (also vault/processor API) | Draw `scheduled` or `rejected` | Draw id | Status `requested`; `requested_at`; notify `draw_requested` (+ vault) | Ops decide |
| **Approve** | Vault / Processor / Lender | `requested` | — | `approved`; `decided_at`/`decided_by`; notify `draw_approved` | Fund or leave |
| **Fund** | Vault / Processor / Lender | `requested` (UI) | — | `funded`; notify `draw_funded` | Done |
| **Reject** | Vault / Processor / Lender | `requested` | Optional note (UI default “Needs more documentation.”) | `rejected`; notify `draw_rejected` | Borrower may request again |

Default labels: “Draw 1 — Mobilization / start”, “Draw 2 — Mid-progress”, “Draw 3 — Substantial completion”, “Draw 4 — Final / retainage”. Amounts are working estimates — not a funding commitment.

---

## 9. Role-by-role checklists

### 9.1 Borrower

1. (Optional) Screener / calculators → Apply prefill.  
2. Apply Deal hard steps + soft package as able → submit → portal password.  
3. Portal: continue soft package; upload docs; watch notifications / six gates.  
4. Respond to info requests; resume after resolve.  
5. Authorize credit when `awaiting_authorization`.  
6. Request draws when schedule exists.  
7. Optional: **Start new application** (`/apply?prior=`).

### 9.2 Vault

1. Pipeline → **Start review** or **Deny**.  
2. **Generate LOI**; **Assign processor**.  
3. **Move to package**.  
4. Oversight: info loops, credit request/run/fee, conditions satisfy/waive, draws seed/decide.  
5. Assign lender/escrow as needed; closing/funding marks or demo override.  
6. Orgs, attribution, broker referral intake, notifications inbox.

### 9.3 Processor

1. Workqueue for assigned processor files (RLS).  
2. Drive soft package + document intake/marking.  
3. **Request info** / **Mark info resolved**.  
4. **Assign lender** (person); **Submit to lender**.  
5. Credit request/run; conditions satisfy/waive; create/decide draws.

### 9.4 Lender

1. Underwriting queue (assigned person/org via RLS).  
2. **Issue sample conditions**; satisfy/waive.  
3. Credit request/run; **Clear to close** or **Deny**.  
4. **Assign escrow**; **Move to closing prep**.  
5. Draw approve/fund/reject.

### 9.5 Escrow

1. Closing queue for assigned person/org.  
2. Document intake/marking.  
3. **Signing & funding** → **Mark funded**.  
4. No credit panel.

### 9.6 Broker

1. `/brokers` form → `POST /api/brokers/refer`.  
2. Vault notified; introduce borrower to screener/Apply.  
3. No portal role.

---

## 10. Broker referral

| Field | Required? |
| --- | --- |
| `firmName` | **Yes** |
| `contactName` | **Yes** |
| `email` | **Yes** |
| `phone`, `markets`, `borrowerName`, `propertyAddress`, `estimatedLoanAmount`, `notes` | Optional |

**Effects:** `broker_referrals` row `status: pending_review`; `notifyBrokerReferral` (vault + Slack); `audit_events` `broker_referral.submit`.  
**Next:** Vault follow-up; borrower still Applies separately.

---

## 11. Fit criteria, screener, calculators

### 11.1 Published fit constants (`fit-criteria.ts`)

| Id | Label | Value |
| --- | --- | --- |
| use | Property use | Investment real estate and second homes — not primary-residence consumer mortgages |
| types | Property types | 1–4 unit residential investment; Small multifamily (as program allows); Select commercial / mixed-use (case by case) |
| size | Loan size | Typically $100,000–$50,000,000 (deal-dependent) (`FIT_LOAN_SIZE_MIN/MAX`) |
| entity | Borrower | Entity borrowers preferred; individual vesting evaluated when the file supports it |
| experience | Experience | First project through high-volume operators — experience shapes structure, not a hard gate |
| states | Markets | Priority markets under Locations — licensing via diligence |

Caption: “These are fit criteria, not an offer of credit…”

### 11.2 Deal screener (`/screener`)

| Field | Required to check fit |
| --- | --- |
| Property address | Optional for check; used for Apply prefill |
| Loan type | **Yes** (form `required`) |
| Requested loan amount | **Yes** |
| Funding timeline | **Yes** — Within 30 days / 30–60 / 60–90 / 3–6 months / Flexible |
| Estimated credit score | Optional band (`CREDIT_SCORE_OPTIONS`) → Apply `borrower.estimated_credit_score` |
| Projects completed | Optional count → Apply package `notes` (screener experience line) |
| Fix-and-flips | Optional count → Apply package `notes` |

**Algorithm:** amount + loan type (+ very-low credit band as soft edge) → `likely` (in $[100k, 50M]), `edge` (< half min or > 1.25× max, between half-min and min / max and 1.25× max, or low credit band), `unclear` (missing). **Not a credit decision.**  
**Soft contact (not rejection):** `edge` (and any deny-ish path) copy says Vault will reach out personally — never “rejected.”  
**Next:** Apply with query prefill (`address`, `loanType`, `amount`, `timeline`, `creditScore`, `projectCount`, `fixFlipCount`, `source=screener`).

### 11.3 Calculators

| Tool | Route | Behavior |
| --- | --- | --- |
| Fix & flip | `/resources/tools/fix-flip` | Client-side ARV / basis / profit framing; can prefill Apply |
| Bridge cash-to-close | `/resources/tools/bridge-cash-to-close` | Cash-to-close estimate |
| DSCR | `/resources/tools/dscr` | DSCR calculator (no published minimum DSCR as policy) |
| Draw schedule | `/resources/tools/draw-schedule` | Milestone % helper |

All carry diligence disclaimer (`calculator-disclaimer.ts`). Do **not** invent hard credit-score cutoffs on marketing pages.

---

## 12. Notifications matrix

| Kind | Trigger | Recipients | Email | Slack |
| --- | --- | --- | --- | --- |
| `application_submitted` | Apply create | Borrower + vault | Yes if address | Yes |
| `info_requested` | Request info | Borrower (+ message) | Yes | Yes |
| `info_resolved` | Resolve info | Borrower | Yes | — |
| `loi_issued` | Generate LOI | Borrower | Yes | — |
| `conditions_issued` | Issue conditions | Borrower | Yes | — |
| `clear_to_close` | CTC transition | Borrower | Yes | — |
| `funded` | Funded transition | Borrower + vault | Yes | — |
| `denied` | Deny | Borrower + vault | Yes | — |
| `draws_seeded` / `draw_requested` / `draw_approved` / `draw_funded` / `draw_rejected` | Draw actions | Borrower (+ vault on request) | Yes | — |
| `credit_check_requested` / `credit_check_completed` | Credit flow | Borrower + vault | Yes | — |
| `credit_check_fee` | Fee status change | Vault | Yes | — |
| `broker_referral` | Broker form | Vault | Yes | Yes |

Inbox: `/portal/{role}/notifications`. Optional Resend + Slack via env.

---

## 13. Apps / algorithms summary

| Capability | Where | Notes |
| --- | --- | --- |
| Package completeness | `getPackageCompleteness` | Soft gaps; `package_complete` boolean (ops; not borrower UI) |
| Ground-up forcing | `resolveForcedGroundUpLoanType` | Level 5, 50%+ expansion, requesting ground-up |
| Fit / screener | `DealScreener` + `fit-criteria.ts` | Size/product/experience soft read; personal-contact on edge |
| Lender portal handoff | `src/lib/lender-handoff/*` + `LenderHandoffPanel` | External intake URL + export; no lender Vault login |
| Calculators | `src/components/marketing/tools/*` | Client-side; no UW commitment |
| Draw defaults | actions `DEFAULT_DRAWS` | 25/35/25/15 of loan amount |
| LOI PDF | `buildLoiPdf` | `documents` + `loi_documents` |
| Credit provider | `src/lib/credit-check/*` | mock \| http; attach `credit_report` |
| Credit report parser | `src/lib/credit/parse-report.ts` | FICO/Vantage/heuristic + provider JSON → `score_summary` |
| Credit attestation | `src/lib/credit/attestation*.ts` | §1014 certify checkbox; hash on `credit_checks` |
| Credit validity | `src/lib/credit/validity.ts` | 10-day `expires_at`; reuse across borrower files |
| Contact prefill | `src/lib/credit/contact-prefill.ts` + `/api/apply/contact-prefill` | Contact-only for returning Apply |
| Notifications | `src/lib/notify.ts` | Service-role insert; optional email/Slack |

---

## 14. Apply prefill keys

From screener/calculators: `address`, `loanType`, `amount`, `timeline`, `purchasePrice`, `rehabBudget`, `arv`, `creditScore`, `projectCount`, `fixFlipCount`, `source` → `/apply?...` (`apply-prefill.ts`). Timeline maps to `strategy.anticipated_hold_months` when known. `creditScore` prefills `borrower.estimated_credit_score`; experience counts append a screener line to package `notes`.

### 14.1 Returning-borrower contact prefill

Logged-in borrowers (and `/apply?prior=`) load **contact details only** via `GET /api/apply/contact-prefill` (`src/lib/credit/contact-prefill.ts`): first/middle/last name, email, cell/secondary phone from `users` profile and/or last application package borrower block. Does **not** copy full financial package fields. On Apply submit, `users.full_name` / `users.phone` stay updated; documents remain on the borrower account/files for reuse within the credit validity window.

---

## 15. Maintenance checklist (contributors)

When you change product workflows:

1. Update **this file** (`docs/workflows-guide.md`) — keep field/doc/action names identical to product code.  
2. Sync soft-package rules with `src/lib/apply/package.ts` and portal actions with `actions/route.ts` + `credit-checks/route.ts`.  
3. Update the **Cursor Canvas** `vfs-workflows-guide` overview if the client-facing story changes (high level only; this markdown remains detailed SoT).  
4. Do not add hard credit-score cutoffs to marketing copy.
