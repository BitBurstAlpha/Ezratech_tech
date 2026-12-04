create table ezra_profiles.student_accounts (
  id uuid primary key,
  email text not null unique check (email = lower(email)),
  onboarded boolean not null default false,
  salt text not null,
  password_hash text not null
);
revoke all on ezra_profiles.student_accounts from public, anon, authenticated;
grant select, insert, update(onboarded) on ezra_profiles.student_accounts to ezra_checkout;
