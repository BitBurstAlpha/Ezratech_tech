-- The server-only checkout connection uses ezra_checkout. Its validated student
-- session supplies the account ID, and the table's foreign key requires that
-- the account still exists. No browser or Supabase Data API role gets access.
alter table ezra_profiles.student_practice_holds enable row level security;
revoke all on ezra_profiles.student_practice_holds from public, anon, authenticated;
grant insert on ezra_profiles.student_practice_holds to ezra_checkout;

drop policy if exists insert_practice_holds on ezra_profiles.student_practice_holds;
create policy insert_practice_holds
  on ezra_profiles.student_practice_holds
  for insert to ezra_checkout
  with check (current_user = 'ezra_checkout');
