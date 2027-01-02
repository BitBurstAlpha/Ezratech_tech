-- Requirement 5. New records only; existing demo project state is untouched.
alter table ezra_profiles.supervisors add column active boolean not null default true;
grant update(active) on ezra_profiles.supervisors to ezra_checkout;
create table ezra_profiles.sme_projects (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references ezra_profiles.companies(id) on delete restrict,
 title text not null check(length(btrim(title)) between 1 and 200),
 description text not null default '', category text not null default '',
 required_skills text[] not null default '{}', objectives text[] not null default '{}', deliverables text[] not null default '{}',
 duration_weeks integer check(duration_weeks between 1 and 104),
 starts_on date, ends_on date, application_deadline date, capacity integer not null default 1 check(capacity between 1 and 100),
 primary_supervisor_id uuid,
 status text not null default 'draft' check(status in ('draft','submitted','changes_requested','rejected','approved')),
 availability_status text not null default 'open' check(availability_status in ('open','applications_closed','suspended','archived')),
 approved_revision integer, revision integer not null default 0 check(revision >= 0),
 published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(starts_on is null or ends_on is null or starts_on <= ends_on),
 check(application_deadline is null or starts_on is null or application_deadline <= starts_on),
 check(not published or (status='approved' and approved_revision is not null and approved_revision<=revision)),
 unique(id,company_id)
);
alter table ezra_profiles.supervisors add constraint supervisors_id_company_unique unique(id,company_id);
alter table ezra_profiles.sme_projects add constraint project_supervisor_company_fk
 foreign key(primary_supervisor_id,company_id) references ezra_profiles.supervisors(id,company_id) on delete restrict;

-- Every submitted revision is immutable. Approved rows remain available while a proposed revision is reviewed.
create table ezra_profiles.project_revisions (
 project_id uuid not null references ezra_profiles.sme_projects(id) on delete restrict,
 revision integer not null check(revision > 0), payload jsonb not null check(jsonb_typeof(payload)='object'),
 submitted_at timestamptz not null default now(), review_started_at timestamptz,
 review_started_by text, primary key(project_id,revision),
 check((review_started_at is null)=(review_started_by is null))
);
-- A snapshot keeps historical assignments legible if supervisor contact details change.
create table ezra_profiles.project_supervisor_history (
 project_id uuid not null, revision integer not null,
 supervisor_id uuid not null references ezra_profiles.supervisors(id) on delete restrict,
 supervisor_name text not null, supervisor_email text not null,
 assigned_at timestamptz not null default now(), primary key(project_id,revision),
 foreign key(project_id,revision) references ezra_profiles.project_revisions(project_id,revision) on delete restrict
);
-- Private, mutable work in progress. Submitted revisions remain immutable.
create table ezra_profiles.project_working_drafts (
 project_id uuid primary key references ezra_profiles.sme_projects(id) on delete restrict,
 payload jsonb not null check(jsonb_typeof(payload)='object'), updated_at timestamptz not null default now()
);
create table ezra_profiles.project_approval_history (
 id uuid primary key default gen_random_uuid(), project_id uuid not null, revision integer not null,
 reviewer_id text not null check(length(btrim(reviewer_id)) > 0),
 decision text not null check(decision in ('approved','changes_requested','rejected')),
 feedback text not null, decided_at timestamptz not null default now(),
 foreign key(project_id,revision) references ezra_profiles.project_revisions(project_id,revision) on delete restrict,
 unique(project_id,revision)
);
create table ezra_profiles.project_applications (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references ezra_profiles.sme_projects(id) on delete restrict,
 student_id uuid not null references ezra_profiles.student_accounts(id) on delete restrict,
 status text not null default 'applied' check(status in ('applied','under_review','selected','rejected','withdrawn')),
 applied_at timestamptz not null default now(), reviewed_at timestamptz,
 decision_details text, sme_reviewer_id uuid references ezra_profiles.sme_accounts(id) on delete restrict,
 check((status in ('selected','rejected')) = (reviewed_at is not null)),
 check(status not in ('selected','rejected') or sme_reviewer_id is not null)
);
create unique index project_application_active_unique on ezra_profiles.project_applications(project_id,student_id)
 where status in ('applied','under_review','selected');
