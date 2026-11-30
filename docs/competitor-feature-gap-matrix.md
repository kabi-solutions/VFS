# Competitor feature gap matrix — Vault / Vector

**As of:** 2026-11-30  
**Sources:** Original product brief (lifecycle + portal spec), `docs/VFS-Claude-Handoff-Brief.md` §10 competitor framing, Effie “02.00 Competitor Research” (framing only), live product on `master`, typical hard-money peers (RCN-style Apply, Lima One / Kiavi / LendingOne portal claims; Groundfloor marketplace = N/A).

| Competitor feature | Applicable? | We have it? | Gap notes |
| --- | --- | --- | --- |
| Digital Apply / soft package | Yes | **Have** | Soft-complete Apply + hard essentials |
| Borrower portal + status tracking | Yes | **Have** | Plain-language status + timeline |
| Document upload + checklist / conditions | Yes | **Have** | Docs + soft checklist + PTF satisfy/waive |
| Info-request loops | Yes | **Have** | Snap-back + Notifications |
| LOI / term sheet generation | Yes | **Have** | LOI PDF + registry (no invented rates) |
| Role-based ops | Yes | **Have** | Five role workspaces |
| Assignment of parties | Yes | **Have** | Processor / lender / escrow |
| Audit trail | Yes | **Have** | `status_events` |
| Draw schedules | Yes | **Have** | Marketing calc + file-level draws |
| Deal screener / pre-qual | Yes | **Have** | `/screener` |
| Calculators | Yes | **Have** | `/resources/tools/*` |
| Notifications | Yes | **Have** | In-app + optional Resend/Slack |
| Broker / referral channel | Yes | **Have** | `/brokers` intake (not full broker SaaS role) |
| Capital partner intake | Separate | **Have** | Kept on `/capital-partners` |
| Rate sheets / APR / LTV tables | No | N/A | Intentional |
| Crowdfund marketplace | No | N/A | Intentional |
| Automated pricing engine | No | N/A | Non-goal |

## Shipped in this parity pass
Notifications, conditions satisfy/waive, file draw schedules, broker referral intake, password recovery.

## Out of scope
Marketplace features, invented rate tables, dedicated broker SaaS role, SMS/push, counsel packs.
