-- Requirement 5 Milestone 7: curated application reads. Existing application tables and transitions are reused.
create function ezra_profiles.student_project_applications()
 returns table(id uuid, project_id uuid, project_title text, company_name text,
  applied_at timestamptz, status text, reviewed_at timestamptz, feedback text, history jsonb)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
declare student uuid;
begin
 student:=nullif(current_setting('ezra.project_student',true),'')::uuid;
 if current_setting('ezra.directory_actor',true)<>'student' or student is null or
  not exists(select 1 from ezra_profiles.student_accounts a where a.id=student and (to_jsonb(a)->>'deactivated_at') is null)
 then raise exception 'Student access required' using errcode='42501'; end if;
 return query select a.id,a.project_id,p.title,c.name,a.applied_at,a.status,a.reviewed_at,
  case when a.status in ('selected','rejected') then a.decision_details else null end,
  coalesce((select jsonb_agg(jsonb_build_object('status',h.next_status,'at',h.changed_at,'details',
    case when h.next_status in ('selected','rejected') then h.details else null end) order by h.changed_at,h.id)
    from ezra_profiles.project_application_history h where h.application_id=a.id),'[]'::jsonb)
 from ezra_profiles.project_applications a
 join ezra_profiles.sme_projects p on p.id=a.project_id
 join ezra_profiles.companies c on c.id=p.company_id
 where a.student_id=student order by a.applied_at desc,a.id desc;
end $$;
revoke all on function ezra_profiles.student_project_applications() from public,anon,authenticated;
grant execute on function ezra_profiles.student_project_applications() to ezra_checkout;

create function ezra_profiles.sme_project_applicants(target uuid)
 returns table(id uuid, project_id uuid, student_id uuid, student_name text, career_goal text,
  skills jsonb, applied_at timestamptz, status text, reviewed_at timestamptz,
  decision_details text, history jsonb)
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
declare account uuid;
begin
 account:=nullif(current_setting('app.sme_account_id',true),'')::uuid;
 if account is null or not exists(select 1 from ezra_profiles.sme_projects p
  join ezra_profiles.companies c on c.id=p.company_id where p.id=target and c.owner_account_id=account)
 then raise exception 'SME project access denied' using errcode='42501'; end if;
 return query select a.id,a.project_id,a.student_id,
  coalesce(nullif(sp.profile->'sections'->'Overview'->0->>'Full name',''), 'Student applicant'),
  coalesce(sp.profile->'sections'->'Career Goals'->0->>'Target role',''),
  coalesce((select jsonb_agg(item->>'Skill name') from jsonb_array_elements(
    case when jsonb_typeof(sp.profile->'sections'->'Skills')='array' then sp.profile->'sections'->'Skills' else '[]'::jsonb end) item
    where nullif(item->>'Skill name','') is not null),'[]'::jsonb),
  a.applied_at,a.status,a.reviewed_at,a.decision_details,
  coalesce((select jsonb_agg(jsonb_build_object('status',h.next_status,'at',h.changed_at,'details',h.details)
    order by h.changed_at,h.id) from ezra_profiles.project_application_history h where h.application_id=a.id),'[]'::jsonb)
 from ezra_profiles.project_applications a
 left join ezra_profiles.student_profiles sp on sp.user_id=a.student_id::text||'/student'
 where a.project_id=target order by a.applied_at desc,a.id desc;
end $$;
revoke all on function ezra_profiles.sme_project_applicants(uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.sme_project_applicants(uuid) to ezra_checkout;