create index project_applications_project_status on ezra_profiles.project_applications(project_id,status);
create table ezra_profiles.project_application_history (
 id uuid primary key default gen_random_uuid(), application_id uuid not null references ezra_profiles.project_applications(id) on delete restrict,
 previous_status text, next_status text not null, actor_id text not null, details text,
 changed_at timestamptz not null default now()
);

revoke all on ezra_profiles.sme_projects,ezra_profiles.project_revisions,ezra_profiles.project_supervisor_history,ezra_profiles.project_working_drafts,ezra_profiles.project_approval_history,
 ezra_profiles.project_applications,ezra_profiles.project_application_history from public,anon,authenticated;
alter table ezra_profiles.sme_projects enable row level security;
alter table ezra_profiles.project_revisions enable row level security;
alter table ezra_profiles.project_supervisor_history enable row level security;
alter table ezra_profiles.project_working_drafts enable row level security;
alter table ezra_profiles.project_approval_history enable row level security;
alter table ezra_profiles.project_applications enable row level security;
alter table ezra_profiles.project_application_history enable row level security;

-- No direct DML grants: mutations go through server-authorized functions below.
grant select on ezra_profiles.sme_projects,ezra_profiles.project_revisions,ezra_profiles.project_supervisor_history,ezra_profiles.project_working_drafts,ezra_profiles.project_approval_history,
 ezra_profiles.project_applications,ezra_profiles.project_application_history to ezra_checkout;
create function ezra_profiles.project_has_capacity(target uuid, seats integer) returns boolean
 language sql stable security definer set search_path=ezra_profiles,pg_temp as $$
 select (select count(*) from ezra_profiles.project_applications where project_id=target and status='selected')<seats
 $$;
revoke all on function ezra_profiles.project_has_capacity(uuid,integer) from public,anon,authenticated;
grant execute on function ezra_profiles.project_has_capacity(uuid,integer) to ezra_checkout;
create policy project_sme_read on ezra_profiles.sme_projects for select to ezra_checkout using
 (company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true)));
create policy project_student_read on ezra_profiles.sme_projects for select to ezra_checkout using
 (current_setting('ezra.directory_actor',true)='student' and status='approved' and published and availability_status='open' and
  (application_deadline is null or application_deadline>=current_date) and
  ezra_profiles.project_has_capacity(id,capacity));
create policy project_admin_read on ezra_profiles.sme_projects for select to ezra_checkout using
 (current_setting('ezra.project_admin',true)='true');
create policy company_project_admin_read on ezra_profiles.companies for select to ezra_checkout using
 (current_setting('ezra.project_admin',true)='true');
create policy supervisor_project_admin_read on ezra_profiles.supervisors for select to ezra_checkout using
 (current_setting('ezra.project_admin',true)='true');
create policy application_student_read on ezra_profiles.project_applications for select to ezra_checkout using
 (student_id::text=current_setting('ezra.project_student',true));
create policy application_sme_read on ezra_profiles.project_applications for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.sme_projects p where p.id=project_id and
  p.company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true))));
create policy application_admin_read on ezra_profiles.project_applications for select to ezra_checkout using
 (current_setting('ezra.project_admin',true)='true');
create policy revision_sme_read on ezra_profiles.project_revisions for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.sme_projects p where p.id=project_id and
  p.company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true))));
create policy revision_admin_read on ezra_profiles.project_revisions for select to ezra_checkout using(current_setting('ezra.project_admin',true)='true');
create policy supervisor_history_sme_read on ezra_profiles.project_supervisor_history for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.sme_projects p where p.id=project_id and
  p.company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true))));
create policy supervisor_history_admin_read on ezra_profiles.project_supervisor_history for select to ezra_checkout using
 (current_setting('ezra.project_admin',true)='true');
create policy working_draft_sme_read on ezra_profiles.project_working_drafts for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.sme_projects p where p.id=project_id and
  p.company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true))));
create policy approval_sme_read on ezra_profiles.project_approval_history for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.sme_projects p where p.id=project_id and
  p.company_id in (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true))));
create policy approval_admin_read on ezra_profiles.project_approval_history for select to ezra_checkout using(current_setting('ezra.project_admin',true)='true');
create policy application_history_student_read on ezra_profiles.project_application_history for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.project_applications a where a.id=application_id and a.student_id::text=current_setting('ezra.project_student',true)));
create policy application_history_sme_read on ezra_profiles.project_application_history for select to ezra_checkout using
 (exists(select 1 from ezra_profiles.project_applications a where a.id=application_id and exists
  (select 1 from ezra_profiles.sme_projects p where p.id=a.project_id and p.company_id in
   (select id from ezra_profiles.companies where owner_account_id::text=current_setting('app.sme_account_id',true)))));
