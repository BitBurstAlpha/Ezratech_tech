-- Requirement 5 Milestone 10.2. Approved terms are deliberately absent until separately reviewed.
-- Historical confirmations remain untouched, but unversioned confirmations cannot satisfy start.
create table ezra_profiles.project_initiation_terms (
 document_key text not null check(document_key in
  ('student_project_participation','student_confidentiality','student_portfolio_permission','sme_project_agreement_confidentiality')),
 version text not null check(length(btrim(version)) between 1 and 80),
 title text not null check(length(btrim(title)) between 1 and 200),
 content text not null check(length(btrim(content)) > 0),
 approved_at timestamptz not null,
 approved_by text not null check(length(btrim(approved_by)) > 0),
 is_current boolean not null default false,
 primary key(document_key,version)
);
create unique index project_initiation_terms_current on ezra_profiles.project_initiation_terms(document_key) where is_current;
alter table ezra_profiles.project_initiation_terms enable row level security;
revoke all on ezra_profiles.project_initiation_terms from public,anon,authenticated;
-- No application-role table grants: approved text can only be installed by a reviewed migration.

create function ezra_profiles.read_project_initiation_terms(target uuid, kind text)
 returns table(document_key text,version text,title text,content text,approved_at timestamptz,accepted_at timestamptz)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if not ezra_profiles.initiation_actor(target,kind) then raise exception 'Initiation access denied' using errcode='42501'; end if;
 return query select t.document_key,t.version,t.title,t.content,t.approved_at,
  (select h.recorded_at from ezra_profiles.project_initiation_history h
   join ezra_profiles.project_initiations i on i.application_id=h.application_id
   where h.application_id=target and h.event='confirmed' and
    h.actor_type=case when t.document_key like 'student_%' then 'student' else 'sme' end and
    h.actor_id=case when t.document_key like 'student_%' then i.student_id::text else current_setting('app.sme_account_id',true) end and
    h.details->>'document_key'=t.document_key and h.details->>'version'=t.version
   order by h.id desc limit 1) as accepted_at
 from ezra_profiles.project_initiation_terms t where t.is_current and
  (kind='sme' or (kind='student' and t.document_key like 'student_%'))
 order by t.document_key;
end $$;

create or replace function ezra_profiles.confirm_project_initiation(target uuid, kind text, check_key text) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; actor text; doc_key text; doc_version text;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,kind) then raise exception 'Initiation access denied' using errcode='42501'; end if;
 if i.status<>'pending' then raise exception 'Project already started' using errcode='23514'; end if;
 if kind='student' and check_key in ('studentConfirmed','availabilityConfirmed','eligibilityAcknowledged','projectAgreementReviewed','ndaReviewed','portfolioPermissionReviewed','expectationsConfirmed') then
  actor:=i.student_id::text;
  doc_key:=case check_key when 'projectAgreementReviewed' then 'student_project_participation'
   when 'ndaReviewed' then 'student_confidentiality'
   when 'portfolioPermissionReviewed' then 'student_portfolio_permission' end;
 elsif kind='sme' and check_key in ('scope','supervisor','supervisionTime','dataAccess','communication','agreement') then
  actor:=current_setting('app.sme_account_id',true);
  if check_key='agreement' then doc_key:='sme_project_agreement_confidentiality'; end if;
 else raise exception 'Invalid initiation check' using errcode='23514'; end if;

 if doc_key is not null then
  select t.version into doc_version from ezra_profiles.project_initiation_terms t
   where t.document_key=doc_key and t.is_current and t.approved_at is not null and length(btrim(t.content))>0 for share;
  if doc_version is null then raise exception 'Approved agreement terms unavailable' using errcode='23514'; end if;
  if exists(select 1 from ezra_profiles.project_initiation_history h where h.application_id=target and
   h.actor_type=kind and h.actor_id=actor and h.event='confirmed' and
   h.details->>'key'=check_key and h.details->>'document_key'=doc_key and h.details->>'version'=doc_version) then return; end if;
 else
  if (kind='student' and i.student_checks->>check_key='true') or
     (kind='sme' and i.sme_checks->>check_key='true') then return; end if;
 end if;
 if kind='student' then
  update ezra_profiles.project_initiations set student_checks=jsonb_set(student_checks,array[check_key],'true'::jsonb) where application_id=target;
 else
  update ezra_profiles.project_initiations set sme_checks=jsonb_set(sme_checks,array[check_key],'true'::jsonb) where application_id=target;
 end if;
 insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event,details)
 values(target,kind,actor,'confirmed',
  case when doc_key is null then jsonb_build_object('key',check_key)
   else jsonb_build_object('key',check_key,'document_key',doc_key,'version',doc_version) end);
