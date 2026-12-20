-- Relational courses become student-ready only when their published content is playable.
create or replace function ezra_demo.course_publication_issues(target text) returns text[] language plpgsql stable as $$
declare c ezra_demo.courses%rowtype; issues text[]:='{}';
begin
 select * into c from ezra_demo.courses where id=target;
 if c.id is null then return array['Course not found.']; end if;
 if length(btrim(c.title)) not between 1 and 150 or length(btrim(c.description)) not between 1 and 1200 then issues:=array_append(issues,'Enter a title and description.'); end if;
 if c.category_id is null or not exists(select 1 from ezra_demo.course_categories k where k.id=c.category_id and not k.archived) then issues:=array_append(issues,'Choose an active category.'); end if;
 if not exists(select 1 from ezra_demo.course_modules where course_id=target) then issues:=array_append(issues,'Add at least one module.'); end if;
 if exists(select 1 from ezra_demo.course_modules m where m.course_id=target and not exists(select 1 from ezra_demo.course_lessons l where l.course_id=m.course_id and l.module_id=m.id)) then issues:=array_append(issues,'Each module needs at least one lesson.'); end if;
 if not exists(select 1 from ezra_demo.course_lessons where course_id=target) then issues:=array_append(issues,'Add at least one lesson.'); end if;
 if exists(select 1 from ezra_demo.course_lessons l where l.course_id=target and
  (length(btrim(l.teaching))=0 or (l.content_type<>'article' and (l.content_url is null or l.content_url !~ '^https://[^/[:space:]]+(/.*)?$'))))
 then issues:=array_append(issues,'Each lesson needs teaching content and supported resource URLs must use HTTPS.'); end if;
 if c.assessment_required then
  if c.passing_percent is null or c.passing_percent not between 1 and 100 then issues:=array_append(issues,'Set a valid passing percentage.'); end if;
  if not exists(select 1 from ezra_demo.course_assessments where course_id=target) or not exists(select 1 from ezra_demo.course_questions where course_id=target) then issues:=array_append(issues,'Add an assessment and question.'); end if;
  if exists(select 1 from ezra_demo.course_questions q where q.course_id=target and
   ((select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id)<2 or
    (select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id and o.is_correct)<>1))
  then issues:=array_append(issues,'Each question needs two options and exactly one correct answer.'); end if;
 end if;
 return issues;
end $$;
alter function ezra_demo.course_publication_issues(text) security definer;
alter function ezra_demo.course_publication_issues(text) set search_path=pg_catalog,ezra_demo;
alter table ezra_demo.courses drop constraint legacy_delivery_known_course;
alter table ezra_demo.courses drop constraint courses_student_delivery_check;
alter table ezra_demo.courses add constraint courses_student_delivery_check check (student_delivery in ('unavailable','legacy_demo','relational'));
alter table ezra_demo.courses add constraint course_delivery_known check
 (student_delivery <> 'legacy_demo' or id in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python'));
create or replace function ezra_demo.course_student_ready(target text) returns boolean language sql stable as $$
 select coalesce((select c.publication_status='published' and
   (c.student_delivery='legacy_demo' or
    (c.student_delivery='relational' and cardinality(ezra_demo.course_publication_issues(c.id))=0))
   from ezra_demo.courses c where c.id=target),false)
$$;
create or replace function ezra_demo.check_course_publication() returns trigger language plpgsql as $$
begin
 if new.publication_status='published' then
   perform ezra_demo.validate_course_publication(new.id);
   if new.student_delivery='unavailable' and new.id not in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python') then
     new.student_delivery:='relational';
   end if;
 end if;
 return new;
end $$;
drop trigger course_publish_check on ezra_demo.courses;
create trigger course_publish_check before insert or update on ezra_demo.courses
 for each row execute function ezra_demo.check_course_publication();
update ezra_demo.courses set student_delivery='relational'
 where publication_status='published' and student_delivery='unavailable'
 and id not in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python')
 and cardinality(ezra_demo.course_publication_issues(id))=0;

-- Archived and draft material cannot be read through the old student policies.
drop policy module_student on ezra_demo.course_modules;
drop policy lesson_student on ezra_demo.course_lessons;
create policy module_student on ezra_demo.course_modules for select to ezra_checkout using
 (ezra_demo.directory_actor()='student' and ezra_demo.course_student_ready(course_id) and
  (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=course_id and oe.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_demo.course_assignments a where a.course_id=course_id and a.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_profiles.student_practice p where p.course_id=course_id and p.student_id=ezra_demo.directory_user())));