create policy application_history_admin_read on ezra_profiles.project_application_history for select to ezra_checkout using(current_setting('ezra.project_admin',true)='true');

-- Security barrier prevents callers from pushing predicates below the Admin guard.
create view ezra_profiles.admin_project_queue with (security_barrier=true) as
 select p.id,p.company_id,coalesce(pending.payload->>'title',p.title) as title,c.name as company_name,
  coalesce(proposed_supervisor.name,s.name) as supervisor_name,
  coalesce(proposed_supervisor.active,s.active) as supervisor_active,
  coalesce(pending.payload->>'category',p.category) as category,p.published,p.approved_revision,p.availability_status,
  latest.revision,latest.submitted_at,
  case when pending.revision is not null and pending.review_started_at is not null then 'under_review'
       when pending.revision is not null then 'pending'
       when decision.decision is not null then decision.decision
       else 'pending' end as review_status
 from ezra_profiles.sme_projects p
 join ezra_profiles.companies c on c.id=p.company_id
 left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id
 join lateral (select revision,submitted_at from ezra_profiles.project_revisions r
   where r.project_id=p.id order by revision desc limit 1) latest on true
 left join lateral (select r.revision,r.review_started_at,r.payload from ezra_profiles.project_revisions r
   where r.project_id=p.id and not exists(select 1 from ezra_profiles.project_approval_history h
    where h.project_id=r.project_id and h.revision=r.revision)
   order by r.revision desc limit 1) pending on true
 left join ezra_profiles.supervisors proposed_supervisor on proposed_supervisor.id=(pending.payload->>'primary_supervisor_id')::uuid
 left join lateral (select decision from ezra_profiles.project_approval_history h
   where h.project_id=p.id order by revision desc limit 1) decision on true
 where current_setting('ezra.project_admin',true)='true'
   and nullif(current_setting('ezra.project_admin_id',true),'') is not null;
revoke all on ezra_profiles.admin_project_queue from public,anon,authenticated;
grant select on ezra_profiles.admin_project_queue to ezra_checkout;

create function ezra_profiles.project_payload_valid(p jsonb, company uuid) returns boolean language sql stable security definer
 set search_path=ezra_profiles,pg_temp as $$
 select coalesce(jsonb_typeof(p)='object' and length(btrim(p->>'title')) between 1 and 200
 and length(btrim(p->>'description')) between 1 and 10000
 and length(btrim(p->>'category')) between 1 and 100
 and jsonb_typeof(p->'required_skills')='array' and jsonb_typeof(p->'objectives')='array'
 and jsonb_typeof(p->'deliverables')='array'
 and jsonb_array_length(p->'required_skills')>0 and jsonb_array_length(p->'objectives')>0
 and jsonb_array_length(p->'deliverables')>0
 and (p->>'duration_weeks')::integer between 1 and 104
 and (p->>'capacity')::integer between 1 and 100
 and (p->>'starts_on') is not null and (p->>'ends_on') is not null and (p->>'application_deadline') is not null
 and (p->>'starts_on')::date <= (p->>'ends_on')::date
 and (p->>'application_deadline')::date <= (p->>'starts_on')::date
 and exists(select 1 from ezra_profiles.supervisors s where s.id=(p->>'primary_supervisor_id')::uuid and s.company_id=company and s.active),false)
 $$;