end $$;

-- Preserve the Milestone 10.1 project lock and state checks, then require current document versions.
create or replace function ezra_profiles.start_project_initiation(target uuid) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; project ezra_profiles.sme_projects%rowtype;
 actor uuid; k text; doc_key text; doc_version text; doc_kind text;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,'sme') then
  raise exception 'SME initiation access denied' using errcode='42501'; end if;
 if i.status<>'pending' then raise exception 'Invalid initiation transition' using errcode='23514'; end if;
 select * into project from ezra_profiles.sme_projects where id=i.project_id for update;
 if not found or project.company_id<>i.company_id or project.status<>'approved' or
  project.approved_revision is null or not project.published or
  project.availability_status not in ('open','applications_closed') then
  raise exception 'Project is unavailable for start' using errcode='23514', constraint='project_start_unavailable'; end if;
 foreach k in array array['studentConfirmed','availabilityConfirmed','eligibilityAcknowledged','projectAgreementReviewed','ndaReviewed','portfolioPermissionReviewed','expectationsConfirmed'] loop
  if i.student_checks->>k is distinct from 'true' then raise exception 'Student checks incomplete' using errcode='23514'; end if;
 end loop;
 foreach k in array array['scope','supervisor','supervisionTime','dataAccess','communication','agreement'] loop
  if i.sme_checks->>k is distinct from 'true' then raise exception 'SME checks incomplete' using errcode='23514'; end if;
 end loop;
 actor:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 foreach doc_key in array array['student_project_participation','student_confidentiality','student_portfolio_permission','sme_project_agreement_confidentiality'] loop
  doc_kind:=case when doc_key like 'student_%' then 'student' else 'sme' end;
  k:=case doc_key when 'student_project_participation' then 'projectAgreementReviewed'
   when 'student_confidentiality' then 'ndaReviewed'
   when 'student_portfolio_permission' then 'portfolioPermissionReviewed' else 'agreement' end;
  select t.version into doc_version from ezra_profiles.project_initiation_terms t
   where t.document_key=doc_key and t.is_current and t.approved_at is not null and length(btrim(t.content))>0 for share;
  if doc_version is null or not exists(select 1 from ezra_profiles.project_initiation_history h
   where h.application_id=target and h.event='confirmed' and h.actor_type=doc_kind and
    h.actor_id=case when doc_kind='student' then i.student_id::text else actor::text end and
    h.details->>'key'=k and h.details->>'document_key'=doc_key and h.details->>'version'=doc_version)
  then raise exception 'Approved agreement confirmations incomplete' using errcode='23514'; end if;
 end loop;
 update ezra_profiles.project_initiations set status='started',started_at=now(),started_by=actor where application_id=target;
 insert into ezra_profiles.project_initiation_history(application_id,actor_type,actor_id,event)
 values(target,'sme',actor::text,'started');
end $$;

revoke all on function ezra_profiles.read_project_initiation_terms(uuid,text),
 ezra_profiles.confirm_project_initiation(uuid,text,text),ezra_profiles.start_project_initiation(uuid)
 from public,anon,authenticated;
grant execute on function ezra_profiles.read_project_initiation_terms(uuid,text),
 ezra_profiles.confirm_project_initiation(uuid,text,text),ezra_profiles.start_project_initiation(uuid) to ezra_checkout;
