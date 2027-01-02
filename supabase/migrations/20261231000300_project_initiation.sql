-- Requirement 5 Milestone 9. This migration is forward-only and leaves existing selections intact.
create table ezra_profiles.project_initiations (
 application_id uuid primary key references ezra_profiles.project_applications(id) on delete restrict,
 project_id uuid not null references ezra_profiles.sme_projects(id) on delete restrict,
 student_id uuid not null references ezra_profiles.student_accounts(id) on delete restrict,
 company_id uuid not null references ezra_profiles.companies(id) on delete restrict,
 project_snapshot jsonb not null,
 student_checks jsonb not null default '{}'::jsonb,
 sme_checks jsonb not null default '{}'::jsonb,
 status text not null default 'pending' check(status in ('pending','started')),
 created_at timestamptz not null default now(), started_at timestamptz,
 started_by uuid references ezra_profiles.sme_accounts(id) on delete restrict,
 check((status='started')=(started_at is not null and started_by is not null))
);
create table ezra_profiles.project_initiation_history (
 id bigint generated always as identity primary key,
 application_id uuid not null references ezra_profiles.project_initiations(application_id) on delete restrict,
 actor_type text not null check(actor_type in ('student','sme','system')),
 actor_id text not null, event text not null,
 details jsonb not null default '{}'::jsonb,
 recorded_at timestamptz not null default now()
);
create index project_initiations_company on ezra_profiles.project_initiations(company_id,status);
create index project_initiations_student on ezra_profiles.project_initiations(student_id,status);
create index project_initiation_history_application on ezra_profiles.project_initiation_history(application_id,id);
alter table ezra_profiles.project_initiations enable row level security;
alter table ezra_profiles.project_initiation_history enable row level security;
revoke all on ezra_profiles.project_initiations,ezra_profiles.project_initiation_history from public,anon,authenticated;

create function ezra_profiles.create_selected_initiation() returns trigger
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare p ezra_profiles.sme_projects%rowtype; company_name text; supervisor_name text;
begin
 if new.status <> 'selected' or (tg_op='UPDATE' and old.status='selected') then return new; end if;
 select * into p from ezra_profiles.sme_projects where id=new.project_id;
 select name into company_name from ezra_profiles.companies where id=p.company_id;
 select name into supervisor_name from ezra_profiles.supervisors where id=p.primary_supervisor_id;
 insert into ezra_profiles.project_initiations(application_id,project_id,student_id,company_id,project_snapshot)
 values(new.id,new.project_id,new.student_id,p.company_id,jsonb_build_object(
  'title',p.title,'company',company_name,'supervisor',supervisor_name,
  'objectives',p.objectives,'deliverables',p.deliverables,'starts_on',p.starts_on,'ends_on',p.ends_on))
 on conflict(application_id) do nothing;
 if found then
  insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event)
  values(new.id,'system','selection','created');
 end if;
 return new;
end $$;
create trigger selected_project_initiation after insert or update of status on ezra_profiles.project_applications
 for each row execute function ezra_profiles.create_selected_initiation();
-- Backfill previously selected applications without changing their application or selection history.
insert into ezra_profiles.project_initiations(application_id,project_id,student_id,company_id,project_snapshot)
select a.id,a.project_id,a.student_id,p.company_id,jsonb_build_object(
 'title',p.title,'company',c.name,'supervisor',s.name,'objectives',p.objectives,
 'deliverables',p.deliverables,'starts_on',p.starts_on,'ends_on',p.ends_on)
from ezra_profiles.project_applications a join ezra_profiles.sme_projects p on p.id=a.project_id
join ezra_profiles.companies c on c.id=p.company_id
left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id
where a.status='selected' on conflict(application_id) do nothing;
insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event)
select i.application_id,'system','migration','created' from ezra_profiles.project_initiations i
where not exists(select 1 from ezra_profiles.project_initiation_history h where h.application_id=i.application_id);

create function ezra_profiles.initiation_actor(target uuid, kind text) returns boolean
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target;
 if not found or not exists(select 1 from ezra_profiles.project_applications a where a.id=target and a.status='selected' and a.project_id=i.project_id and a.student_id=i.student_id)
 then return false; end if;
 if kind='student' then return current_setting('ezra.directory_actor',true)='student' and
  i.student_id::text=current_setting('ezra.project_student',true) and
  exists(select 1 from ezra_profiles.student_accounts a where a.id=i.student_id and (to_jsonb(a)->>'deactivated_at') is null);
 elsif kind='sme' then return exists(select 1 from ezra_profiles.companies c where c.id=i.company_id and c.owner_account_id::text=current_setting('app.sme_account_id',true));
 end if;
 return false;