create policy lesson_student on ezra_demo.course_lessons for select to ezra_checkout using
 (ezra_demo.directory_actor()='student' and ezra_demo.course_student_ready(course_id) and
  (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=course_id and oe.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_demo.course_assignments a where a.course_id=course_id and a.user_id=ezra_demo.directory_user())
   or exists(select 1 from ezra_profiles.student_practice p where p.course_id=course_id and p.student_id=ezra_demo.directory_user())));

-- A signed-in student can inspect the published outline before enrolling, without lesson content.
create function ezra_demo.student_course_outline(target text) returns jsonb
 language plpgsql stable security definer set search_path=pg_catalog,ezra_demo as $$
begin
 if ezra_demo.directory_actor()<>'student' or not ezra_demo.course_student_ready(target) then return null; end if;
 return (select jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'description',m.description,'position',m.position,
   'lessons',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'minutes',l.minutes,'position',l.position) order by l.position),'[]'::jsonb)
    from ezra_demo.course_lessons l where l.course_id=m.course_id and l.module_id=m.id)) order by m.position)
   from ezra_demo.course_modules m where m.course_id=target);
end $$;
revoke all on function ezra_demo.student_course_outline(text) from public,anon,authenticated;
grant execute on function ezra_demo.student_course_outline(text) to ezra_checkout;

create function ezra_demo.student_assessment_sheet(target text) returns jsonb
 language plpgsql stable security definer set search_path=pg_catalog,ezra_demo as $$
begin
 if ezra_demo.directory_actor()<>'student' or not ezra_demo.course_student_ready(target) or
    not (exists(select 1 from ezra_demo.optional_course_enrolments where course_id=target and user_id=ezra_demo.directory_user())
      or exists(select 1 from ezra_demo.course_assignments where course_id=target and user_id=ezra_demo.directory_user()))
 then return null; end if;
 return (select jsonb_build_object('title',a.title,'maxAttempts',a.max_attempts,'questions',
   (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'options',
     (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'label',o.label) order by o.position),'[]'::jsonb)
      from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id)) order by q.position),'[]'::jsonb)
    from ezra_demo.course_questions q where q.course_id=target))
   from ezra_demo.course_assessments a where a.course_id=target);
end $$;
revoke all on function ezra_demo.student_assessment_sheet(text) from public,anon,authenticated;
grant execute on function ezra_demo.student_assessment_sheet(text) to ezra_checkout;

create function ezra_demo.submit_course_assessment(target text, responses jsonb)
 returns table(score_percent integer, passed boolean) language plpgsql security definer
 set search_path=pg_catalog,ezra_demo as $$
declare student text; required_count integer; correct_count integer; passing integer; maximum integer;
begin
 student:=ezra_demo.directory_user();
 if ezra_demo.directory_actor()<>'student' or student='' or not ezra_demo.course_student_ready(target) then raise exception 'Course unavailable'; end if;
 perform 1 from ezra_demo.learning_plans where user_id=student and assessment_complete for update;
 if not found or not (exists(select 1 from ezra_demo.optional_course_enrolments where course_id=target and user_id=student)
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
revoke all on function ezra_demo.submit_course_assessment(text,jsonb) from public,anon,authenticated;
grant execute on function ezra_demo.submit_course_assessment(text,jsonb) to ezra_checkout;

-- Published content is stable once a relational learner has a record.
create function ezra_demo.guard_enrolled_relational_content() returns trigger language plpgsql as $$
declare target text;
begin
 target:=coalesce(new.course_id,old.course_id);
 if exists(select 1 from ezra_demo.courses c where c.id=target and c.student_delivery='relational') and
   (exists(select 1 from ezra_demo.optional_course_enrolments where course_id=target) or
    exists(select 1 from ezra_demo.course_assignments where course_id=target) or
    exists(select 1 from ezra_demo.course_lesson_progress where course_id=target) or
    exists(select 1 from ezra_demo.course_assessment_attempts where course_id=target))
 then raise exception 'Course content is locked after student enrolment'; end if;
 return coalesce(new,old);
end $$;
create trigger enrolled_modules before insert or update or delete on ezra_demo.course_modules for each row execute function ezra_demo.guard_enrolled_relational_content();
create trigger enrolled_lessons before insert or update or delete on ezra_demo.course_lessons for each row execute function ezra_demo.guard_enrolled_relational_content();
create trigger enrolled_assessments before insert or update or delete on ezra_demo.course_assessments for each row execute function ezra_demo.guard_enrolled_relational_content();
create trigger enrolled_questions before insert or update or delete on ezra_demo.course_questions for each row execute function ezra_demo.guard_enrolled_relational_content();
create trigger enrolled_options before insert or update or delete on ezra_demo.course_answer_options for each row execute function ezra_demo.guard_enrolled_relational_content();
