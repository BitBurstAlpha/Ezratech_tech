\set ON_ERROR_STOP on
begin;
insert into ezra_demo.learning_plans(user_id,assessment,assessment_dispute,assessment_complete) values('readiness-test/student','{}','{}',true);
set local role ezra_course_admin;
select 'demo_ready',count(*) from ezra_demo.courses where id in ('planning','communication','updates','preview-sql','preview-powerbi','preview-python') and ezra_demo.course_student_ready(id);
insert into ezra_demo.courses(id,title,description,scenario,question,minutes,category_id,level) values('readiness-test','Readiness Test','Complete article course','Scenario','Question',20,'technical','beginner');
select 'draft_ready',ezra_demo.course_student_ready('readiness-test');
insert into ezra_demo.course_modules(course_id,id,title,position) values('readiness-test','module-one','Module',0);
do $$ begin
 begin update ezra_demo.courses set publication_status='published' where id='readiness-test'; raise exception 'empty module published'; exception when raise_exception then if sqlerrm='empty module published' then raise; end if; end;
end $$;
do $$ begin
 begin insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching,content_type,content_url) values('readiness-test','module-one','invalid-url','Bad URL',0,10,'Video','video','https://'); raise exception 'invalid url accepted'; exception when check_violation then null; when raise_exception then if sqlerrm='invalid url accepted' then raise; end if; end;
end $$;
insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching,content_type,content_url) values('readiness-test','module-one','lesson-one','Video',0,10,'Video lesson','video','https://example.test/video');
update ezra_demo.courses set publication_status='published' where id='readiness-test';
do $$ begin if not ezra_demo.course_student_ready('readiness-test') then raise exception 'Supported video was not student-ready'; end if; end $$;
update ezra_demo.courses set publication_status='draft' where id='readiness-test';
update ezra_demo.course_lessons set content_type='article',content_url=null where course_id='readiness-test' and id='lesson-one';
update ezra_demo.courses set assessment_required=true,passing_percent=70 where id='readiness-test';
do $$ begin
 begin update ezra_demo.courses set publication_status='published' where id='readiness-test'; raise exception 'incomplete assessment published'; exception when raise_exception then if sqlerrm='incomplete assessment published' then raise; end if; end;
end $$;
insert into ezra_demo.course_assessments(course_id,title) values('readiness-test','Final quiz');
insert into ezra_demo.course_questions(course_id,id,prompt,position) values('readiness-test','question-one','Choose one',0);
insert into ezra_demo.course_answer_options(course_id,question_id,id,label,position,is_correct) values('readiness-test','question-one','answer-a','Correct',0,true),('readiness-test','question-one','answer-b','Incorrect',1,false);
update ezra_demo.courses set publication_status='published' where id='readiness-test';
select 'published_ready',publication_status,ezra_demo.course_student_ready(id) from ezra_demo.courses where id='readiness-test';
do $$ begin
 begin update ezra_demo.courses set student_delivery='legacy_demo' where id='readiness-test'; raise exception 'new course marked legacy'; exception when check_violation then null; when raise_exception then if sqlerrm='new course marked legacy' then raise; end if; end;
end $$;
set local role ezra_checkout;
select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user','readiness-test/student',true);
do $$ begin
 begin insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('readiness-test/student','readiness-test'); end;
end $$;
insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('readiness-test/student','preview-sql');
select 'demo_enrolment',count(*) from ezra_demo.optional_course_enrolments where user_id='readiness-test/student';
set local role ezra_course_admin;
update ezra_demo.courses set publication_status='archived' where id='preview-powerbi';
set local role ezra_checkout;
do $$ begin
 begin insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('readiness-test/student','preview-powerbi'); raise exception 'archived course enrolled'; exception when raise_exception then if sqlerrm='archived course enrolled' then raise; end if; end;
end $$;
rollback;
