-- Existing installations may already contain this directory. Refuse to skip a
-- table whose columns or named constraints differ from this migration.
do $$
declare item record;
declare columns_found text;
declare constraints_found text;
begin
  for item in select * from (values
    ('departments',
      'id,uuid,true;name,text,true;slug,text,true;description,text,true;is_active,boolean,true;created_at,timestamp with time zone,true;updated_at,timestamp with time zone,true',
      'departments_name_check;departments_pkey;departments_slug_key'),
    ('job_roles',
      'id,uuid,true;department_id,uuid,true;title,text,true;slug,text,true;description,text,true;is_active,boolean,true;created_at,timestamp with time zone,true;updated_at,timestamp with time zone,true',
      'job_roles_department_id_fkey;job_roles_department_id_slug_key;job_roles_pkey;job_roles_title_check'),
    ('job_role_requests',
      'id,uuid,true;company_id,text,true;requested_department_id,uuid,true;proposed_role_title,text,true;reason,text,true;status,text,true;requested_by,text,true;reviewed_by,text,false;reviewed_at,timestamp with time zone,false;admin_notes,text,false;created_at,timestamp with time zone,true;updated_at,timestamp with time zone,true',
      'job_role_requests_check;job_role_requests_pkey;job_role_requests_proposed_role_title_check;job_role_requests_reason_check;job_role_requests_requested_department_id_fkey;job_role_requests_status_check'),
    ('student_career_roles',
      'user_id,text,true;student_account_id,uuid,false;role_id,uuid,true',
      'student_career_roles_pkey;student_career_roles_role_id_fkey;student_career_roles_student_account_id_fkey')
  ) as expected(table_name,column_signature,constraint_signature) loop
    if to_regclass('ezra_demo.' || item.table_name) is not null then
      select string_agg(a.attname || ',' || format_type(a.atttypid,a.atttypmod) || ',' || a.attnotnull, ';' order by a.attnum)
        into columns_found from pg_attribute a
        where a.attrelid=to_regclass('ezra_demo.' || item.table_name)
          and a.attnum>0 and not a.attisdropped;
      select string_agg(k.conname, ';' order by k.conname)
        into constraints_found from pg_constraint k
        where k.conrelid=to_regclass('ezra_demo.' || item.table_name);
      if columns_found is distinct from item.column_signature
        or constraints_found is distinct from item.constraint_signature then
        raise exception 'Existing ezra_demo.% definition differs from migration', item.table_name;
      end if;
    end if;
  end loop;
  if to_regclass('ezra_demo.department_names') is not null and not exists (
    select 1 from pg_index i where i.indexrelid=to_regclass('ezra_demo.department_names')
      and i.indrelid=to_regclass('ezra_demo.departments') and i.indisunique
      and pg_get_indexdef(i.indexrelid) like '%lower(TRIM(BOTH FROM name))%'
  ) then
    raise exception 'Existing department_names index differs from migration';
  end if;
  if to_regclass('ezra_demo.department_role_titles') is not null and not exists (
    select 1 from pg_index i where i.indexrelid=to_regclass('ezra_demo.department_role_titles')
      and i.indrelid=to_regclass('ezra_demo.job_roles') and i.indisunique
      and pg_get_indexdef(i.indexrelid) like '%(department_id, lower(TRIM(BOTH FROM title)))%'
  ) then
    raise exception 'Existing department_role_titles index differs from migration';
  end if;
end $$;

create table if not exists ezra_demo.departments (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(trim(name)) between 1 and 100),
 slug text not null unique, description text not null default '',
 is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists department_names on ezra_demo.departments(lower(trim(name)));
