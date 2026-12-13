-- A manually provisioned table must have the same columns and key structure.
do $$
declare item record;
declare columns_found text;
declare constraints_found text;
begin
  for item in select * from (values
    ('student_deletion_log',
      'student_id,uuid,true;administrator,text,true;occurred_at,timestamp with time zone,true',
      'student_deletion_log_pkey'),
    ('student_practice_holds',
      'student_id,uuid,true',
      'student_practice_holds_pkey;student_practice_holds_student_id_fkey')
  ) as expected(table_name,column_signature,constraint_signature) loop
    if to_regclass('ezra_profiles.' || item.table_name) is not null then
      select string_agg(a.attname || ',' || format_type(a.atttypid,a.atttypmod) || ',' || a.attnotnull, ';' order by a.attnum)
        into columns_found from pg_attribute a
        where a.attrelid=to_regclass('ezra_profiles.' || item.table_name)
          and a.attnum>0 and not a.attisdropped;
      select string_agg(k.conname, ';' order by k.conname)
        into constraints_found from pg_constraint k
        where k.conrelid=to_regclass('ezra_profiles.' || item.table_name);
      if columns_found is distinct from item.column_signature
        or constraints_found is distinct from item.constraint_signature then
        raise exception 'Existing ezra_profiles.% definition differs from migration', item.table_name;
      end if;
    end if;
  end loop;
end $$;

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
declare existing_column record;
begin
  foreach target in array array[
    'ezra_profiles.student_profiles'::regclass, 'ezra_demo.learning_plans'::regclass,
    'ezra_demo.orders'::regclass, 'ezra_demo.purchases'::regclass, 'ezra_demo.entitlements'::regclass
  ] loop
    select a.attnum, a.attgenerated, format_type(a.atttypid,a.atttypmod) as data_type,
      pg_get_expr(d.adbin,d.adrelid) as expression
      into existing_column from pg_attribute a
      left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
      where a.attrelid=target and a.attname='student_account_id' and not a.attisdropped;
    if not found then
      execute format('alter table %s add column student_account_id uuid generated always as
        (case when user_id ~ %L then split_part(user_id,''/'',1)::uuid end) stored',
        target, '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$');
    elsif existing_column.attgenerated <> 's' or existing_column.data_type <> 'uuid'
      or position('^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$' in existing_column.expression) = 0
      or position('split_part(user_id' in existing_column.expression) = 0 then
      raise exception 'Incompatible student_account_id on %', target;
    end if;
    -- Older installations can contain orphaned UUID/student records. Preserve
    -- those rows and enforce the reference for future inserts and key changes.
    if not exists (
      select 1 from pg_constraint k join pg_attribute a
        on a.attrelid=k.conrelid and a.attnum=k.conkey[1]
      where k.conrelid=target and k.contype='f' and k.conkey=array[a.attnum]::smallint[]
        and a.attname='student_account_id'
        and k.confrelid='ezra_profiles.student_accounts'::regclass and k.confdeltype='r'
    ) then
      execute format('alter table %s add foreign key (student_account_id)
        references ezra_profiles.student_accounts(id) on delete restrict not valid', target);
    end if;
  end loop;
end $$;

-- A previously provisioned function may already contain the later demo-record
-- deletion implementation. Keep it until the later migration replaces it.
do $migration$
begin
if to_regprocedure('ezra_profiles.delete_student_account(uuid,text)') is null then
execute $definition$create function ezra_profiles.delete_student_account(target uuid, actor text)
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
end $$$definition$;
end if;
end $migration$;
revoke all on function ezra_profiles.delete_student_account(uuid,text) from public, anon, authenticated, ezra_checkout;
