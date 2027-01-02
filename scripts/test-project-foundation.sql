\set ON_ERROR_STOP on
begin;
insert into ezra_profiles.sme_accounts(id,email,full_name,salt,password_hash) values
 ('10000000-0000-4000-8000-000000000001','r5-sme-one@example.test','R5 SME One','x','x'),
 ('10000000-0000-4000-8000-000000000002','r5-sme-two@example.test','R5 SME Two','x','x');
insert into ezra_profiles.companies(id,owner_account_id,name) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','R5 One'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','R5 Two');
insert into ezra_profiles.supervisors(id,company_id,name,email,job_title,department) values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','One','r5-one@example.test','Lead','IT'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Two','r5-two@example.test','Lead','IT'),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','Alternate','r5-alternate@example.test','Lead','IT');
insert into ezra_profiles.student_accounts(id,email,salt,password_hash) values
 ('40000000-0000-4000-8000-000000000001','r5-student-one@example.test','x','x'),
 ('40000000-0000-4000-8000-000000000002','r5-student-two@example.test','x','x');
insert into ezra_demo.learning_plans(user_id,assessment,assessment_dispute,assessment_complete) values
 ('40000000-0000-4000-8000-000000000001/student','{}','{}',true),
 ('40000000-0000-4000-8000-000000000002/student','{}','{}',false);
insert into ezra_demo.course_assignments(user_id,course_id) values
 ('40000000-0000-4000-8000-000000000001/student','communication'),
 ('40000000-0000-4000-8000-000000000002/student','communication');
insert into ezra_demo.course_progress(user_id,activity_id,status) values
 ('40000000-0000-4000-8000-000000000001/student','communication','completed');
insert into ezra_profiles.student_practice(student_id,course_id,record)
select '40000000-0000-4000-8000-000000000001/student','communication',
 jsonb_build_object('completed',(select jsonb_agg(id) from ezra_demo.course_lessons where course_id='communication'));
set role ezra_checkout;
do $$
declare p jsonb := jsonb_build_object('title','R5 Test','description','Test description','category','IT',
 'required_skills',jsonb_build_array('SQL'),'objectives',jsonb_build_array('Learn'),
 'deliverables',jsonb_build_array('Report'),'duration_weeks',4,'capacity',1,
 'starts_on','2027-06-01','ends_on','2027-07-01','application_deadline','2027-05-01',
 'primary_supervisor_id','30000000-0000-4000-8000-000000000001');
 pid uuid; rejected_pid uuid; app_id uuid; app_two uuid;
