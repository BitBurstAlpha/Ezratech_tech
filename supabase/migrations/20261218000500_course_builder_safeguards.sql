-- Course Builder fields and stable-content safeguards.
alter table ezra_demo.course_modules add column description text not null default '';
alter table ezra_demo.course_lessons add column content_type text not null default 'article'
 check (content_type in ('article','video','external')),
 add column content_url text;
alter table ezra_demo.course_lessons add constraint lesson_content_url_check check
 (content_type='article' or (content_url is not null and content_url ~ '^https://'));
create function ezra_demo.guard_course_builder_identity() returns trigger language plpgsql as $$
begin
 if tg_table_name='courses' then
   if new.id<>old.id then raise exception 'Course IDs are stable'; end if;
 elsif tg_table_name='course_modules' then
   if tg_op='UPDATE' and (new.course_id<>old.course_id or new.id<>old.id) then raise exception 'Module IDs are stable'; end if;
 elsif tg_table_name='course_lessons' then
   if tg_op='UPDATE' and (new.course_id<>old.course_id or new.id<>old.id or new.module_id<>old.module_id) then raise exception 'Lesson IDs and modules are stable'; end if;
 end if;
 if tg_table_name in ('course_modules','course_lessons') and tg_op='DELETE' then
   if old.course_id in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python') or
      exists(select 1 from ezra_demo.course_assignments where course_id=old.course_id) or
      exists(select 1 from ezra_demo.optional_course_enrolments where course_id=old.course_id) or
      exists(select 1 from ezra_profiles.student_practice where course_id=old.course_id) then
     raise exception 'Existing learning or demo content must be preserved';
   end if;
 end if;
 return coalesce(new,old);
end $$;
create trigger course_id_stable before update on ezra_demo.courses for each row execute function ezra_demo.guard_course_builder_identity();
create trigger module_id_stable before update or delete on ezra_demo.course_modules for each row execute function ezra_demo.guard_course_builder_identity();
create trigger lesson_id_stable before update or delete on ezra_demo.course_lessons for each row execute function ezra_demo.guard_course_builder_identity();
-- The narrow author role can inspect learning references before destructive edits.
grant select on ezra_demo.course_assignments,ezra_demo.optional_course_enrolments,
 ezra_demo.course_lesson_progress,ezra_demo.course_assessment_attempts to ezra_course_admin;
grant usage on schema ezra_profiles to ezra_course_admin;
grant select on ezra_profiles.student_practice to ezra_course_admin;
create policy author_enrolment_read on ezra_demo.optional_course_enrolments for select to ezra_course_admin using (true);
create policy author_lesson_progress_read on ezra_demo.course_lesson_progress for select to ezra_course_admin using (true);
create policy author_attempt_read on ezra_demo.course_assessment_attempts for select to ezra_course_admin using (true);
create policy author_practice_read on ezra_profiles.student_practice for select to ezra_course_admin using (true);
