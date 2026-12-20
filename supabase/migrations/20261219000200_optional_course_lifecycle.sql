-- Keep one enrolment row per student and course; removing it only changes visibility and access.
alter table ezra_demo.optional_course_enrolments
 add column active boolean not null default true,
 add column removed_at timestamptz,
 add constraint optional_enrolment_state check ((active and removed_at is null) or (not active and removed_at is not null));
grant update(active,removed_at) on ezra_demo.optional_course_enrolments to ezra_checkout;
create policy optional_owner_update on ezra_demo.optional_course_enrolments for update to ezra_checkout
 using (ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user())
 with check (ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create or replace function ezra_demo.check_optional_enrolment() returns trigger language plpgsql as $$
begin
 if new.user_id<>ezra_demo.directory_user() or ezra_demo.directory_actor()<>'student' then raise exception 'Student ownership required'; end if;
 if exists(select 1 from ezra_demo.course_assignments where user_id=new.user_id and course_id=new.course_id) then
   raise exception 'Assigned courses cannot be optional enrolments'; end if;
 if not new.active then return new; end if;
 if not ezra_demo.course_student_ready(new.course_id) or not exists(
   select 1 from ezra_demo.courses c join ezra_demo.learning_plans p on p.user_id=new.user_id
   where c.id=new.course_id and p.assessment_complete and
    (c.package_id is null or exists(select 1 from ezra_demo.entitlements e where e.user_id=new.user_id and e.package_id=c.package_id and e.status='active'))
 ) then raise exception 'Course is not student-ready or student is ineligible'; end if;
 return new;
end $$;
drop trigger optional_enrolment_check on ezra_demo.optional_course_enrolments;
create trigger optional_enrolment_check before insert or update on ezra_demo.optional_course_enrolments
 for each row execute function ezra_demo.check_optional_enrolment();

-- Inactive optional rows keep history, but grant no playback access.
drop policy module_student on ezra_demo.course_modules;
drop policy lesson_student on ezra_demo.course_lessons;
create policy module_student on ezra_demo.course_modules for select to ezra_checkout using
 (ezra_demo.directory_actor()='student' and ezra_demo.course_student_ready(course_id) and
  (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=course_id and oe.user_id=ezra_demo.directory_user() and oe.active)
   or exists(select 1 from ezra_demo.course_assignments a where a.course_id=course_id and a.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_profiles.student_practice p where p.course_id=course_id and p.student_id=ezra_demo.directory_user())));
create policy lesson_student on ezra_demo.course_lessons for select to ezra_checkout using
 (ezra_demo.directory_actor()='student' and ezra_demo.course_student_ready(course_id) and
  (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=course_id and oe.user_id=ezra_demo.directory_user() and oe.active)
   or exists(select 1 from ezra_demo.course_assignments a where a.course_id=course_id and a.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_profiles.student_practice p where p.course_id=course_id and p.student_id=ezra_demo.directory_user())));
-- Assessment attempts may only be written through the server-scoring function.
revoke insert on ezra_demo.course_assessment_attempts from ezra_checkout;
drop policy lessons_insert on ezra_demo.course_lesson_progress;
create policy lessons_insert on ezra_demo.course_lesson_progress for insert to ezra_checkout with check
 (ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user() and ezra_demo.course_student_ready(course_id) and
  exists(select 1 from ezra_demo.courses c where c.id=course_id and
   (c.package_id is null or exists(select 1 from ezra_demo.entitlements e where e.user_id=ezra_demo.directory_user() and e.package_id=c.package_id and e.status='active'))) and
  (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.user_id=ezra_demo.directory_user() and oe.course_id=course_id and oe.active)
   or exists(select 1 from ezra_demo.course_assignments a where a.user_id=ezra_demo.directory_user() and a.course_id=course_id)));

create or replace function ezra_demo.student_assessment_sheet(target text) returns jsonb
 language plpgsql stable security definer set search_path=pg_catalog,ezra_demo as $$
