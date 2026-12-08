-- Previously registered accounts have no reliable registration timestamp.
alter table ezra_profiles.student_accounts add column registered_at timestamptz,
  add column deactivated_at timestamptz;
alter table ezra_profiles.student_accounts alter column registered_at set default now();

create table ezra_profiles.student_deactivation_log (
  student_id uuid primary key references ezra_profiles.student_accounts(id),
  administrator text not null,
  occurred_at timestamptz not null default now()
);
revoke all on ezra_profiles.student_deactivation_log from public, anon, authenticated;
grant insert on ezra_profiles.student_deactivation_log to ezra_checkout;
grant update(deactivated_at) on ezra_profiles.student_accounts to ezra_checkout;
