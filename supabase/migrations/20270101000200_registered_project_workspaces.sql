-- Requirement 5 Milestone 11.1. One persistent Workspace per started selected application.
-- Existing presenter demo state and records are untouched.
create table ezra_profiles.project_workspaces (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null unique references ezra_profiles.project_initiations(application_id) on delete restrict,
 supervisor_id uuid not null references ezra_profiles.supervisors(id) on delete restrict,
 project_snapshot jsonb not null check(jsonb_typeof(project_snapshot)='object'),
 status text not null default 'active' check(status in ('active','paused','closed')),
 created_at timestamptz not null default now(), activated_at timestamptz not null
);
create table ezra_profiles.project_workspace_members (
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 member_kind text not null check(member_kind in ('student','sme','supervisor')),
 student_id uuid references ezra_profiles.student_accounts(id) on delete restrict,
 sme_account_id uuid references ezra_profiles.sme_accounts(id) on delete restrict,
 supervisor_id uuid references ezra_profiles.supervisors(id) on delete restrict,
 member_id uuid generated always as (coalesce(student_id,sme_account_id,supervisor_id)) stored,
 joined_at timestamptz not null default now(),
 primary key(workspace_id,member_kind),
 unique(workspace_id,member_kind,member_id),
 check((member_kind='student' and student_id is not null and sme_account_id is null and supervisor_id is null) or
  (member_kind='sme' and student_id is null and sme_account_id is not null and supervisor_id is null) or
  (member_kind='supervisor' and student_id is null and sme_account_id is null and supervisor_id is not null))
);
create index project_workspace_members_student on ezra_profiles.project_workspace_members(student_id) where student_id is not null;
create index project_workspace_members_sme on ezra_profiles.project_workspace_members(sme_account_id) where sme_account_id is not null;