-- Only verified server session handlers may set the transaction-local actor values.
create function ezra_profiles.save_sme_project_draft(target uuid, company uuid, draft_payload jsonb) returns uuid
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare actor uuid; row ezra_profiles.sme_projects%rowtype;
begin
 actor:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 if actor is null or not exists(select 1 from ezra_profiles.companies where id=company and owner_account_id=actor)
 then raise exception 'SME company access denied' using errcode='42501'; end if;
 if jsonb_typeof(draft_payload)<>'object' or length(btrim(coalesce(draft_payload->>'title',''))) not between 1 and 200 then
  raise exception 'Enter a project title' using errcode='23514'; end if;
 if draft_payload ? 'primary_supervisor_id' and nullif(draft_payload->>'primary_supervisor_id','') is not null and
  not exists(select 1 from ezra_profiles.supervisors where id=(draft_payload->>'primary_supervisor_id')::uuid and company_id=company and active)
 then raise exception 'Choose an active supervisor from this company' using errcode='23514'; end if;
 if target is null then
  if nullif(draft_payload->>'primary_supervisor_id','') is not null then
   perform 1 from ezra_profiles.supervisors where id=(draft_payload->>'primary_supervisor_id')::uuid
    and company_id=company and active for share;
   if not found then raise exception 'Choose an active supervisor from this company' using errcode='23514'; end if;
  end if;
  insert into ezra_profiles.sme_projects(company_id,title,primary_supervisor_id)
   values(company,btrim(draft_payload->>'title'),nullif(draft_payload->>'primary_supervisor_id','')::uuid) returning id into target;
 else
  select * into row from ezra_profiles.sme_projects where id=target for update;
  if not found or row.company_id<>company or row.availability_status='archived' or
    exists(select 1 from ezra_profiles.project_revisions r where r.project_id=target and
     not exists(select 1 from ezra_profiles.project_approval_history h where h.project_id=target and h.revision=r.revision))
  then raise exception 'Project cannot be edited while under review' using errcode='42501'; end if;
  if nullif(draft_payload->>'primary_supervisor_id','') is not null then
   perform 1 from ezra_profiles.supervisors where id=(draft_payload->>'primary_supervisor_id')::uuid
    and company_id=company and active for share;
   if not found then raise exception 'Choose an active supervisor from this company' using errcode='23514'; end if;
  end if;
  if row.status='draft' then update ezra_profiles.sme_projects set title=btrim(draft_payload->>'title'),
   primary_supervisor_id=nullif(draft_payload->>'primary_supervisor_id','')::uuid,updated_at=now() where id=target; end if;
 end if;
 insert into ezra_profiles.project_working_drafts(project_id,payload) values(target,draft_payload)
 on conflict(project_id) do update set payload=excluded.payload,updated_at=now();
 return target;
end $$;

create function ezra_profiles.submit_sme_project(target uuid, company uuid, p jsonb) returns uuid
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare row ezra_profiles.sme_projects%rowtype; actor uuid; next_revision integer;
begin
 actor:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 if actor is null or not exists(select 1 from ezra_profiles.companies c where c.id=company and c.owner_account_id=actor) then
  raise exception 'SME company access denied' using errcode='42501'; end if;
 if not ezra_profiles.project_payload_valid(p,company) then raise exception 'Invalid project or supervisor' using errcode='23514'; end if;
 if target is null then
  perform 1 from ezra_profiles.supervisors where id=(p->>'primary_supervisor_id')::uuid
   and company_id=company and active for share;
  if not found then raise exception 'Supervisor is no longer active' using errcode='23514'; end if;
  insert into ezra_profiles.sme_projects(company_id,title,description,category,required_skills,objectives,deliverables,
   duration_weeks,starts_on,ends_on,application_deadline,capacity,primary_supervisor_id,status,revision)
   values(company,p->>'title',p->>'description',p->>'category',array(select jsonb_array_elements_text(p->'required_skills')),
   array(select jsonb_array_elements_text(p->'objectives')),array(select jsonb_array_elements_text(p->'deliverables')),
   (p->>'duration_weeks')::integer,(p->>'starts_on')::date,(p->>'ends_on')::date,(p->>'application_deadline')::date,
   (p->>'capacity')::integer,(p->>'primary_supervisor_id')::uuid,'submitted',1) returning id into target;
  next_revision:=1;
 else
  select * into row from ezra_profiles.sme_projects where id=target for update;
  if not found or row.company_id<>company or row.availability_status='archived' then raise exception 'Project unavailable' using errcode='42501'; end if;
  perform 1 from ezra_profiles.supervisors where id=(p->>'primary_supervisor_id')::uuid
   and company_id=company and active for share;
  if not found then raise exception 'Supervisor is no longer active' using errcode='23514'; end if;
  if exists(select 1 from ezra_profiles.project_revisions r where r.project_id=target and
   not exists(select 1 from ezra_profiles.project_approval_history h where h.project_id=target and h.revision=r.revision))
   then raise exception 'Project already awaiting review' using errcode='23514'; end if;
  next_revision:=row.revision+1;
  if row.approved_revision is null then
   update ezra_profiles.sme_projects set title=p->>'title',description=p->>'description',category=p->>'category',
    required_skills=array(select jsonb_array_elements_text(p->'required_skills')),
    objectives=array(select jsonb_array_elements_text(p->'objectives')),
    deliverables=array(select jsonb_array_elements_text(p->'deliverables')),
    duration_weeks=(p->>'duration_weeks')::integer,starts_on=(p->>'starts_on')::date,ends_on=(p->>'ends_on')::date,
    application_deadline=(p->>'application_deadline')::date,capacity=(p->>'capacity')::integer,
    primary_supervisor_id=(p->>'primary_supervisor_id')::uuid,status='submitted',revision=next_revision,updated_at=now() where id=target;
  else
   -- Only the revision counter changes. The approved columns and publication remain live.
   update ezra_profiles.sme_projects set revision=next_revision,updated_at=now() where id=target;
  end if;
 end if;
 insert into ezra_profiles.project_revisions(project_id,revision,payload) values(target,next_revision,p);
 insert into ezra_profiles.project_supervisor_history(project_id,revision,supervisor_id,supervisor_name,supervisor_email)
 select target,next_revision,s.id,s.name,s.email from ezra_profiles.supervisors s
  where s.id=(p->>'primary_supervisor_id')::uuid and s.company_id=company and s.active;
 if not found then raise exception 'Supervisor is not active for this company' using errcode='23514'; end if;
 delete from ezra_profiles.project_working_drafts where project_id=target;
 return target;
