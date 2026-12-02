-- External lender website handoff: portal URL + optional field map per org.
-- Lenders submit on their own sites; Vault does not require lender login for intake.

alter table public.organizations
  add column if not exists lender_portal_url text,
  add column if not exists lender_field_map jsonb;

comment on column public.organizations.lender_portal_url is
  'External lender online application URL for Vault/processor handoff (no Vault login).';
comment on column public.organizations.lender_field_map is
  'Optional JSON field map (selectors/labels) for handoff export / browser-fill instructions.';
