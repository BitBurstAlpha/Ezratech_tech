-- Explicit local demo cleanup. The normal administrator deletion function remains unchanged.
create function ezra_profiles.delete_demo_student_account(target uuid, actor text)
returns text language plpgsql security definer set search_path = pg_catalog as $$
declare owner_key text := target::text || '/student';
begin
  if host(inet_server_addr()) not in ('127.0.0.1', '::1') or current_database() <> 'ezra_package_test' then
    raise exception 'Full student deletion is limited to the isolated local demo database';
  end if;
  if actor is null or actor !~ '^[a-z0-9_]{1,64}$' then raise exception 'Invalid administrator'; end if;
  perform 1 from ezra_profiles.student_accounts where id=target for update;
  if not found then return 'missing'; end if;

  delete from ezra_demo.entitlements where user_id=owner_key;
  delete from ezra_demo.purchases where user_id=owner_key;
  delete from ezra_demo.orders where user_id=owner_key;
  delete from ezra_profiles.student_practice where student_id=owner_key;
  delete from ezra_profiles.student_practice_holds where student_id=target;
  delete from ezra_demo.course_assessment_attempts where user_id=owner_key;
  delete from ezra_demo.course_lesson_progress where user_id=owner_key;
  delete from ezra_demo.optional_course_enrolments where user_id=owner_key;
  delete from ezra_demo.course_progress where user_id=owner_key;
  delete from ezra_demo.course_assignments where user_id=owner_key;
  delete from ezra_demo.learning_plans where user_id=owner_key;
  delete from ezra_demo.student_skills where user_id=owner_key;
  delete from ezra_demo.student_career_roles where user_id=owner_key;
  delete from ezra_profiles.student_profiles where user_id=owner_key;
  delete from ezra_profiles.student_deactivation_log where student_id=target;
  delete from ezra_profiles.student_accounts where id=target;
  insert into ezra_profiles.student_deletion_log(student_id,administrator) values(target,actor);
  return 'deleted';
end $$;
revoke all on function ezra_profiles.delete_demo_student_account(uuid,text) from public, anon, authenticated, ezra_checkout;
grant execute on function ezra_profiles.delete_demo_student_account(uuid,text) to ezra_admin_deletion;