end $$;

create function ezra_profiles.start_sme_project_review(target uuid, expected_revision integer) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare reviewer text; row ezra_profiles.sme_projects%rowtype;
begin
 reviewer:=nullif(current_setting('ezra.project_admin_id',true),'');
 if reviewer is null or current_setting('ezra.project_admin',true)<>'true'
 then raise exception 'Platform Admin required' using errcode='42501'; end if;
 select * into row from ezra_profiles.sme_projects where id=target for update;
 if not found or row.revision<>expected_revision or row.status not in ('submitted','approved') or row.availability_status='archived'
 then raise exception 'Stale or unavailable submission' using errcode='23514'; end if;
 update ezra_profiles.project_revisions r set review_started_at=now(),review_started_by=reviewer
  where r.project_id=target and r.revision=expected_revision and r.review_started_at is null and
   not exists(select 1 from ezra_profiles.project_approval_history h where h.project_id=r.project_id and h.revision=r.revision);
 if not found then raise exception 'Review already started or decided' using errcode='23514'; end if;
end $$;

create function ezra_profiles.decide_sme_project(target uuid, expected_revision integer, choice text, feedback_text text) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare row ezra_profiles.sme_projects%rowtype; p jsonb; reviewer text;
begin
 reviewer:=nullif(current_setting('ezra.project_admin_id',true),'');
 if reviewer is null or current_setting('ezra.project_admin',true)<>'true' then
  raise exception 'Platform Admin required' using errcode='42501'; end if;
 if choice not in ('approved','changes_requested','rejected') or length(btrim(coalesce(feedback_text,'')))=0 then
  raise exception 'Invalid decision or feedback' using errcode='23514'; end if;
 select * into row from ezra_profiles.sme_projects where id=target for update;
 if not found or row.revision<>expected_revision or row.status not in ('submitted','approved') or row.availability_status='archived'
 then raise exception 'Project is not reviewable' using errcode='23514'; end if;
 select payload into p from ezra_profiles.project_revisions where project_id=target and revision=row.revision;
 if p is null or exists(select 1 from ezra_profiles.project_approval_history where project_id=target and revision=row.revision)
 then raise exception 'No pending revision' using errcode='23514'; end if;
 if choice='approved' and not ezra_profiles.project_payload_valid(p,row.company_id) then
  raise exception 'Project details or supervisor are no longer valid' using errcode='23514'; end if;
 if choice='approved' then
  perform 1 from ezra_profiles.supervisors where id=(p->>'primary_supervisor_id')::uuid
   and company_id=row.company_id and active for share;
  if not found then raise exception 'Supervisor is no longer active' using errcode='23514'; end if;
 end if;
 if choice='approved' and (p->>'capacity')::integer <
  (select count(*) from ezra_profiles.project_applications where project_id=target and status='selected')
 then raise exception 'Approved capacity cannot be below current selections' using errcode='23514'; end if;
 insert into ezra_profiles.project_approval_history(project_id,revision,reviewer_id,decision,feedback)
 values(target,row.revision,reviewer,choice,feedback_text);
 if choice='approved' then
  update ezra_profiles.sme_projects set title=p->>'title',description=p->>'description',category=p->>'category',
   required_skills=array(select jsonb_array_elements_text(p->'required_skills')),
   objectives=array(select jsonb_array_elements_text(p->'objectives')),
   deliverables=array(select jsonb_array_elements_text(p->'deliverables')),
   duration_weeks=(p->>'duration_weeks')::integer,starts_on=(p->>'starts_on')::date,ends_on=(p->>'ends_on')::date,
   application_deadline=(p->>'application_deadline')::date,capacity=(p->>'capacity')::integer,
   primary_supervisor_id=(p->>'primary_supervisor_id')::uuid,status='approved',approved_revision=row.revision,
   published=true,updated_at=now() where id=target;
 elsif row.approved_revision is null then
  update ezra_profiles.sme_projects set status=choice,updated_at=now() where id=target;
 end if;
