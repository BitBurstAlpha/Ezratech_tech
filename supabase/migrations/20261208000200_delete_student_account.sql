-- Preserve historical audit entries when an inactive account is subsequently removed.
alter table ezra_profiles.student_deactivation_log
  drop constraint if exists student_deactivation_log_student_id_fkey;

create table if not exists ezra_profiles.student_deletion_log (
  student_id uuid primary key,
  administrator text not null,
  occurred_at timestamptz not null default now()
);
revoke all on ezra_profiles.student_deletion_log from public, anon, authenticated;

-- Practice enrolment can create a receipt on another application host.
create table if not exists ezra_profiles.student_practice_holds (
  student_id uuid primary key references ezra_profiles.student_accounts(id) on delete restrict
);
revoke all on ezra_profiles.student_practice_holds from public, anon, authenticated;
grant insert on ezra_profiles.student_practice_holds to ezra_checkout;

-- Existing demo identities use other suffixes. For registered students enforce
-- ownership even when a checkout or profile save races with account deletion.
do $$
declare target regclass;
begin
  foreach target in array array[
    'ezra_profiles.student_profiles'::regclass, 'ezra_demo.learning_plans'::regclass,
    'ezra_demo.orders'::regclass, 'ezra_demo.purchases'::regclass, 'ezra_demo.entitlements'::regclass
  ] loop
    execute format('alter table %s add column student_account_id uuid generated always as
      (case when user_id ~ %L then split_part(user_id,''/'',1)::uuid end) stored',
      target, '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$');
    -- Older installations can contain orphaned UUID/student records. Preserve
    -- those rows and enforce the reference for future inserts and key changes.
    execute format('alter table %s add foreign key (student_account_id)
      references ezra_profiles.student_accounts(id) on delete restrict not valid', target);
  end loop;
end $$;

create function ezra_profiles.delete_student_account(target uuid, actor text)
returns text language plpgsql security definer set search_path = pg_catalog as $$
declare owner_key text := target::text || '/student';
begin
  if actor is null or actor !~ '^[a-z0-9_]{1,64}$' then raise exception 'Invalid administrator'; end if;
  perform 1 from ezra_profiles.student_accounts where id=target for update;
  if not found then return 'missing'; end if;
  perform 1 from ezra_demo.learning_plans where user_id=owner_key for update;
  if exists(select from ezra_demo.learning_plans where user_id=owner_key and interest_submitted)
    then return 'project'; end if;
  if exists(select from ezra_demo.orders where user_id=owner_key)
    or exists(select from ezra_demo.purchases where user_id=owner_key)
    or exists(select from ezra_demo.entitlements where user_id=owner_key)
    or exists(select from ezra_profiles.student_practice_holds where student_id=target)
    then return 'retained'; end if;

  delete from ezra_demo.course_progress where user_id=owner_key;
  delete from ezra_demo.course_assignments where user_id=owner_key;
  delete from ezra_demo.learning_plans where user_id=owner_key;
  delete from ezra_profiles.student_profiles where user_id=owner_key;
  delete from ezra_profiles.student_accounts where id=target;
  insert into ezra_profiles.student_deletion_log(student_id,administrator) values(target,actor);
  return 'deleted';
end $$;
revoke all on function ezra_profiles.delete_student_account(uuid,text) from public, anon, authenticated;
grant execute on function ezra_profiles.delete_student_account(uuid,text) to ezra_checkout;
