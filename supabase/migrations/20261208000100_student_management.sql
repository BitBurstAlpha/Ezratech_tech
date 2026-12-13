-- Previously registered accounts have no reliable registration timestamp.
alter table ezra_profiles.student_accounts add column if not exists registered_at timestamptz,
  add column if not exists deactivated_at timestamptz;
alter table ezra_profiles.student_accounts alter column registered_at set default now();

-- On existing projects the log may already have no account FK. The next
-- migration removes that FK to retain audit entries after account deletion.
create table if not exists ezra_profiles.student_deactivation_log (
  student_id uuid primary key references ezra_profiles.student_accounts(id),
  administrator text not null,
  occurred_at timestamptz not null default now()
);
revoke all on ezra_profiles.student_deactivation_log from public, anon, authenticated;
grant insert on ezra_profiles.student_deactivation_log to ezra_checkout;
grant update(deactivated_at) on ezra_profiles.student_accounts to ezra_checkout;
-- Existing projects may already have RLS enabled on the log. Its INSERT grant
-- needs a matching policy; on fresh projects this also keeps the log private.
alter table ezra_profiles.student_deactivation_log enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'ezra_profiles'
      and tablename = 'student_deactivation_log'
      and policyname = 'insert_student_deactivation_log'
  ) then
    create policy insert_student_deactivation_log
      on ezra_profiles.student_deactivation_log
      for insert to ezra_checkout
      with check (current_user = 'ezra_checkout');
  end if;
end $$;