end $$;

create function ezra_profiles.publish_sme_project(target uuid, make_public boolean) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if current_setting('ezra.project_admin',true)<>'true' or nullif(current_setting('ezra.project_admin_id',true),'') is null
 then raise exception 'Platform Admin required' using errcode='42501'; end if;
 update ezra_profiles.sme_projects set published=make_public,updated_at=now() where id=target and
  status='approved' and approved_revision is not null and availability_status<>'archived';
 if not found then raise exception 'Only approved projects may be published' using errcode='23514'; end if;
end $$;

create function ezra_profiles.close_sme_project(target uuid, archive_project boolean) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if current_setting('ezra.project_admin',true)<>'true' or nullif(current_setting('ezra.project_admin_id',true),'') is null
 then raise exception 'Platform Admin required' using errcode='42501'; end if;
 update ezra_profiles.sme_projects set availability_status=case when archive_project then 'archived' else 'applications_closed' end,
  published=case when archive_project then false else published end,updated_at=now()
  where id=target and status='approved' and availability_status<>'archived';
 if not found then raise exception 'Invalid project transition' using errcode='23514'; end if;
end $$;

create function ezra_profiles.set_sme_project_availability(target uuid, next_status text) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if current_setting('ezra.project_admin',true)<>'true' or nullif(current_setting('ezra.project_admin_id',true),'') is null
 then raise exception 'Platform Admin required' using errcode='42501'; end if;
 if next_status not in ('open','applications_closed','suspended','archived') then
  raise exception 'Invalid availability status' using errcode='23514'; end if;
 update ezra_profiles.sme_projects set availability_status=next_status,
  published=case when next_status='archived' then false else published end,updated_at=now()
  where id=target and status='approved' and availability_status<>'archived';
 if not found then raise exception 'Invalid project transition' using errcode='23514'; end if;
end $$;

create function ezra_profiles.apply_to_sme_project(target uuid, student uuid) returns uuid
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare row ezra_profiles.sme_projects%rowtype; result uuid; user_key text;
begin
 if current_setting('ezra.directory_actor',true)<>'student' or current_setting('ezra.project_student',true)<>student::text
 then raise exception 'Student access denied' using errcode='42501'; end if;
 user_key:=student::text||'/student';
 select * into row from ezra_profiles.sme_projects where id=target for update;
 if not found or row.status<>'approved' or not row.published or row.availability_status<>'open' or
  (row.application_deadline is not null and row.application_deadline<current_date) or
  (select count(*) from ezra_profiles.project_applications where project_id=target and status='selected')>=row.capacity
 then raise exception 'Project unavailable' using errcode='23514'; end if;
 -- The server must additionally use readLearning/projectsAccessible before invoking this function.
 if not exists(select 1 from ezra_demo.learning_plans where user_id=user_key and assessment_complete)
  or not exists(select 1 from ezra_demo.course_assignments where user_id=user_key)
  or exists(select 1 from ezra_demo.course_assignments a join ezra_demo.courses c on c.id=a.course_id where a.user_id=user_key and
   ((c.student_delivery='legacy_demo' and not exists(select 1 from ezra_profiles.student_practice sp
     where sp.student_id=user_key and sp.course_id=a.course_id and
      exists(select 1 from ezra_demo.course_lessons l where l.course_id=a.course_id) and
      coalesce((sp.record->'completed') @> (select coalesce(jsonb_agg(l.id),'[]'::jsonb) from ezra_demo.course_lessons l where l.course_id=a.course_id),false)))
    or (c.student_delivery<>'legacy_demo' and not exists(select 1 from ezra_demo.course_progress cp
     where cp.user_id=a.user_id and cp.activity_id=a.course_id and cp.status='completed'))))
 then raise exception 'Mandatory courses incomplete' using errcode='42501'; end if;
 insert into ezra_profiles.project_applications(project_id,student_id) values(target,student) returning id into result;
 insert into ezra_profiles.project_application_history(application_id,previous_status,next_status,actor_id)
 values(result,null,'applied',student::text);
 return result;
