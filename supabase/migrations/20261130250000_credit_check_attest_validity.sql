-- Credit check attestation audit + 10-day validity window + reuse lineage.
-- Counsel should review attestation UX/copy before production reliance.

alter table public.credit_checks
  add column if not exists expires_at timestamptz,
  add column if not exists attestation_accepted_at timestamptz,
  add column if not exists attestation_user_id uuid references public.users (id) on delete set null,
  add column if not exists attestation_version text,
  add column if not exists attestation_text_hash text,
  add column if not exists source_credit_check_id uuid references public.credit_checks (id) on delete set null;

create index if not exists credit_checks_expires_at_idx
  on public.credit_checks (expires_at)
  where status = 'completed' and expires_at is not null;

create index if not exists credit_checks_source_id_idx
  on public.credit_checks (source_credit_check_id)
  where source_credit_check_id is not null;

-- Backfill expires_at for completed rows that already have completed_at.
update public.credit_checks
set expires_at = completed_at + interval '10 days'
where status = 'completed'
  and completed_at is not null
  and expires_at is null;
