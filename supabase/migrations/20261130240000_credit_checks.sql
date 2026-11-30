do $$ begin
  create type public.credit_check_status as enum (
    'requested',
    'awaiting_authorization',
    'in_progress',
    'completed',
    'failed',
    'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.credit_check_path as enum (
    'provider_run',
    'borrower_initiated'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.credit_check_fee_status as enum (
    'due',
    'paid',
    'waived'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.credit_checks (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.loan_applications (id) on delete cascade,
  status public.credit_check_status not null default 'requested',
  initiation_path public.credit_check_path not null,
  provider text not null default 'mock',
  provider_reference text,
  provider_fee_cents integer not null default 0 check (provider_fee_cents >= 0),
  vault_fee_cents integer not null default 0 check (vault_fee_cents >= 0),
  total_fee_cents integer not null default 0 check (total_fee_cents >= 0),
  fee_status public.credit_check_fee_status not null default 'due',
  score_summary jsonb,
  document_id uuid references public.documents (id) on delete set null,
  requested_by uuid references public.users (id) on delete set null,
  authorized_by uuid references public.users (id) on delete set null,
  authorized_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists credit_checks_application_id_created_at_idx
  on public.credit_checks (application_id, created_at desc);

drop trigger if exists credit_checks_set_updated_at on public.credit_checks;
create trigger credit_checks_set_updated_at before update on public.credit_checks
  for each row execute function private.set_updated_at();

alter table public.credit_checks enable row level security;

drop policy if exists credit_checks_select on public.credit_checks;
create policy credit_checks_select on public.credit_checks for select to authenticated using (
  exists (
    select 1 from public.loan_applications a
    where a.id = credit_checks.application_id
      and private.can_access_application(a)
  )
);

drop policy if exists credit_checks_insert on public.credit_checks;
create policy credit_checks_insert on public.credit_checks for insert to authenticated with check (
  private.current_user_role() in ('vault', 'processor', 'lender')
  and exists (
    select 1 from public.loan_applications a
    where a.id = credit_checks.application_id
      and private.can_access_application(a)
  )
);

drop policy if exists credit_checks_update on public.credit_checks;
create policy credit_checks_update on public.credit_checks for update to authenticated
  using (
    (
      private.current_user_role() in ('vault', 'processor', 'lender')
      or (
        private.current_user_role() = 'borrower'
        and exists (
          select 1 from public.loan_applications a
          where a.id = credit_checks.application_id
            and a.borrower_id = private.current_user_id()
        )
      )
    )
    and exists (
      select 1 from public.loan_applications a
      where a.id = credit_checks.application_id
        and private.can_access_application(a)
    )
  )
  with check (
    (
      private.current_user_role() in ('vault', 'processor', 'lender')
      or (
        private.current_user_role() = 'borrower'
        and exists (
          select 1 from public.loan_applications a
          where a.id = credit_checks.application_id
            and a.borrower_id = private.current_user_id()
        )
      )
    )
    and exists (
      select 1 from public.loan_applications a
      where a.id = credit_checks.application_id
        and private.can_access_application(a)
    )
  );