end $$;

create function ezra_profiles.decide_project_application(target uuid, choice text, details text) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare app ezra_profiles.project_applications%rowtype; project ezra_profiles.sme_projects%rowtype; actor uuid;
begin
 actor:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 select * into app from ezra_profiles.project_applications where id=target for update;
 if not found then raise exception 'Application unavailable' using errcode='23514'; end if;
 select * into project from ezra_profiles.sme_projects where id=app.project_id for update;
 if actor is null or not exists(select 1 from ezra_profiles.companies where id=project.company_id and owner_account_id=actor)
 then raise exception 'SME company access denied' using errcode='42501'; end if;
 if not ((app.status='applied' and choice in ('under_review','selected','rejected')) or
  (app.status='under_review' and choice in ('selected','rejected'))) then
  raise exception 'Invalid application transition' using errcode='23514'; end if;
 if choice='selected' and (project.status<>'approved' or project.availability_status in ('suspended','archived') or
  (select count(*) from ezra_profiles.project_applications where project_id=project.id and status='selected')>=project.capacity)
 then raise exception 'Project capacity reached' using errcode='23514'; end if;
 update ezra_profiles.project_applications set status=choice,reviewed_at=case when choice='under_review' then null else now() end,
  decision_details=details,sme_reviewer_id=actor where id=target;
 insert into ezra_profiles.project_application_history(application_id,previous_status,next_status,actor_id,details)
 values(target,app.status,choice,actor::text,details);
end $$;

create function ezra_profiles.withdraw_project_application(target uuid) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare app ezra_profiles.project_applications%rowtype;
begin
 select * into app from ezra_profiles.project_applications where id=target for update;
 if not found or app.student_id::text<>current_setting('ezra.project_student',true) or
  current_setting('ezra.directory_actor',true)<>'student' then raise exception 'Student access denied' using errcode='42501'; end if;
 if app.status not in ('applied','under_review') then raise exception 'Invalid application transition' using errcode='23514'; end if;
 update ezra_profiles.project_applications set status='withdrawn' where id=target;
 insert into ezra_profiles.project_application_history(application_id,previous_status,next_status,actor_id)
 values(target,app.status,'withdrawn',app.student_id::text);
end $$;

revoke all on function ezra_profiles.project_payload_valid(jsonb,uuid),
 ezra_profiles.save_sme_project_draft(uuid,uuid,jsonb),
 ezra_profiles.submit_sme_project(uuid,uuid,jsonb),ezra_profiles.start_sme_project_review(uuid,integer),
 ezra_profiles.decide_sme_project(uuid,integer,text,text),
 ezra_profiles.publish_sme_project(uuid,boolean),ezra_profiles.close_sme_project(uuid,boolean),
 ezra_profiles.set_sme_project_availability(uuid,text),
 ezra_profiles.apply_to_sme_project(uuid,uuid),ezra_profiles.decide_project_application(uuid,text,text),
 ezra_profiles.withdraw_project_application(uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.submit_sme_project(uuid,uuid,jsonb),
 ezra_profiles.save_sme_project_draft(uuid,uuid,jsonb),
 ezra_profiles.start_sme_project_review(uuid,integer),ezra_profiles.decide_sme_project(uuid,integer,text,text),
 ezra_profiles.publish_sme_project(uuid,boolean),
 ezra_profiles.close_sme_project(uuid,boolean),ezra_profiles.apply_to_sme_project(uuid,uuid),
 ezra_profiles.set_sme_project_availability(uuid,text),
 ezra_profiles.decide_project_application(uuid,text,text),ezra_profiles.withdraw_project_application(uuid) to ezra_checkout;
