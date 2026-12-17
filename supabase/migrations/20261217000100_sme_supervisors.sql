create table ezra_profiles.supervisors (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references ezra_profiles.companies(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  email text not null check (length(email) <= 254 and email = lower(email) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  job_title text not null check (length(trim(job_title)) between 1 and 200),
  department text not null check (length(trim(department)) between 1 and 200),
  phone text check (phone is null or (length(phone) between 7 and 30 and phone ~ '^\+?[0-9(). -]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, email)
);
create index supervisors_company_id_idx on ezra_profiles.supervisors(company_id);
revoke all on ezra_profiles.supervisors from public, anon, authenticated;
alter table ezra_profiles.supervisors enable row level security;
create policy supervisors_owner on ezra_profiles.supervisors for all to ezra_checkout
  using (exists (select 1 from ezra_profiles.companies c where c.id = company_id and c.owner_account_id::text = current_setting('app.sme_account_id', true)))
  with check (exists (select 1 from ezra_profiles.companies c where c.id = company_id and c.owner_account_id::text = current_setting('app.sme_account_id', true)));
grant select, insert, delete on ezra_profiles.supervisors to ezra_checkout;
grant update(name,email,job_title,department,phone,updated_at) on ezra_profiles.supervisors to ezra_checkout;
