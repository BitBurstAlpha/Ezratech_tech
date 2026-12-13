-- The application checkout login must not be able to invoke administrator deletion.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ezra_admin_deletion') then
    create role ezra_admin_deletion login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
  end if;
end $$;
revoke all on function ezra_profiles.delete_student_account(uuid,text) from public, anon, authenticated, ezra_checkout;
grant usage on schema ezra_profiles to ezra_admin_deletion;
grant execute on function ezra_profiles.delete_student_account(uuid,text) to ezra_admin_deletion;
