-- Demo practice is student-owned and removable. Financial records still retain the account.
create or replace function ezra_profiles.delete_student_account(target uuid, actor text)
returns text language plpgsql security definer set search_path = pg_catalog as $$
declare owner_key text := target::text || '/student';
begin
  if actor is null or actor !~ '^[a-z0-9_]{1,64}$' then raise exception 'Invalid administrator'; end if;
  perform 1 from ezra_profiles.student_accounts where id=target for update;
  if not found then return 'missing'; end if;
  perform 1 from ezra_demo.learning_plans where user_id=owner_key for update;
  if exists(select from ezra_demo.orders where user_id=owner_key)
    or exists(select from ezra_demo.purchases where user_id=owner_key)
    or exists(select from ezra_demo.entitlements where user_id=owner_key)
    then return 'retained'; end if;

  delete from ezra_profiles.student_practice where student_id=owner_key;
  delete from ezra_profiles.student_practice_holds where student_id=target;
  delete from ezra_demo.course_progress where user_id=owner_key;
  delete from ezra_demo.course_assignments where user_id=owner_key;
  delete from ezra_demo.learning_plans where user_id=owner_key;
  delete from ezra_profiles.student_profiles where user_id=owner_key;
  -- Student career roles and selected skills cascade through their account FKs.
  delete from ezra_profiles.student_accounts where id=target;
  insert into ezra_profiles.student_deletion_log(student_id,administrator) values(target,actor);
  return 'deleted';
end $$;
revoke all on function ezra_profiles.delete_student_account(uuid,text) from public, anon, authenticated, ezra_checkout;
