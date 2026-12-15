-- Forward-only company onboarding fields. Existing company identity and ownership stay intact.
alter table ezra_profiles.companies
  add column industry text,
  add column company_size text,
  add column website text,
  add column description text,
  add column contact_name text,
  add column contact_email text,
  add column contact_phone text,
  add column country text,
  add column city text,
  add column business_address text,
  add column onboarding_step integer not null default 0 check (onboarding_step between 0 and 3),
  add column onboarding_status text not null default 'draft' check (onboarding_status in ('draft','complete')),
  add column business_needs jsonb not null default '{}'::jsonb check (jsonb_typeof(business_needs) = 'object'),
  add column project_capacity jsonb not null default '{}'::jsonb check (jsonb_typeof(project_capacity) = 'object'),
  add column onboarding_completed_at timestamptz;
create policy company_owner_update on ezra_profiles.companies for update to ezra_checkout
  using (owner_account_id::text = current_setting('app.sme_account_id', true))
  with check (owner_account_id::text = current_setting('app.sme_account_id', true));
grant update(name,industry,company_size,website,description,contact_name,contact_email,contact_phone,country,city,business_address,onboarding_step,onboarding_status,onboarding_completed_at)
  on ezra_profiles.companies to ezra_checkout;
