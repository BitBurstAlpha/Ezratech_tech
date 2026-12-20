\set ON_ERROR_STOP on
begin;
insert into ezra_demo.learning_plans(user_id,assessment,assessment_dispute,assessment_complete) values
 ('m7-one/student','{}','{}',true),('m7-two/student','{}','{}',true);
set local role ezra_course_admin;
insert into ezra_demo.courses(id,title,description,scenario,question,minutes,category_id,level) values
 ('m7-optional','Milestone Seven','Optional test course','Scenario','Question',20,'technical','beginner'),
 ('m7-draft','Draft course','Unavailable course','Scenario','Question',20,'technical','beginner');
insert into ezra_demo.course_modules(course_id,id,title,position) values('m7-optional','module','Module',0);
insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching) values('m7-optional','module','lesson','Lesson',0,10,'Teaching');
insert into ezra_demo.course_assessments(course_id,title,max_attempts) values('m7-optional','Quiz',3);
insert into ezra_demo.course_questions(course_id,id,prompt,position) values('m7-optional','question','Choose',0);
insert into ezra_demo.course_answer_options(course_id,question_id,id,label,position,is_correct) values
 ('m7-optional','question','right','Right',0,true),('m7-optional','question','wrong','Wrong',1,false);
update ezra_demo.courses set assessment_required=true,passing_percent=70,publication_status='published' where id='m7-optional';
set local role ezra_checkout;
select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user','m7-one/student',true);
insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('m7-one/student','m7-optional');
insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('m7-one/student','m7-optional')
 on conflict(user_id,course_id) do update set active=true,removed_at=null;
do $$ begin if (select count(*) from ezra_demo.optional_course_enrolments where user_id='m7-one/student' and course_id='m7-optional')<>1 then raise exception 'Duplicate enrolment row'; end if; end $$;
insert into ezra_demo.course_lesson_progress(user_id,course_id,lesson_id) values('m7-one/student','m7-optional','lesson');
do $$ declare scored record; begin
 select * into scored from ezra_demo.submit_course_assessment('m7-optional','{"question":"wrong"}'::jsonb);
 if scored.score_percent<>0 or scored.passed then raise exception 'Assessment score incorrect'; end if;
end $$;
update ezra_demo.optional_course_enrolments set active=false,removed_at=now() where user_id='m7-one/student' and course_id='m7-optional';
do $$ begin
 if exists(select 1 from ezra_demo.optional_course_enrolments where user_id='m7-one/student' and course_id='m7-optional' and active) then raise exception 'Removal failed'; end if;
 if (select count(*) from ezra_demo.course_lesson_progress where user_id='m7-one/student' and course_id='m7-optional')<>1 then raise exception 'Lesson progress lost'; end if;
 if (select count(*) from ezra_demo.course_assessment_attempts where user_id='m7-one/student' and course_id='m7-optional')<>1 then raise exception 'Assessment history lost'; end if;
 if ezra_demo.student_assessment_sheet('m7-optional') is not null then raise exception 'Inactive assessment accessible'; end if;
 if exists(select 1 from ezra_demo.course_lessons where course_id='m7-optional') then raise exception 'Inactive lesson accessible'; end if;
 begin perform * from ezra_demo.submit_course_assessment('m7-optional','{"question":"right"}'::jsonb);raise exception 'Inactive submission accepted';
 exception when raise_exception then if sqlerrm='Inactive submission accepted' then raise; end if; end;
 begin insert into ezra_demo.course_lesson_progress(user_id,course_id,lesson_id) values('m7-one/student','m7-optional','lesson') on conflict do nothing;raise exception 'Inactive progress accepted';
 exception when insufficient_privilege then null; when raise_exception then if sqlerrm='Inactive progress accepted' then raise; end if; end;
 begin insert into ezra_demo.course_assessment_attempts(user_id,course_id,score_percent,passed) values('m7-one/student','m7-optional',100,true);raise exception 'Forged assessment accepted';
 exception when insufficient_privilege then null; when raise_exception then if sqlerrm='Forged assessment accepted' then raise; end if; end;
end $$;
select set_config('ezra.directory_user','m7-two/student',true);
do $$ begin
 update ezra_demo.optional_course_enrolments set active=true,removed_at=null where user_id='m7-one/student' and course_id='m7-optional';
 if found then raise exception 'Cross-account update accepted'; end if;
end $$;
select set_config('ezra.directory_user','m7-one/student',true);
insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('m7-one/student','m7-optional')
 on conflict(user_id,course_id) do update set active=true,removed_at=null;
do $$ begin
 if (select count(*) from ezra_demo.optional_course_enrolments where user_id='m7-one/student' and course_id='m7-optional' and active)<>1 then raise exception 'Re-enrolment failed'; end if;
 if (select count(*) from ezra_demo.course_lesson_progress where user_id='m7-one/student' and course_id='m7-optional')<>1 then raise exception 'Re-enrolment lost progress'; end if;
 if (select count(*) from ezra_demo.course_assessment_attempts where user_id='m7-one/student' and course_id='m7-optional')<>1 then raise exception 'Re-enrolment lost attempts'; end if;
end $$;
do $$ begin
 begin insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('m7-one/student','m7-draft');raise exception 'Draft enrolment accepted';
 exception when raise_exception then if sqlerrm='Draft enrolment accepted' then raise; end if; end;
end $$;
set local role ezra_course_admin;
update ezra_demo.courses set publication_status='archived' where id='m7-optional';
set local role ezra_checkout;
update ezra_demo.optional_course_enrolments set active=false,removed_at=now() where user_id='m7-one/student' and course_id='m7-optional';
do $$ begin
 begin update ezra_demo.optional_course_enrolments set active=true,removed_at=null where user_id='m7-one/student' and course_id='m7-optional';raise exception 'Archived re-enrolment accepted';
 exception when raise_exception then if sqlerrm='Archived re-enrolment accepted' then raise; end if; end;
end $$;
set local role ezra_course_admin;
update ezra_demo.courses set publication_status='published' where id='m7-optional';
set local role ezra_checkout;
insert into ezra_demo.optional_course_enrolments(user_id,course_id) values('m7-one/student','m7-optional')
 on conflict(user_id,course_id) do update set active=true,removed_at=null;
reset role;
insert into ezra_demo.course_assignments(user_id,course_id) values('m7-one/student','m7-optional');
set local role ezra_checkout;
do $$ begin
 begin update ezra_demo.optional_course_enrolments set active=false,removed_at=now() where user_id='m7-one/student' and course_id='m7-optional';raise exception 'Assigned course removed';
 exception when raise_exception then if sqlerrm='Assigned course removed' then raise; end if; end;
end $$;
rollback;
