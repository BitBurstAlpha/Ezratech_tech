-- Earlier student-management migrations predate the deactivation-log RLS policy.
-- Keep the checkout role limited to inserting audit entries on fresh projects.
alter table ezra_profiles.student_deactivation_log enable row level security;
-- The existing Supabase deletion audit log also has RLS enabled. Its writes
-- occur through the owner-run SECURITY DEFINER deletion function.
alter table ezra_profiles.student_deletion_log enable row level security;
revoke all on ezra_profiles.student_deactivation_log from public, anon, authenticated;
grant insert on ezra_profiles.student_deactivation_log to ezra_checkout;

drop policy if exists insert_student_deactivation_log
  on ezra_profiles.student_deactivation_log;
create policy insert_student_deactivation_log
  on ezra_profiles.student_deactivation_log
  for insert to ezra_checkout
  with check (current_user = 'ezra_checkout');