begin
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 begin
  perform ezra_profiles.submit_sme_project(null,'20000000-0000-4000-8000-000000000001',
   jsonb_set(p,'{primary_supervisor_id}','"30000000-0000-4000-8000-000000000002"'));
  raise exception 'FAIL supervisor cross-company';
 exception when check_violation then null; end;
 pid:=ezra_profiles.save_sme_project_draft(null,'20000000-0000-4000-8000-000000000001',jsonb_set(p,'{title}','"R5 draft"'));
 if (select status from ezra_profiles.sme_projects where id=pid)<>'draft' then raise exception 'FAIL draft'; end if;
 if (select payload->>'title' from ezra_profiles.project_working_drafts where project_id=pid)<>'R5 draft' then raise exception 'FAIL draft persistence'; end if;
 perform ezra_profiles.save_sme_project_draft(pid,'20000000-0000-4000-8000-000000000001',jsonb_set(p,'{title}','"R5 edited"'));
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 edited' then raise exception 'FAIL own draft edit'; end if;
 begin
  perform ezra_profiles.save_sme_project_draft(pid,'20000000-0000-4000-8000-000000000002',p);
  raise exception 'FAIL cross-company draft edit';
 exception when insufficient_privilege then null; end;
 begin
  perform ezra_profiles.save_sme_project_draft(pid,'20000000-0000-4000-8000-000000000001',
   jsonb_set(p,'{primary_supervisor_id}','"30000000-0000-4000-8000-000000000002"'));
  raise exception 'FAIL cross-company supervisor draft';
 exception when check_violation then null; end;
 perform set_config('app.sme_account_id','',true);
 perform set_config('ezra.directory_actor','student',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL draft visibility'; end if;
 perform set_config('ezra.directory_actor','sme',true);
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 pid:=ezra_profiles.submit_sme_project(pid,'20000000-0000-4000-8000-000000000001',p);
 if exists(select 1 from ezra_profiles.project_working_drafts where project_id=pid) then raise exception 'FAIL draft cleanup'; end if;
 begin
  perform ezra_profiles.save_sme_project_draft(pid,'20000000-0000-4000-8000-000000000001',p);
  raise exception 'FAIL pending edit lock';
 exception when insufficient_privilege then null; end;
 perform set_config('app.sme_account_id','',true);
 perform set_config('ezra.directory_actor','student',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL initial submission visibility'; end if;
 perform set_config('ezra.directory_actor','sme',true);
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 if (select count(*) from ezra_profiles.project_revisions where project_id=pid)<>1 then
  raise exception 'FAIL revision snapshot'; end if;
 begin
  perform ezra_profiles.submit_sme_project(pid,'20000000-0000-4000-8000-000000000002',p);
  raise exception 'FAIL SME cross-company';
 exception when insufficient_privilege then null; end;
 begin
  perform ezra_profiles.decide_sme_project(pid,1,'approved','Ready');
  raise exception 'FAIL admin-only decision';
 exception when insufficient_privilege then null; end;
 perform set_config('ezra.project_admin','true',true);
 perform set_config('ezra.project_admin_id','staff_r5',true);
 perform ezra_profiles.decide_sme_project(pid,1,'approved','Ready');
 if not (select published from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL initial approval publication'; end if;
 rejected_pid:=ezra_profiles.submit_sme_project(null,'20000000-0000-4000-8000-000000000001',jsonb_set(p,'{title}','"Rejected initial"'));
 perform ezra_profiles.decide_sme_project(rejected_pid,1,'rejected','Not suitable for student delivery');
 if (select published from ezra_profiles.sme_projects where id=rejected_pid) or
  (select status from ezra_profiles.sme_projects where id=rejected_pid)<>'rejected' then
  raise exception 'FAIL initial rejection publication'; end if;
 if (select count(*) from ezra_profiles.sme_projects where id=pid)<>1 then raise exception 'FAIL admin read'; end if;
 if (select count(*) from ezra_profiles.project_approval_history where project_id=pid)<>1 then
  raise exception 'FAIL approval history'; end if;
 perform set_config('ezra.project_admin','false',true);
 perform ezra_profiles.submit_sme_project(pid,'20000000-0000-4000-8000-000000000001',
  jsonb_set(jsonb_set(jsonb_set(jsonb_set(p,'{title}','"R5 revised"'),'{capacity}','3'),'{application_deadline}','"2027-05-15"'),
   '{primary_supervisor_id}','"30000000-0000-4000-8000-000000000003"'));
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 Test' or
  (select capacity from ezra_profiles.sme_projects where id=pid)<>1 or
  (select application_deadline from ezra_profiles.sme_projects where id=pid)<>'2027-05-01'::date or
  (select primary_supervisor_id from ezra_profiles.sme_projects where id=pid)<>'30000000-0000-4000-8000-000000000001'::uuid or
  not (select published from ezra_profiles.sme_projects where id=pid) then
  raise exception 'FAIL pending revision changed live data'; end if;
 if (select count(*) from ezra_profiles.project_revisions where project_id=pid)<>2 then raise exception 'FAIL pending revision'; end if;
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000002',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL project RLS'; end if;
 perform set_config('app.sme_account_id','',true);
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('ezra.project_student','40000000-0000-4000-8000-000000000002',true);
 if (select count(*) from ezra_profiles.sme_projects where id=pid)<>1 then raise exception 'FAIL marketplace read'; end if;
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 Test' then raise exception 'FAIL marketplace approved version'; end if;
 if exists(select 1 from ezra_profiles.project_revisions where project_id=pid) then raise exception 'FAIL private revision RLS'; end if;
 begin
  perform ezra_profiles.apply_to_sme_project(pid,'40000000-0000-4000-8000-000000000002');
  raise exception 'FAIL course gate';
 exception when insufficient_privilege then null; end;
 update ezra_demo.learning_plans set assessment_complete=true where user_id='40000000-0000-4000-8000-000000000002/student';
 perform set_config('ezra.directory_user','40000000-0000-4000-8000-000000000002/student',true);
 insert into ezra_profiles.student_practice(student_id,course_id,record)
 select '40000000-0000-4000-8000-000000000002/student','communication',
  jsonb_build_object('completed',(select jsonb_agg(id) from ezra_demo.course_lessons where course_id='communication'));
 app_two:=ezra_profiles.apply_to_sme_project(pid,'40000000-0000-4000-8000-000000000002');
 perform set_config('ezra.project_admin','true',true);
 perform set_config('ezra.directory_actor','admin',true);
 if (select count(*) from ezra_profiles.project_revisions where project_id=pid)<>2 then raise exception 'FAIL Admin revision view'; end if;
 perform ezra_profiles.decide_sme_project(pid,2,'rejected','Keep prior version');
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 Test' or
  not (select published from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL rejected revision preservation'; end if;
 perform set_config('ezra.project_admin','false',true);
 perform set_config('ezra.directory_actor','sme',true);
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 perform ezra_profiles.save_sme_project_draft(pid,'20000000-0000-4000-8000-000000000001',jsonb_set(p,'{title}','"R5 corrected draft"'));
 if (select payload->>'title' from ezra_profiles.project_working_drafts where project_id=pid)<>'R5 corrected draft' then
  raise exception 'FAIL change request draft'; end if;
 perform ezra_profiles.submit_sme_project(pid,'20000000-0000-4000-8000-000000000001',jsonb_set(p,'{title}','"R5 changes"'));
 if exists(select 1 from ezra_profiles.project_working_drafts where project_id=pid) then raise exception 'FAIL resubmission draft cleanup'; end if;
 perform set_config('ezra.project_admin','true',true);
 perform ezra_profiles.decide_sme_project(pid,3,'changes_requested','Adjust scope');
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 Test' or
  not (select published from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL change request preservation'; end if;
 perform set_config('ezra.project_admin','false',true);
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('app.sme_account_id','',true);
 perform set_config('ezra.project_student','40000000-0000-4000-8000-000000000001',true);
 app_id:=ezra_profiles.apply_to_sme_project(pid,'40000000-0000-4000-8000-000000000001');
 perform set_config('ezra.project_student','40000000-0000-4000-8000-000000000002',true);
 if exists(select 1 from ezra_profiles.project_applications where id=app_id) then raise exception 'FAIL application RLS'; end if;
 perform set_config('ezra.project_student','40000000-0000-4000-8000-000000000001',true);
 begin
  perform ezra_profiles.apply_to_sme_project(pid,'40000000-0000-4000-8000-000000000001');
  raise exception 'FAIL duplicate active application';
 exception when unique_violation then null; end;
 perform set_config('ezra.directory_actor','sme',true);
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000002',true);
 begin
  perform ezra_profiles.decide_project_application(app_id,'selected','Chosen');
  raise exception 'FAIL SME ownership';
 exception when insufficient_privilege then null; end;
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 perform ezra_profiles.decide_project_application(app_id,'selected','Chosen');
 begin
  perform ezra_profiles.decide_project_application(app_two,'selected','Over capacity');
  raise exception 'FAIL selection capacity';
 exception when check_violation then null; end;
 begin
  perform ezra_profiles.decide_project_application(app_id,'rejected','Changed mind');
  raise exception 'FAIL invalid transition';
 exception when check_violation then null; end;
 if ezra_profiles.project_has_capacity(pid,1) then raise exception 'FAIL capacity'; end if;
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('app.sme_account_id','',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL full marketplace visibility'; end if;
 perform set_config('ezra.directory_actor','sme',true);
 perform set_config('app.sme_account_id','10000000-0000-4000-8000-000000000001',true);
 perform ezra_profiles.submit_sme_project(pid,'20000000-0000-4000-8000-000000000001',
  jsonb_set(jsonb_set(p,'{title}','"R5 revised"'),'{capacity}','3'));
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 Test' then raise exception 'FAIL approved version preservation'; end if;
 if (select count(*) from ezra_profiles.project_revisions where project_id=pid)<>4 then raise exception 'FAIL revision history'; end if;
 perform set_config('ezra.project_admin','true',true);
 perform ezra_profiles.decide_sme_project(pid,4,'approved','New version approved');
 if (select title from ezra_profiles.sme_projects where id=pid)<>'R5 revised' or
  (select capacity from ezra_profiles.sme_projects where id=pid)<>3 or
  not (select published from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL atomic approval switch'; end if;
 if (select count(*) from ezra_profiles.project_applications where project_id=pid)<>2 then raise exception 'FAIL application preservation'; end if;
 perform ezra_profiles.set_sme_project_availability(pid,'suspended');
 perform set_config('ezra.project_admin','false',true);
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('app.sme_account_id','',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL suspension visibility'; end if;
 perform set_config('ezra.project_admin','true',true);
 perform ezra_profiles.set_sme_project_availability(pid,'open');
 perform ezra_profiles.set_sme_project_availability(pid,'applications_closed');
 perform set_config('ezra.project_admin','false',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL closed visibility'; end if;
 perform set_config('ezra.project_admin','true',true);
 perform ezra_profiles.set_sme_project_availability(pid,'archived');
 perform set_config('ezra.project_admin','false',true);
 if exists(select 1 from ezra_profiles.sme_projects where id=pid) then raise exception 'FAIL archive visibility'; end if;
 if (select count(*) from ezra_profiles.project_application_history where application_id=app_id)<>2 then
  raise exception 'FAIL application history'; end if;
 raise notice 'PASS project foundation ownership, supervisor, approval, course gate, uniqueness, transition, capacity, history';
end $$;
rollback;
