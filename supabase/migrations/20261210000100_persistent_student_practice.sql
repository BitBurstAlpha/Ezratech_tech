-- Server-only demo checkout receipts and progress, scoped to a validated student identity.
create table if not exists ezra_profiles.student_practice (
  student_id text not null,
  course_id text not null,
  record jsonb not null check (jsonb_typeof(record) = 'object'),
  student_account_id uuid generated always as
    (case when student_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$'
      then split_part(student_id,'/',1)::uuid end) stored,
  primary key (student_id,course_id),
  foreign key (student_account_id) references ezra_profiles.student_accounts(id) on delete restrict
);
alter table ezra_profiles.student_practice enable row level security;
revoke all on ezra_profiles.student_practice from public, anon, authenticated;
grant select, insert, update(record) on ezra_profiles.student_practice to ezra_checkout;
drop policy if exists checkout_practice on ezra_profiles.student_practice;
create policy checkout_practice on ezra_profiles.student_practice
  for all to ezra_checkout using (current_user = 'ezra_checkout')
  with check (current_user = 'ezra_checkout');