begin
 if ezra_demo.directory_actor()<>'student' or not ezra_demo.course_student_ready(target) or
    not (exists(select 1 from ezra_demo.optional_course_enrolments where course_id=target and user_id=ezra_demo.directory_user() and active)
      or exists(select 1 from ezra_demo.course_assignments where course_id=target and user_id=ezra_demo.directory_user()))
 then return null; end if;
 return (select jsonb_build_object('title',a.title,'maxAttempts',a.max_attempts,'questions',
   (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'options',
     (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'label',o.label) order by o.position),'[]'::jsonb)
      from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id)) order by q.position),'[]'::jsonb)
    from ezra_demo.course_questions q where q.course_id=target))
   from ezra_demo.course_assessments a where a.course_id=target);
end $$;
create or replace function ezra_demo.submit_course_assessment(target text, responses jsonb)
 returns table(score_percent integer, passed boolean) language plpgsql security definer
 set search_path=pg_catalog,ezra_demo as $$
declare student text; required_count integer; correct_count integer; passing integer; maximum integer;
begin
 student:=ezra_demo.directory_user();
 if ezra_demo.directory_actor()<>'student' or student='' or not ezra_demo.course_student_ready(target) then raise exception 'Course unavailable'; end if;
 perform 1 from ezra_demo.learning_plans where user_id=student and assessment_complete for update;
 if not found or not (exists(select 1 from ezra_demo.optional_course_enrolments where course_id=target and user_id=student and active)
   or exists(select 1 from ezra_demo.course_assignments where course_id=target and user_id=student)) then raise exception 'Course access required'; end if;
 if not (select assessment_required from ezra_demo.courses where id=target) then raise exception 'No assessment required'; end if;
 if exists(select 1 from ezra_demo.course_lessons l where l.course_id=target and not exists
   (select 1 from ezra_demo.course_lesson_progress p where p.user_id=student and p.course_id=target and p.lesson_id=l.id))
 then raise exception 'Complete lessons before the assessment'; end if;
 select a.max_attempts,c.passing_percent into maximum,passing from ezra_demo.course_assessments a
 join ezra_demo.courses c on c.id=a.course_id where a.course_id=target;
 select t.score_percent,t.passed into score_percent,passed from ezra_demo.course_assessment_attempts t
 where t.user_id=student and t.course_id=target and t.passed order by t.submitted_at desc limit 1;
 if found then return next; return; end if;
 if maximum is not null and (select count(*) from ezra_demo.course_assessment_attempts where user_id=student and course_id=target)>=maximum then raise exception 'Assessment attempt limit reached'; end if;
 if jsonb_typeof(responses)<>'object' then raise exception 'Invalid answers'; end if;
 select count(*) into required_count from ezra_demo.course_questions where course_id=target;
 if (select count(*) from jsonb_object_keys(responses))<>required_count or
    exists(select 1 from ezra_demo.course_questions q where q.course_id=target and
      not exists(select 1 from ezra_demo.course_answer_options o where o.course_id=target and o.question_id=q.id and o.id=responses->>q.id))
 then raise exception 'Answer every question with a valid option'; end if;
 select count(*) into correct_count from ezra_demo.course_questions q join ezra_demo.course_answer_options o
   on o.course_id=q.course_id and o.question_id=q.id and o.id=responses->>q.id and o.is_correct where q.course_id=target;
 score_percent:=round(100.0*correct_count/required_count)::integer;
 passed:=score_percent>=passing;
 insert into ezra_demo.course_assessment_attempts(user_id,course_id,score_percent,passed) values(student,target,score_percent,passed);
 return next;
end $$;
revoke all on function ezra_demo.student_assessment_sheet(text) from public,anon,authenticated;
revoke all on function ezra_demo.submit_course_assessment(text,jsonb) from public,anon,authenticated;
grant execute on function ezra_demo.student_assessment_sheet(text) to ezra_checkout;
grant execute on function ezra_demo.submit_course_assessment(text,jsonb) to ezra_checkout;
