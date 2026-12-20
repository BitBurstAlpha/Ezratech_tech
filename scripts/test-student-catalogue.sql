\set ON_ERROR_STOP on
begin;
set local role ezra_checkout;
select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user','catalogue-test/student',true);
do $$ declare available integer; begin
 select count(*) into available from ezra_demo.courses c join ezra_demo.course_categories k on k.id=c.category_id and not k.archived where ezra_demo.course_student_ready(c.id);
 if available<6 then raise exception 'Expected six compatible demo courses, found %',available; end if;
 if ezra_demo.student_course_outline('planning') is null then raise exception 'Demo course outline unavailable'; end if;
 if exists(select 1 from ezra_demo.courses where publication_status<>'published' and ezra_demo.course_student_ready(id)) then raise exception 'Non-published course exposed'; end if;
end $$;
rollback;
