-- Delivery capability is separate from editorial publication status.
alter table ezra_demo.courses add column student_delivery text not null default 'unavailable'
 check(student_delivery in ('unavailable','legacy_demo'));
alter table ezra_demo.courses add constraint legacy_delivery_known_course check
 (student_delivery <> 'legacy_demo' or id in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python'));
update ezra_demo.courses set student_delivery='legacy_demo'
 where id in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python');
create function ezra_demo.course_student_ready(target text) returns boolean language sql stable as $$
 select coalesce((select publication_status='published' and student_delivery='legacy_demo'
   from ezra_demo.courses where id=target),false)
$$;
create function ezra_demo.course_publication_issues(target text) returns text[] language plpgsql stable as $$
declare c ezra_demo.courses%rowtype; issues text[]:='{}';
begin
 select * into c from ezra_demo.courses where id=target;
 if c.id is null then return array['Course not found.']; end if;
 if length(btrim(c.title)) not between 1 and 150 or length(btrim(c.description)) not between 1 and 1200 then
   issues:=array_append(issues,'Enter a title and description.'); end if;
 if c.category_id is null or not exists(select 1 from ezra_demo.course_categories k where k.id=c.category_id and not k.archived) then
   issues:=array_append(issues,'Choose an active category.'); end if;
 if not exists(select 1 from ezra_demo.course_modules where course_id=target) then
   issues:=array_append(issues,'Add at least one module.'); end if;
 if exists(select 1 from ezra_demo.course_modules m where m.course_id=target and
   not exists(select 1 from ezra_demo.course_lessons l where l.course_id=m.course_id and l.module_id=m.id)) then
   issues:=array_append(issues,'Each module needs at least one lesson.'); end if;
 if not exists(select 1 from ezra_demo.course_lessons where course_id=target) then
   issues:=array_append(issues,'Add at least one lesson.'); end if;
 if exists(select 1 from ezra_demo.course_lessons l where l.course_id=target and
   (l.content_type<>'article' or length(btrim(l.teaching))=0)) then
   issues:=array_append(issues,'Only article lessons with teaching content can be published until resource playback is available.'); end if;
 if c.assessment_required then
   if c.passing_percent is null or c.passing_percent not between 1 and 100 then
     issues:=array_append(issues,'Set a valid passing percentage.'); end if;
   if not exists(select 1 from ezra_demo.course_assessments where course_id=target) or
      not exists(select 1 from ezra_demo.course_questions where course_id=target) then
     issues:=array_append(issues,'Add an assessment and question.'); end if;
   if exists(select 1 from ezra_demo.course_questions q where q.course_id=target and
      ((select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id)<2 or
       (select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id and o.is_correct)<>1)) then
     issues:=array_append(issues,'Each question needs two options and exactly one correct answer.'); end if;
 end if;
 return issues;
end $$;
create or replace function ezra_demo.validate_course_publication(target text) returns void language plpgsql as $$
declare issues text[];
begin
 issues:=ezra_demo.course_publication_issues(target);
 if cardinality(issues)>0 then raise exception '%',array_to_string(issues,' '); end if;
end $$;
create or replace function ezra_demo.check_course_publication() returns trigger language plpgsql as $$
begin
 if new.publication_status='published' then perform ezra_demo.validate_course_publication(new.id); end if;
 return new;
end $$;
drop trigger course_publish_check on ezra_demo.courses;
create trigger course_publish_check after insert or update on ezra_demo.courses for each row execute function ezra_demo.check_course_publication();
create or replace function ezra_demo.check_optional_enrolment() returns trigger language plpgsql as $$
begin
 if not ezra_demo.course_student_ready(new.course_id) or not exists(
   select 1 from ezra_demo.courses c join ezra_demo.learning_plans p on p.user_id=new.user_id
   where c.id=new.course_id and p.assessment_complete and
    (c.package_id is null or exists(select 1 from ezra_demo.entitlements e where e.user_id=new.user_id and e.package_id=c.package_id and e.status='active'))
 ) then raise exception 'Course is not student-ready or student is ineligible'; end if;
 return new;
end $$;
grant execute on function ezra_demo.course_student_ready(text) to ezra_checkout,ezra_course_admin;
grant execute on function ezra_demo.course_publication_issues(text) to ezra_checkout,ezra_course_admin;
