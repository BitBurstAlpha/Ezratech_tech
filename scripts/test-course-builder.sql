\set ON_ERROR_STOP on
begin;
set local role ezra_course_admin;
insert into ezra_demo.courses(id,title,description,scenario,question,minutes,category_id,level) values('builder-test','Builder Test','Draft description','Scenario','Question',30,'technical','beginner');
do $$ begin
 begin update ezra_demo.courses set publication_status='published' where id='builder-test'; raise exception 'invalid publish accepted'; exception when raise_exception then if sqlerrm='invalid publish accepted' then raise; end if; end;
end $$;
insert into ezra_demo.course_modules(course_id,id,title,description,position) values('builder-test','module-a','Module A','Description A',0),('builder-test','module-b','Module B','Description B',1);
insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching,content_type) values('builder-test','module-a','lesson-a','Lesson A',0,10,'Playable article','article'),('builder-test','module-a','lesson-b','Lesson B',1,10,'Second article','article');
insert into ezra_demo.course_lessons(course_id,module_id,id,title,position,minutes,teaching,content_type) values('builder-test','module-b','lesson-c','Lesson C',0,10,'Third article','article');
update ezra_demo.course_modules set position=1000 where course_id='builder-test' and id='module-a';
update ezra_demo.course_modules set position=0 where course_id='builder-test' and id='module-b';
update ezra_demo.course_modules set position=1 where course_id='builder-test' and id='module-a';
update ezra_demo.course_lessons set position=1000 where course_id='builder-test' and id='lesson-a';
update ezra_demo.course_lessons set position=0 where course_id='builder-test' and id='lesson-b';
update ezra_demo.course_lessons set position=1 where course_id='builder-test' and id='lesson-a';
select 'ordered_modules',string_agg(id,',' order by position) from ezra_demo.course_modules where course_id='builder-test';
select 'ordered_lessons',string_agg(id,',' order by position) from ezra_demo.course_lessons where course_id='builder-test';
update ezra_demo.courses set assessment_required=true,passing_percent=70 where id='builder-test';
do $$ begin
 begin update ezra_demo.courses set publication_status='published' where id='builder-test'; raise exception 'invalid assessment accepted'; exception when raise_exception then if sqlerrm='invalid assessment accepted' then raise; end if; end;
end $$;
insert into ezra_demo.course_assessments(course_id,title) values('builder-test','Final assessment');
insert into ezra_demo.course_questions(course_id,id,prompt,position) values('builder-test','question-a','Choose the correct answer',0);
insert into ezra_demo.course_answer_options(course_id,question_id,id,label,position,is_correct) values('builder-test','question-a','option-a','Correct',0,true),('builder-test','question-a','option-b','Incorrect',1,false);
update ezra_demo.courses set publication_status='published' where id='builder-test';
select 'published',publication_status from ezra_demo.courses where id='builder-test';
update ezra_demo.courses set publication_status='draft' where id='builder-test';
delete from ezra_demo.course_lessons where course_id='builder-test' and id='lesson-c';
delete from ezra_demo.course_modules where course_id='builder-test' and id='module-b';
select 'remaining_modules',count(*) from ezra_demo.course_modules where course_id='builder-test';
do $$ begin
 begin delete from ezra_demo.course_lessons where course_id='planning' and id='brief'; raise exception 'demo lesson deleted'; exception when raise_exception then if sqlerrm='demo lesson deleted' then raise; end if; end;
end $$;
rollback;
