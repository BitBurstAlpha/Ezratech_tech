create table ezra_demo.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  slug text not null unique,
  category text not null check (length(trim(category)) between 1 and 100),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index skills_name_unique on ezra_demo.skills (lower(trim(name)));
create table ezra_demo.job_role_skills (
  job_role_id uuid not null references ezra_demo.job_roles(id) on delete cascade,
  skill_id uuid not null references ezra_demo.skills(id),
  created_at timestamptz not null default now(),
  primary key (job_role_id, skill_id)
);
create table ezra_demo.student_skills (
  user_id text not null,
  student_account_id uuid generated always as (case when user_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$' then split_part(user_id,'/',1)::uuid end) stored references ezra_profiles.student_accounts(id) on delete cascade,
  skill_id uuid not null references ezra_demo.skills(id),
  source_role_id uuid references ezra_demo.job_roles(id),
  selected boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);
alter table ezra_demo.skills enable row level security;
alter table ezra_demo.job_role_skills enable row level security;
alter table ezra_demo.student_skills enable row level security;
grant select, insert, update on ezra_demo.skills, ezra_demo.job_role_skills, ezra_demo.student_skills to ezra_checkout;
grant delete on ezra_demo.job_role_skills to ezra_checkout;
create policy admin_skills on ezra_demo.skills for all to ezra_checkout using (ezra_demo.directory_actor() = 'admin') with check (ezra_demo.directory_actor() = 'admin');
create policy active_skills on ezra_demo.skills for select to ezra_checkout using (is_active and ezra_demo.directory_actor() in ('student','sme'));
create policy admin_role_skills on ezra_demo.job_role_skills for all to ezra_checkout using (ezra_demo.directory_actor() = 'admin') with check (ezra_demo.directory_actor() = 'admin');
create policy active_role_skills on ezra_demo.job_role_skills for select to ezra_checkout using (ezra_demo.directory_actor() in ('student','sme') and exists (select 1 from ezra_demo.job_roles r where r.id = job_role_id and r.is_active) and exists (select 1 from ezra_demo.skills s where s.id = skill_id and s.is_active));
create policy own_student_skills on ezra_demo.student_skills for all to ezra_checkout using (ezra_demo.directory_actor() = 'student' and user_id = ezra_demo.directory_user()) with check (ezra_demo.directory_actor() = 'student' and user_id = ezra_demo.directory_user());

insert into ezra_demo.skills(id,name,slug,category) values
 ('5ee6e692-8571-5c04-a359-6b17b3780001','HTML','html','Frontend'),
 ('5ee6e692-8571-5c04-a359-6b17b3780002','CSS','css','Frontend'),
 ('5ee6e692-8571-5c04-a359-6b17b3780003','JavaScript','javascript','Technology'),
 ('5ee6e692-8571-5c04-a359-6b17b3780004','TypeScript','typescript','Technology'),
 ('5ee6e692-8571-5c04-a359-6b17b3780005','React','react','Frontend'),
 ('5ee6e692-8571-5c04-a359-6b17b3780006','Node.js','node-js','Backend'),
 ('5ee6e692-8571-5c04-a359-6b17b3780007','APIs','apis','Backend'),
 ('5ee6e692-8571-5c04-a359-6b17b3780008','SQL','sql','Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780009','Python','python','Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780010','Data Analysis','data-analysis','Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780011','Excel','excel','Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780012','Power BI','power-bi','Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780013','Testing','testing','Quality'),
 ('5ee6e692-8571-5c04-a359-6b17b3780014','Git','git','Technology'),
 ('5ee6e692-8571-5c04-a359-6b17b3780015','Communication','communication','Professional'),
 ('5ee6e692-8571-5c04-a359-6b17b3780016','Documentation','documentation','Professional'),
 ('5ee6e692-8571-5c04-a359-6b17b3780017','Machine Learning','machine-learning','AI & Data'),
 ('5ee6e692-8571-5c04-a359-6b17b3780018','Financial Reporting','financial-reporting','Finance'),
 ('5ee6e692-8571-5c04-a359-6b17b3780019','Digital Marketing','digital-marketing','Marketing'),
 ('5ee6e692-8571-5c04-a359-6b17b3780020','SEO','seo','Marketing'),
 ('5ee6e692-8571-5c04-a359-6b17b3780021','Content Writing','content-writing','Marketing'),
 ('5ee6e692-8571-5c04-a359-6b17b3780022','Recruitment','recruitment','Human Resources'),
 ('5ee6e692-8571-5c04-a359-6b17b3780023','People Operations','people-operations','Human Resources')
on conflict do nothing;
insert into ezra_demo.job_role_skills(job_role_id,skill_id)
select r.id,s.id from ezra_demo.job_roles r
join (values
 ('Frontend Developer','HTML'),('Frontend Developer','CSS'),('Frontend Developer','JavaScript'),('Frontend Developer','TypeScript'),('Frontend Developer','React'),('Frontend Developer','Git'),
 ('Backend Developer','JavaScript'),('Backend Developer','TypeScript'),('Backend Developer','Node.js'),('Backend Developer','APIs'),('Backend Developer','SQL'),('Backend Developer','Git'),
 ('Software Engineer','JavaScript'),('Software Engineer','TypeScript'),('Software Engineer','Testing'),('Software Engineer','Git'),
 ('QA Engineer','Testing'),('QA Engineer','Documentation'),('QA Engineer','Git'),
 ('Data Analyst','SQL'),('Data Analyst','Python'),('Data Analyst','Data Analysis'),('Data Analyst','Excel'),('Data Analyst','Power BI'),
 ('Machine Learning Engineer','Python'),('Machine Learning Engineer','SQL'),('Machine Learning Engineer','Machine Learning'),
 ('AI Developer','Python'),('AI Developer','APIs'),('AI Developer','Machine Learning'),
 ('Financial Analyst','Excel'),('Financial Analyst','Financial Reporting'),('Accounts Assistant','Excel'),('Accounts Assistant','Financial Reporting'),('Finance Officer','Financial Reporting'),
 ('Digital Marketing Executive','Digital Marketing'),('SEO Specialist','SEO'),('SEO Specialist','Digital Marketing'),('Content Creator','Content Writing'),
 ('HR Assistant','People Operations'),('Recruitment Coordinator','Recruitment'),('Recruitment Coordinator','Communication')
) mapping(role_title,skill_name) on mapping.role_title = r.title
join ezra_demo.skills s on s.name = mapping.skill_name
on conflict do nothing;
-- Preserve existing profile rows. Known skills become selected relational records.
insert into ezra_demo.student_skills(user_id,skill_id,source_role_id)
select p.user_id,s.id,c.role_id from ezra_profiles.student_profiles p
cross join lateral jsonb_array_elements(coalesce(p.profile->'sections'->'Skills','[]'::jsonb)) entry
join ezra_demo.skills s on lower(trim(s.name)) = lower(trim(entry->>'Skill name'))
left join ezra_demo.student_career_roles c on c.user_id = p.user_id
left join ezra_profiles.student_accounts a on a.id = case
  when p.user_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$'
  then split_part(p.user_id,'/',1)::uuid end
where a.id is not null or p.user_id !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/student$'
on conflict do nothing;
