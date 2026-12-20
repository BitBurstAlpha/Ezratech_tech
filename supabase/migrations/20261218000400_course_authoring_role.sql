-- Separate course authoring from the shared student checkout login.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='ezra_course_admin') then
  create role ezra_course_admin login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
 end if;
end $$;
grant usage on schema ezra_demo to ezra_course_admin;
grant select on ezra_demo.packages to ezra_course_admin;
grant select on ezra_demo.courses,ezra_demo.course_categories,ezra_demo.course_modules,ezra_demo.course_lessons,
 ezra_demo.course_assessments,ezra_demo.course_questions,ezra_demo.course_answer_options to ezra_course_admin;
grant insert,update on ezra_demo.courses to ezra_course_admin;
grant insert,update,delete on ezra_demo.course_categories,ezra_demo.course_modules,ezra_demo.course_lessons,
 ezra_demo.course_assessments,ezra_demo.course_questions,ezra_demo.course_answer_options to ezra_course_admin;
-- Baseline and Milestone 2 grants were column-scoped; remove every course write from checkout.
revoke insert,update on ezra_demo.courses from ezra_checkout;
revoke insert,update,delete on ezra_demo.course_categories,ezra_demo.course_modules,ezra_demo.course_lessons,
 ezra_demo.course_assessments,ezra_demo.course_questions,ezra_demo.course_answer_options from ezra_checkout;
-- Course reads remain available to existing assignment, progress and entitlement flows.
alter table ezra_demo.courses enable row level security;
create policy course_checkout_read on ezra_demo.courses for select to ezra_checkout using (true);
create policy course_author_read on ezra_demo.courses for select to ezra_course_admin using (true);
create policy course_author_insert on ezra_demo.courses for insert to ezra_course_admin with check (true);
create policy course_author_update on ezra_demo.courses for update to ezra_course_admin using (true) with check (true);
create policy category_course_author on ezra_demo.course_categories for all to ezra_course_admin using (true) with check (true);
create policy module_course_author on ezra_demo.course_modules for all to ezra_course_admin using (true) with check (true);
create policy lesson_course_author on ezra_demo.course_lessons for all to ezra_course_admin using (true) with check (true);
create policy assessment_course_author on ezra_demo.course_assessments for all to ezra_course_admin using (true) with check (true);
create policy question_course_author on ezra_demo.course_questions for all to ezra_course_admin using (true) with check (true);
create policy answer_course_author on ezra_demo.course_answer_options for all to ezra_course_admin using (true) with check (true);
