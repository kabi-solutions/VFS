-- Person-level lender/escrow assignment + staff listing for assignment UI.
-- Additive: assigned_lender_id, assigned_escrow_id; tighten access + seed demo staff.

alter table public.loan_applications
  add column if not exists assigned_lender_id uuid references public.users (id),
  add column if not exists assigned_escrow_id uuid references public.users (id);

create index if not exists loan_applications_assigned_lender_id_idx
  on public.loan_applications (assigned_lender_id);
create index if not exists loan_applications_assigned_escrow_id_idx
  on public.loan_applications (assigned_escrow_id);

create or replace function private.can_access_application(app public.loan_applications)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when private.current_user_role() = 'vault' then true
    when private.current_user_role() = 'borrower'
      then app.borrower_id = private.current_user_id()
    when private.current_user_role() = 'processor'
      then (
        app.assigned_processor_id = private.current_user_id()
        or (
          app.processor_org_id is not null
          and app.processor_org_id = private.current_org_id()
        )
      )
    when private.current_user_role() = 'lender'
      then (
        app.assigned_lender_id = private.current_user_id()
        or (
          app.lender_org_id is not null
          and app.lender_org_id = private.current_org_id()
        )
      )
    when private.current_user_role() = 'escrow'
      then (
        app.assigned_escrow_id = private.current_user_id()
        or (
          app.escrow_org_id is not null
          and app.escrow_org_id = private.current_org_id()
        )
      )
    else false
  end;
$$;

drop policy if exists users_select_scoped on public.users;
create policy users_select_scoped on public.users
  for select to authenticated
  using (
    id = private.current_user_id()
    or private.current_user_role() = 'vault'
    or (
      private.current_user_role() in ('processor', 'lender', 'escrow')
      and users.role in ('processor', 'lender', 'escrow', 'vault')
    )
    or exists (
      select 1
      from public.loan_applications a
      where private.can_access_application(a)
        and (
          a.borrower_id = users.id
          or a.assigned_processor_id = users.id
          or a.assigned_lender_id = users.id
          or a.assigned_escrow_id = users.id
        )
    )
  );

create or replace function private.audit_loan_applications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := private.current_user_id();
  v_role public.user_role := private.current_user_role();
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform private.write_audit(v_actor, v_role, new.id, 'loan.insert', null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      v_action := 'loan.status_transition';
    elsif new.assigned_processor_id is distinct from old.assigned_processor_id
       or new.processor_org_id is distinct from old.processor_org_id
       or new.assigned_lender_id is distinct from old.assigned_lender_id
       or new.lender_org_id is distinct from old.lender_org_id
       or new.assigned_escrow_id is distinct from old.assigned_escrow_id
       or new.escrow_org_id is distinct from old.escrow_org_id then
      v_action := 'loan.assignment_change';
    elsif new.package is distinct from old.package
       or new.package_complete is distinct from old.package_complete then
      v_action := 'loan.package_update';
    else
      v_action := 'loan.update';
    end if;
    perform private.write_audit(v_actor, v_role, new.id, v_action, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'DELETE' then
    perform private.write_audit(v_actor, v_role, old.id, 'loan.delete', to_jsonb(old), null);
    return old;
  end if;
  return null;
end;
$$;

insert into public.users (id, email, full_name, phone, role, organization_id)
values
  ('b1000000-0000-4000-8000-000000000012', 'processor2@apexprocessing.example', 'Apex Processor Two', null, 'processor', 'a1000000-0000-4000-8000-000000000002'),
  ('b1000000-0000-4000-8000-000000000013', 'uw2@summitpc.example', 'Summit Underwriter Two', null, 'lender', 'a1000000-0000-4000-8000-000000000003'),
  ('b1000000-0000-4000-8000-000000000014', 'closing2@pacificescrow.example', 'Pacific Escrow Officer Two', null, 'escrow', 'a1000000-0000-4000-8000-000000000004')
on conflict (email) do nothing;