create table if not exists ezra_demo.job_roles (
 id uuid primary key default gen_random_uuid(),
 department_id uuid not null references ezra_demo.departments,
 title text not null check (length(trim(title)) between 1 and 100),
 slug text not null, description text not null default '', is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(department_id,slug)
);
create unique index if not exists department_role_titles on ezra_demo.job_roles(department_id,lower(trim(title)));
create table if not exists ezra_demo.job_role_requests (
 id uuid primary key default gen_random_uuid(), company_id text not null,
 requested_department_id uuid not null references ezra_demo.departments,
 proposed_role_title text not null check(length(trim(proposed_role_title)) between 1 and 100),
 reason text not null check(length(trim(reason)) between 1 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 requested_by text not null, reviewed_by text, reviewed_at timestamptz, admin_notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check ((status='pending') = (reviewed_by is null) and (status='pending') = (reviewed_at is null))
);
create table if not exists ezra_demo.student_career_roles (
 user_id text primary key,
 student_account_id uuid generated always as (case when user_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$' then split_part(user_id,'/',1)::uuid end) stored references ezra_profiles.student_accounts on delete cascade,
 role_id uuid not null references ezra_demo.job_roles
);
-- The server sets these transaction-local values from the verified session.
create or replace function ezra_demo.directory_actor() returns text language sql stable as
 $$ select current_setting('ezra.directory_actor',true) $$;
create or replace function ezra_demo.directory_user() returns text language sql stable as
 $$ select current_setting('ezra.directory_user',true) $$;
alter table ezra_demo.departments enable row level security;
alter table ezra_demo.job_roles enable row level security;
alter table ezra_demo.job_role_requests enable row level security;
alter table ezra_demo.student_career_roles enable row level security;
grant select,insert,update on ezra_demo.departments, ezra_demo.job_roles, ezra_demo.job_role_requests, ezra_demo.student_career_roles to ezra_checkout;
drop policy if exists manage_departments on ezra_demo.departments;
drop policy if exists read_departments on ezra_demo.departments;
drop policy if exists manage_roles on ezra_demo.job_roles;
drop policy if exists read_roles on ezra_demo.job_roles;
drop policy if exists review_requests on ezra_demo.job_role_requests;
drop policy if exists submit_request on ezra_demo.job_role_requests;
drop policy if exists student_preference on ezra_demo.student_career_roles;
create policy manage_departments on ezra_demo.departments for all to ezra_checkout using(ezra_demo.directory_actor()='admin');
create policy read_departments on ezra_demo.departments for select to ezra_checkout using(is_active and ezra_demo.directory_actor() in ('student','sme'));
create policy manage_roles on ezra_demo.job_roles for all to ezra_checkout using(ezra_demo.directory_actor()='admin');
create policy read_roles on ezra_demo.job_roles for select to ezra_checkout using(is_active and ezra_demo.directory_actor() in ('student','sme') and exists(select 1 from ezra_demo.departments d where d.id=department_id and d.is_active));
create policy review_requests on ezra_demo.job_role_requests for all to ezra_checkout using(ezra_demo.directory_actor()='admin');
create policy submit_request on ezra_demo.job_role_requests for insert to ezra_checkout with check(ezra_demo.directory_actor()='sme' and company_id=ezra_demo.directory_user() and requested_by=company_id and status='pending' and admin_notes is null and exists(select 1 from ezra_demo.departments d where d.id=requested_department_id and d.is_active));
create policy student_preference on ezra_demo.student_career_roles for all to ezra_checkout using(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user()) with check(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user() and exists(select 1 from ezra_demo.job_roles r where r.id=role_id));
insert into ezra_demo.departments(id,name,slug) values ('b976df6b-09de-58e0-b531-d4e3e14140b0','IT','it') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('01d75574-8c1e-5910-8575-c0bf960339e4','b976df6b-09de-58e0-b531-d4e3e14140b0','Frontend Developer','frontend-developer','Build accessible interfaces for websites and applications.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('7b1b65ab-4f4c-5d3d-8060-a9295f5b37d0','b976df6b-09de-58e0-b531-d4e3e14140b0','Backend Developer','backend-developer','Develop the services and APIs behind applications.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('2b09ead0-8c26-5ada-85be-21d256ec61f1','b976df6b-09de-58e0-b531-d4e3e14140b0','Software Engineer','software-engineer','Design, build and maintain software systems.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('71e78de8-2d15-59d1-a45a-888d31352ee6','b976df6b-09de-58e0-b531-d4e3e14140b0','QA Engineer','qa-engineer','Test software and investigate quality issues.') on conflict do nothing;
insert into ezra_demo.departments(id,name,slug) values ('c8e55e9b-7dd0-54c1-b16c-1d04892e93b4','Finance','finance') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('f90c0da1-d6de-5291-bf88-c6a428ac016f','c8e55e9b-7dd0-54c1-b16c-1d04892e93b4','Financial Analyst','financial-analyst','Analyse financial performance and prepare forecasts.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('d78b5d93-cb1f-5fc8-a560-9f43d9152316','c8e55e9b-7dd0-54c1-b16c-1d04892e93b4','Accounts Assistant','accounts-assistant','Support bookkeeping, invoices and reconciliations.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('99862937-58e9-500b-bcd0-4987008285f9','c8e55e9b-7dd0-54c1-b16c-1d04892e93b4','Finance Officer','finance-officer','Manage financial records and support reporting.') on conflict do nothing;
insert into ezra_demo.departments(id,name,slug) values ('ad2e8e26-51fa-5905-bc10-129bede3ce67','Marketing','marketing') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('c8eeacbd-7d50-5560-ba05-ad6c5d140e24','ad2e8e26-51fa-5905-bc10-129bede3ce67','Digital Marketing Executive','digital-marketing-executive','Plan and deliver digital campaigns.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('8612ae68-f0de-5e2e-903f-8784c6a7d75c','ad2e8e26-51fa-5905-bc10-129bede3ce67','SEO Specialist','seo-specialist','Improve search visibility and measure organic traffic.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('8379edcb-a3be-50d2-b699-0be03d54df0a','ad2e8e26-51fa-5905-bc10-129bede3ce67','Content Creator','content-creator','Produce editorial, visual and social content.') on conflict do nothing;
insert into ezra_demo.departments(id,name,slug) values ('0b447183-3fad-5edc-81cc-8f2533d1d173','Human Resources','human-resources') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('4f3119eb-0cae-5fcd-9527-3160c8a92a85','0b447183-3fad-5edc-81cc-8f2533d1d173','HR Assistant','hr-assistant','Support employee records and people operations.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('7adfcc09-8a96-5427-90d9-10df0a78de46','0b447183-3fad-5edc-81cc-8f2533d1d173','Recruitment Coordinator','recruitment-coordinator','Coordinate interviews and candidate communication.') on conflict do nothing;
insert into ezra_demo.departments(id,name,slug) values ('f433c12f-9d8b-51e4-beca-61a1c27dcc49','AI & Data','ai-data') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('359be210-a5f3-53f6-8b7a-4060c912cdd4','f433c12f-9d8b-51e4-beca-61a1c27dcc49','Data Analyst','data-analyst','Interpret data and communicate practical findings.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('1db2de6f-483e-5ad0-b668-b115cba4d6e5','f433c12f-9d8b-51e4-beca-61a1c27dcc49','Machine Learning Engineer','machine-learning-engineer','Build and evaluate predictive models.') on conflict do nothing;
insert into ezra_demo.job_roles(id,department_id,title,slug,description) values ('ca7421ce-4583-5ee3-be5e-899e07e29d16','f433c12f-9d8b-51e4-beca-61a1c27dcc49','AI Developer','ai-developer','Develop applications that use artificial intelligence.') on conflict do nothing;
