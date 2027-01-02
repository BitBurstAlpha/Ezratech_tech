-- Requirement 5 Milestone 6: curated student reads of the live approved project only.
-- This is forward-only because the deployment state of the preceding migration is unknown.
create function ezra_profiles.student_marketplace_projects(
 search_text text default '', category_filter text default '', skill_filter text default '',
 page_offset integer default 0, page_size integer default 12, target uuid default null
) returns table(
 id uuid, title text, description text, category text, required_skills text[], objectives text[],
 deliverables text[], duration_weeks integer, starts_on date, ends_on date,
 application_deadline date, capacity integer, available_places integer,
 company_name text, supervisor_name text, supervisor_job_title text, total_count bigint
) language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
begin
 if current_setting('ezra.directory_actor',true)<>'student' or
  nullif(current_setting('ezra.project_student',true),'') is null or
  not exists(select 1 from ezra_profiles.student_accounts a
    where a.id::text=current_setting('ezra.project_student',true) and (to_jsonb(a)->>'deactivated_at') is null)
 then raise exception 'Student access required' using errcode='42501'; end if;
 if page_offset<0 or page_size<1 or page_size>24 then raise exception 'Invalid page' using errcode='23514'; end if;
 return query
 with visible as (
  select p.id,p.title,p.description,p.category,p.required_skills,p.objectives,p.deliverables,
   p.duration_weeks,p.starts_on,p.ends_on,p.application_deadline,p.capacity,
   (p.capacity-(select count(*)::integer from ezra_profiles.project_applications a
     where a.project_id=p.id and a.status='selected')) as available_places,
   c.name as company_name,s.name as supervisor_name,s.job_title as supervisor_job_title
  from ezra_profiles.sme_projects p
  join ezra_profiles.companies c on c.id=p.company_id
  left join ezra_profiles.supervisors s on s.id=p.primary_supervisor_id
  where p.status='approved' and p.approved_revision is not null and p.published
   and p.availability_status='open' and (p.application_deadline is null or p.application_deadline>=current_date)
   and p.capacity>(select count(*) from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected')
   and (target is null or p.id=target)
   and (coalesce(search_text,'')='' or p.title ilike '%'||search_text||'%' or p.description ilike '%'||search_text||'%')
   and (coalesce(category_filter,'')='' or p.category=category_filter)
   and (coalesce(skill_filter,'')='' or skill_filter=any(p.required_skills))
 )
 select v.*,count(*) over() as total_count from visible v order by v.title,v.id limit page_size offset page_offset;
end $$;
revoke all on function ezra_profiles.student_marketplace_projects(text,text,text,integer,integer,uuid) from public,anon,authenticated;
grant execute on function ezra_profiles.student_marketplace_projects(text,text,text,integer,integer,uuid) to ezra_checkout;

create function ezra_profiles.student_marketplace_facets() returns jsonb
 language plpgsql stable security definer set search_path=ezra_profiles,pg_temp as $$
declare result jsonb;
begin
 if current_setting('ezra.directory_actor',true)<>'student' or
  not exists(select 1 from ezra_profiles.student_accounts a
    where a.id::text=current_setting('ezra.project_student',true) and (to_jsonb(a)->>'deactivated_at') is null)
 then raise exception 'Student access required' using errcode='42501'; end if;
 with visible as (
  select p.category,p.required_skills from ezra_profiles.sme_projects p
  where p.status='approved' and p.approved_revision is not null and p.published and p.availability_status='open'
   and (p.application_deadline is null or p.application_deadline>=current_date)
   and p.capacity>(select count(*) from ezra_profiles.project_applications a where a.project_id=p.id and a.status='selected')
 )
 select jsonb_build_object(
  'categories',coalesce((select jsonb_agg(category order by category) from (select distinct category from visible where category<>'') x),'[]'::jsonb),
  'skills',coalesce((select jsonb_agg(skill order by skill) from (select distinct unnest(required_skills) as skill from visible) x where skill<>'') ,'[]'::jsonb)
 ) into result;
 return result;
end $$;
revoke all on function ezra_profiles.student_marketplace_facets() from public,anon,authenticated;
grant execute on function ezra_profiles.student_marketplace_facets() to ezra_checkout;