create table ezra_profiles.project_workspace_tasks (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 title text not null check(length(btrim(title)) between 1 and 200),
 description text not null default '', position integer not null check(position>=0),
 due_on date, status text not null default 'not_started' check(status in ('not_started','in_progress','completed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,id),unique(workspace_id,position)
);
create table ezra_profiles.project_workspace_task_updates (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 task_id uuid not null,
 actor_kind text not null check(actor_kind in ('student','sme')),
 actor_id uuid not null,
 note text not null check(length(btrim(note)) between 1 and 10000),
 status_after text check(status_after in ('not_started','in_progress','completed')),
 created_at timestamptz not null default now(),
 foreign key(workspace_id,task_id) references ezra_profiles.project_workspace_tasks(workspace_id,id) on delete restrict,
 foreign key(workspace_id,actor_kind,actor_id) references ezra_profiles.project_workspace_members(workspace_id,member_kind,member_id) on delete restrict
);
create index project_workspace_task_updates_task on ezra_profiles.project_workspace_task_updates(task_id,created_at);
create table ezra_profiles.project_workspace_messages (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 author_kind text not null check(author_kind in ('student','sme')),
 author_id uuid not null,
 body text not null check(length(btrim(body)) between 1 and 10000),
 created_at timestamptz not null default now(),
 foreign key(workspace_id,author_kind,author_id) references ezra_profiles.project_workspace_members(workspace_id,member_kind,member_id) on delete restrict
);
create index project_workspace_messages_timeline on ezra_profiles.project_workspace_messages(workspace_id,created_at,id);
create table ezra_profiles.project_workspace_deliverables (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 title text not null check(length(btrim(title)) between 1 and 200),
 description text not null default '',
 status text not null default 'pending' check(status in ('pending','submitted','accepted','changes_requested')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,id)
);
create table ezra_profiles.project_workspace_files (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 deliverable_id uuid,
 storage_key text not null unique check(length(btrim(storage_key)) between 1 and 1000),
 file_name text not null check(length(btrim(file_name)) between 1 and 255),
 mime_type text not null check(length(btrim(mime_type)) between 1 and 255),
 byte_size bigint not null check(byte_size>=0),
 uploaded_by_kind text not null check(uploaded_by_kind in ('student','sme')),
 uploaded_by_id uuid not null,
 created_at timestamptz not null default now(),
 foreign key(workspace_id,deliverable_id) references ezra_profiles.project_workspace_deliverables(workspace_id,id) on delete restrict,
 foreign key(workspace_id,uploaded_by_kind,uploaded_by_id) references ezra_profiles.project_workspace_members(workspace_id,member_kind,member_id) on delete restrict
);
create index project_workspace_files_workspace on ezra_profiles.project_workspace_files(workspace_id,created_at);
create table ezra_profiles.project_workspace_activity (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references ezra_profiles.project_workspaces(id) on delete restrict,
 event text not null check(length(btrim(event)) between 1 and 100),
 actor_kind text not null check(actor_kind in ('student','sme','system')),
 actor_id text not null check(length(btrim(actor_id))>0),
 details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object'),
 created_at timestamptz not null default now()
);
create index project_workspace_activity_timeline on ezra_profiles.project_workspace_activity(workspace_id,id);

alter table ezra_profiles.project_workspaces enable row level security;
alter table ezra_profiles.project_workspace_members enable row level security;
alter table ezra_profiles.project_workspace_tasks enable row level security;
alter table ezra_profiles.project_workspace_task_updates enable row level security;
alter table ezra_profiles.project_workspace_messages enable row level security;
alter table ezra_profiles.project_workspace_deliverables enable row level security;
alter table ezra_profiles.project_workspace_files enable row level security;
alter table ezra_profiles.project_workspace_activity enable row level security;
revoke all on ezra_profiles.project_workspaces,ezra_profiles.project_workspace_members,
 ezra_profiles.project_workspace_tasks,ezra_profiles.project_workspace_task_updates,
 ezra_profiles.project_workspace_messages,ezra_profiles.project_workspace_deliverables,
 ezra_profiles.project_workspace_files,ezra_profiles.project_workspace_activity
 from public,anon,authenticated,ezra_checkout;

create function ezra_profiles.ensure_started_project_workspace(target uuid, legacy_backfill boolean default false) returns uuid
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; p ezra_profiles.sme_projects%rowtype;
 app ezra_profiles.project_applications%rowtype; owner_id uuid; supervisor uuid;
 supervisor_name text; approved_version integer; snapshot jsonb; made uuid; result uuid;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or i.status<>'started' or i.started_at is null then
  raise exception 'Started initiation required' using errcode='23514'; end if;
 select * into app from ezra_profiles.project_applications where id=target;
 select * into p from ezra_profiles.sme_projects where id=i.project_id;
 if app.status<>'selected' or app.project_id<>i.project_id or app.student_id<>i.student_id or
  p.company_id<>i.company_id then raise exception 'Workspace relationship invalid' using errcode='23514'; end if;
 select c.owner_account_id into owner_id from ezra_profiles.companies c where c.id=i.company_id;
 if owner_id is null then raise exception 'Workspace company unavailable' using errcode='23514'; end if;
 if legacy_backfill then
  select sh.supervisor_id,h.revision into supervisor,approved_version
   from ezra_profiles.project_supervisor_history sh
   join ezra_profiles.project_approval_history h on h.project_id=sh.project_id and h.revision=sh.revision
   where sh.project_id=i.project_id and h.decision='approved' and h.decided_at<=i.started_at
   order by h.decided_at desc limit 1;
  supervisor:=coalesce(supervisor,p.primary_supervisor_id);
  snapshot:=i.project_snapshot || jsonb_build_object('approved_revision',approved_version,
   'supervisor_id',supervisor,'snapshot_source','legacy_initiation_backfill');
 else
  supervisor:=p.primary_supervisor_id;
  select s.name into supervisor_name from ezra_profiles.supervisors s where s.id=supervisor;
  snapshot:=jsonb_build_object('title',p.title,'description',p.description,'category',p.category,
   'required_skills',p.required_skills,'objectives',p.objectives,'deliverables',p.deliverables,
   'duration_weeks',p.duration_weeks,'starts_on',p.starts_on,'ends_on',p.ends_on,
   'approved_revision',p.approved_revision,'supervisor_id',supervisor,
   'supervisor_name',supervisor_name,'snapshot_source','approved_project_at_start');
 end if;
 if supervisor is null or not exists(select 1 from ezra_profiles.supervisors s where s.id=supervisor and s.company_id=i.company_id)
 then raise exception 'Workspace supervisor unavailable' using errcode='23514'; end if;
 insert into ezra_profiles.project_workspaces(application_id,supervisor_id,project_snapshot,activated_at)
 values(target,supervisor,snapshot,i.started_at) on conflict(application_id) do nothing returning id into made;
 select w.id into result from ezra_profiles.project_workspaces w where w.application_id=target;
 if made is not null then
  insert into ezra_profiles.project_workspace_members(workspace_id,member_kind,student_id) values(result,'student',i.student_id);
  insert into ezra_profiles.project_workspace_members(workspace_id,member_kind,sme_account_id) values(result,'sme',owner_id);
  insert into ezra_profiles.project_workspace_members(workspace_id,member_kind,supervisor_id) values(result,'supervisor',supervisor);
  insert into ezra_profiles.project_workspace_activity(workspace_id,event,actor_kind,actor_id,details,created_at)
   values(result,'activated',case when legacy_backfill then 'system' else 'sme' end,
    case when legacy_backfill then 'migration' else i.started_by::text end,
    jsonb_build_object('application_id',target,'source',case when legacy_backfill then 'backfill' else 'project_start' end),i.started_at);
 end if;
 return result;
end $$;

create function ezra_profiles.activate_project_workspace_on_start() returns trigger
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if new.status='started' and old.status<>'started' then
  perform ezra_profiles.ensure_started_project_workspace(new.application_id,false);
 end if;
 return new;
end $$;
create trigger activate_project_workspace after update of status on ezra_profiles.project_initiations
 for each row execute function ezra_profiles.activate_project_workspace_on_start();

-- Historical starts, if any, gain a Workspace without changing initiation or application history.
select ezra_profiles.ensure_started_project_workspace(i.application_id,true)
from ezra_profiles.project_initiations i where i.status='started';

-- Keep the existing agreement, selection, ownership and project-state checks in the renamed function.
alter function ezra_profiles.start_project_initiation(uuid) rename to start_project_initiation_checked;
revoke all on function ezra_profiles.start_project_initiation_checked(uuid) from public,anon,authenticated,ezra_checkout;
create function ezra_profiles.start_project_initiation(target uuid) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,'sme') then
  raise exception 'SME initiation access denied' using errcode='42501'; end if;
 if i.status='started' then
  if not exists(select 1 from ezra_profiles.project_workspaces w where w.application_id=target) then
   raise exception 'Started Workspace unavailable' using errcode='23514'; end if;
  return;
 end if;
 perform ezra_profiles.start_project_initiation_checked(target);
end $$;
revoke all on function ezra_profiles.start_project_initiation(uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.start_project_initiation(uuid) to ezra_checkout;

create function ezra_profiles.project_workspace_actor(target uuid, kind text) returns boolean
 language sql stable security definer set search_path=ezra_profiles,pg_temp as $$
 select exists(select 1 from ezra_profiles.project_workspaces w
  join ezra_profiles.project_initiations i on i.application_id=w.application_id
  where w.id=target and i.status='started' and w.status='active' and
   ezra_profiles.initiation_actor(i.application_id,kind) and
   ((kind='student' and exists(select 1 from ezra_profiles.project_workspace_members m
     where m.workspace_id=w.id and m.member_kind='student' and m.student_id=i.student_id)) or
    (kind='sme' and exists(select 1 from ezra_profiles.project_workspace_members m
     where m.workspace_id=w.id and m.member_kind='sme'))))
 $$;
create function ezra_profiles.read_project_workspace(target uuid, kind text)
 returns table(id uuid,application_id uuid,project_id uuid,student_id uuid,company_id uuid,
  supervisor_id uuid,project_snapshot jsonb,status text,activated_at timestamptz)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if not ezra_profiles.project_workspace_actor(target,kind) then
  raise exception 'Workspace access denied' using errcode='42501'; end if;
 return query select w.id,w.application_id,i.project_id,i.student_id,i.company_id,
  w.supervisor_id,w.project_snapshot,w.status,w.activated_at
 from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id
 where w.id=target;
end $$;
create function ezra_profiles.list_project_workspaces(kind text)
 returns table(id uuid,application_id uuid,project_id uuid,student_id uuid,company_id uuid,
  supervisor_id uuid,project_snapshot jsonb,status text,activated_at timestamptz)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if kind not in ('student','sme') then raise exception 'Workspace access denied' using errcode='42501'; end if;
 return query select w.id,w.application_id,i.project_id,i.student_id,i.company_id,
  w.supervisor_id,w.project_snapshot,w.status,w.activated_at
 from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id
 where ((kind='student' and i.student_id::text=current_setting('ezra.project_student',true)) or
  (kind='sme' and exists(select 1 from ezra_profiles.companies c where c.id=i.company_id and
   c.owner_account_id::text=current_setting('app.sme_account_id',true))))
  and ezra_profiles.project_workspace_actor(w.id,kind)
 order by w.activated_at desc,w.id;
end $$;
revoke all on function ezra_profiles.ensure_started_project_workspace(uuid,boolean),
 ezra_profiles.activate_project_workspace_on_start(),ezra_profiles.project_workspace_actor(uuid,text),
 ezra_profiles.read_project_workspace(uuid,text),ezra_profiles.list_project_workspaces(text)
 from public,anon,authenticated,ezra_checkout;
grant execute on function ezra_profiles.read_project_workspace(uuid,text),
 ezra_profiles.list_project_workspaces(text) to ezra_checkout;
