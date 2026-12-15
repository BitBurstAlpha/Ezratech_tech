-- SME accounts use the existing server-held PostgreSQL connection and signed session.
-- Browser-facing Supabase roles receive no table privileges.
create table ezra_profiles.sme_accounts (
  id uuid primary key,
  email text not null unique check (email = lower(email)),
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  salt text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table ezra_profiles.companies (
  id uuid primary key,
  owner_account_id uuid not null unique references ezra_profiles.sme_accounts(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  created_at timestamptz not null default now()
);
revoke all on ezra_profiles.sme_accounts, ezra_profiles.companies from public, anon, authenticated;
alter table ezra_profiles.sme_accounts enable row level security;
alter table ezra_profiles.companies enable row level security;
-- The server sets this transaction-local value for owner-scoped company reads.
create policy company_owner_read on ezra_profiles.companies for select to ezra_checkout
  using (owner_account_id::text = current_setting('app.sme_account_id', true));
-- Account creation/authentication and company creation stay in server-only services.
create policy sme_account_service on ezra_profiles.sme_accounts for select to ezra_checkout using (true);
create policy sme_account_register on ezra_profiles.sme_accounts for insert to ezra_checkout with check (true);
create policy company_register on ezra_profiles.companies for insert to ezra_checkout with check (true);
grant select, insert on ezra_profiles.sme_accounts to ezra_checkout;
grant select, insert on ezra_profiles.companies to ezra_checkout;
