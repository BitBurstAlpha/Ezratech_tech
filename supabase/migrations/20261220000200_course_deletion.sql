-- Only the dedicated authoring role may delete unused courses.
grant delete on ezra_demo.courses to ezra_course_admin;
create policy course_author_delete on ezra_demo.courses for delete to ezra_course_admin using (true);
grant select on ezra_demo.course_progress,ezra_demo.orders,ezra_demo.purchases to ezra_course_admin;