end $$;

create function ezra_profiles.read_project_initiation(target uuid, kind text)
 returns table(application_id uuid,project_id uuid,student_id uuid,project_snapshot jsonb,
 student_checks jsonb,sme_checks jsonb,status text,created_at timestamptz,started_at timestamptz,history jsonb)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if not ezra_profiles.initiation_actor(target,kind) then raise exception 'Initiation access denied' using errcode='42501'; end if;
 return query select i.application_id,i.project_id,i.student_id,i.project_snapshot,i.student_checks,i.sme_checks,i.status,i.created_at,i.started_at,
  coalesce((select jsonb_agg(jsonb_build_object('event',h.event,'actor',h.actor_type,'details',h.details,'at',h.recorded_at) order by h.id)
   from ezra_profiles.project_initiation_history h where h.application_id=target),'[]'::jsonb)
 from ezra_profiles.project_initiations i where i.application_id=target;
end $$;

create function ezra_profiles.confirm_project_initiation(target uuid, kind text, check_key text) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; actor text;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,kind) then raise exception 'Initiation access denied' using errcode='42501'; end if;
 if i.status<>'pending' then raise exception 'Project already started' using errcode='23514'; end if;
 if kind='student' and check_key in ('studentConfirmed','availabilityConfirmed','eligibilityAcknowledged','projectAgreementReviewed','ndaReviewed','portfolioPermissionReviewed','expectationsConfirmed')
 then actor:=i.student_id::text;
  if i.student_checks->>check_key='true' then return; end if;
  update ezra_profiles.project_initiations set student_checks=jsonb_set(student_checks,array[check_key],'true'::jsonb) where application_id=target;
 elsif kind='sme' and check_key in ('scope','supervisor','supervisionTime','dataAccess','communication','agreement')
 then actor:=current_setting('app.sme_account_id',true);
  if i.sme_checks->>check_key='true' then return; end if;
  update ezra_profiles.project_initiations set sme_checks=jsonb_set(sme_checks,array[check_key],'true'::jsonb) where application_id=target;
 else raise exception 'Invalid initiation check' using errcode='23514'; end if;
 insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event,details)
 values(target,kind,actor,'confirmed',jsonb_build_object('key',check_key));
end $$;

create function ezra_profiles.start_project_initiation(target uuid) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; actor uuid; k text;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,'sme') then raise exception 'SME initiation access denied' using errcode='42501'; end if;
 if i.status<>'pending' then raise exception 'Invalid initiation transition' using errcode='23514'; end if;
 foreach k in array array['studentConfirmed','availabilityConfirmed','eligibilityAcknowledged','projectAgreementReviewed','ndaReviewed','portfolioPermissionReviewed','expectationsConfirmed'] loop
  if i.student_checks->>k is distinct from 'true' then raise exception 'Student checks incomplete' using errcode='23514'; end if;
 end loop;
 foreach k in array array['scope','supervisor','supervisionTime','dataAccess','communication','agreement'] loop
  if i.sme_checks->>k is distinct from 'true' then raise exception 'SME checks incomplete' using errcode='23514'; end if;
 end loop;
 actor:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 update ezra_profiles.project_initiations set status='started',started_at=now(),started_by=actor where application_id=target;
 insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event)
 values(target,'sme',actor::text,'started');
end $$;

create function ezra_profiles.student_started_project_access(target uuid) returns boolean
 language sql stable security definer set search_path=ezra_profiles,pg_temp as $$
 select ezra_profiles.initiation_actor(target,'student') and exists(
  select 1 from ezra_profiles.project_initiations i where i.application_id=target and i.status='started')
 $$;
revoke all on function ezra_profiles.create_selected_initiation(),
 ezra_profiles.initiation_actor(uuid,text),ezra_profiles.read_project_initiation(uuid,text),
 ezra_profiles.confirm_project_initiation(uuid,text,text),ezra_profiles.start_project_initiation(uuid),
 ezra_profiles.student_started_project_access(uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.read_project_initiation(uuid,text),
 ezra_profiles.confirm_project_initiation(uuid,text,text),ezra_profiles.start_project_initiation(uuid),
 ezra_profiles.student_started_project_access(uuid) to ezra_checkout;
