do $$ begin
  create type public.draw_status as enum ('scheduled','requested','approved','funded','rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.draw_schedules (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.loan_applications (id) on delete cascade,
  label text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  sort_order integer not null default 0,
  status public.draw_status not null default 'scheduled',
  note text,
  requested_at timestamptz,
  decided_at timestamptz,
  created_by uuid references public.users (id) on delete set null,
  decided_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists draw_schedules_application_id_sort_idx on public.draw_schedules (application_id, sort_order, created_at);
drop trigger if exists draw_schedules_set_updated_at on public.draw_schedules;
create trigger draw_schedules_set_updated_at before update on public.draw_schedules
  for each row execute function private.set_updated_at();
alter table public.draw_schedules enable row level security;
drop policy if exists draw_schedules_select on public.draw_schedules;
create policy draw_schedules_select on public.draw_schedules for select to authenticated using (
  exists (select 1 from public.loan_applications a where a.id = draw_schedules.application_id and private.can_access_application(a))
);
drop policy if exists draw_schedules_insert on public.draw_schedules;
create policy draw_schedules_insert on public.draw_schedules for insert to authenticated with check (
  private.current_user_role() in ('vault','processor','lender','borrower')
  and exists (select 1 from public.loan_applications a where a.id = draw_schedules.application_id and private.can_access_application(a))
);
drop policy if exists draw_schedules_update on public.draw_schedules;
create policy draw_schedules_update on public.draw_schedules for update to authenticated
  using (
    private.current_user_role() in ('vault','processor','lender','borrower')
    and exists (select 1 from public.loan_applications a where a.id = draw_schedules.application_id and private.can_access_application(a))
  )
  with check (
    private.current_user_role() in ('vault','processor','lender','borrower')
    and exists (select 1 from public.loan_applications a where a.id = draw_schedules.application_id and private.can_access_application(a))
  );

create table if not exists public.broker_referrals (
  id uuid primary key default gen_random_uuid(),
  firm_name text not null,
  contact_name text not null,
  email text not null,
  phone text,
  markets text,
  borrower_name text,
  property_address text,
  estimated_loan_amount numeric(14, 2),
  notes text,
  status text not null default 'pending_review',
  created_at timestamptz not null default now()
);
create index if not exists broker_referrals_created_at_idx on public.broker_referrals (created_at desc);
alter table public.broker_referrals enable row level security;
drop policy if exists broker_referrals_vault_select on public.broker_referrals;
create policy broker_referrals_vault_select on public.broker_referrals for select to authenticated
  using (private.current_user_role() = 'vault');
