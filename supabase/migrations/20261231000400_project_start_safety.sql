-- Requirement 5 Milestone 10.1. Replace only the start function; preserve all initiation rows and history.
-- Locking the project row serializes start with suspension, archiving and publication changes.
create or replace function ezra_profiles.start_project_initiation(target uuid) returns void
 language plpgsql security definer set search_path=ezra_profiles,pg_temp as $$
declare i ezra_profiles.project_initiations%rowtype; project ezra_profiles.sme_projects%rowtype; actor uuid; k text;
begin
 select * into i from ezra_profiles.project_initiations where application_id=target for update;
 if not found or not ezra_profiles.initiation_actor(target,'sme') then
  raise exception 'SME initiation access denied' using errcode='42501';
 end if;
 if i.status<>'pending' then raise exception 'Invalid initiation transition' using errcode='23514'; end if;

 select * into project from ezra_profiles.sme_projects where id=i.project_id for update;
 if not found or project.company_id<>i.company_id or project.status<>'approved' or
  project.approved_revision is null or not project.published or
  project.availability_status not in ('open','applications_closed') then
  raise exception 'Project is unavailable for start' using errcode='23514', constraint='project_start_unavailable';
 end if;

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

revoke all on function ezra_profiles.start_project_initiation(uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.start_project_initiation(uuid) to ezra_checkout;
