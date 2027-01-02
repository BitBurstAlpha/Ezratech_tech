\set ON_ERROR_STOP on
begin;
insert into ezra_profiles.sme_accounts(id,email,full_name,salt,password_hash) values
 ('a1000000-0000-4000-8000-000000000001','r5-marketplace-sme@example.test','Marketplace SME','x','x');
insert into ezra_profiles.companies(id,owner_account_id,name) values
 ('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','Marketplace Test Company');
insert into ezra_profiles.supervisors(id,company_id,name,email,job_title,department) values
 ('a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','Test Supervisor','local-market-supervisor@example.test','Lead','IT');
insert into ezra_profiles.student_accounts(id,email,salt,password_hash) values
 ('a4000000-0000-4000-8000-000000000001','r5-marketplace-student@example.test','x','x');
do $$
declare base jsonb:=jsonb_build_object('title','Visible analysis','description','Approved business analysis project','category','Marketplace Test Category',
 'required_skills',jsonb_build_array('SQL'),'objectives',jsonb_build_array('Investigate'),
 'deliverables',jsonb_build_array('Report'),'duration_weeks',4,'capacity',2,
 'starts_on','2028-07-01','ends_on','2028-08-01','application_deadline','2028-06-01',
 'primary_supervisor_id','a3000000-0000-4000-8000-000000000001');
 company uuid:='a2000000-0000-4000-8000-000000000001';
 visible uuid; draft uuid; pending uuid; rejected uuid; suspended uuid; archived uuid; expired uuid; closed uuid; full_project uuid;
begin
 perform set_config('app.sme_account_id','a1000000-0000-4000-8000-000000000001',true);
 draft:=ezra_profiles.save_sme_project_draft(null,company,jsonb_set(base,'{title}','"Hidden draft"'));
 pending:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden pending"'));
 rejected:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden rejected"'));
 visible:=ezra_profiles.submit_sme_project(null,company,base);
 suspended:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden suspended"'));
 archived:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden archived"'));
 expired:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden expired"'));
 closed:=ezra_profiles.submit_sme_project(null,company,jsonb_set(base,'{title}','"Hidden closed"'));
 full_project:=ezra_profiles.submit_sme_project(null,company,jsonb_set(jsonb_set(base,'{title}','"Hidden full"'),'{capacity}','1'));
 perform set_config('ezra.project_admin','true',true);
 perform set_config('ezra.project_admin_id','local_test',true);
 perform ezra_profiles.decide_sme_project(rejected,1,'rejected','Local test');
 perform ezra_profiles.decide_sme_project(visible,1,'approved','Local test');
 perform ezra_profiles.decide_sme_project(suspended,1,'approved','Local test');
 perform ezra_profiles.decide_sme_project(archived,1,'approved','Local test');
 perform ezra_profiles.decide_sme_project(expired,1,'approved','Local test');
 perform ezra_profiles.decide_sme_project(closed,1,'approved','Local test');
 perform ezra_profiles.decide_sme_project(full_project,1,'approved','Local test');
 perform ezra_profiles.set_sme_project_availability(suspended,'suspended');
 perform ezra_profiles.set_sme_project_availability(archived,'archived');
 perform ezra_profiles.set_sme_project_availability(closed,'applications_closed');
 update ezra_profiles.sme_projects set application_deadline=current_date-1 where id=expired;
 insert into ezra_profiles.project_applications(project_id,student_id,status,reviewed_at,sme_reviewer_id)
 values(full_project,'a4000000-0000-4000-8000-000000000001','selected',now(),'a1000000-0000-4000-8000-000000000001');
 execute 'set local role ezra_checkout';
 perform set_config('ezra.project_admin','false',true);
 perform ezra_profiles.submit_sme_project(visible,company,jsonb_set(jsonb_set(base,'{title}','"Private proposed title"'),'{capacity}','10'));
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('ezra.project_student','a4000000-0000-4000-8000-000000000001',true);
 if (select count(*) from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,12,null))<>1 then raise exception 'FAIL visible project count'; end if;
 if (select title from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,12,null))<>'Visible analysis' then raise exception 'FAIL pending revision leaked'; end if;
 if (select capacity from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,12,null))<>2 then raise exception 'FAIL pending capacity leaked'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('no such project','Marketplace Test Category','',0,12,null))<>0 then raise exception 'FAIL search'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('business','Marketplace Test Category','',0,12,null))<>1 then raise exception 'FAIL description search'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','SQL',0,12,null))<>1 then raise exception 'FAIL category/skill'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','Other','SQL',0,12,null))<>0 then raise exception 'FAIL category filter'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','Python',0,12,null))<>0 then raise exception 'FAIL skill filter'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',1,12,null))<>0 then raise exception 'FAIL pagination'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','','',0,12,visible))<>1 then raise exception 'FAIL detail'; end if;
 if (select count(*) from ezra_profiles.student_marketplace_projects('','','',0,12,pending))<>0 then raise exception 'FAIL hidden detail'; end if;
 if (select to_jsonb(x) ?| array['supervisor_email','company_email','feedback','reviewer_id','payload']
     from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,1,null) x limit 1)
 then raise exception 'FAIL private fields exposed'; end if;
 if (select student_marketplace_facets from (select ezra_profiles.student_marketplace_facets() as student_marketplace_facets) f) is null then raise exception 'FAIL facets'; end if;
 perform set_config('ezra.directory_actor','sme',true);
 begin
  perform ezra_profiles.student_marketplace_projects();
  raise exception 'FAIL student guard';
 exception when insufficient_privilege then null; end;
 perform set_config('ezra.directory_actor','student',true);
 perform set_config('ezra.project_student','',true);
 begin
  perform ezra_profiles.student_marketplace_projects();
  raise exception 'FAIL student identity guard';
 exception when insufficient_privilege then null; end;
 perform set_config('ezra.project_student','a4000000-0000-4000-8000-000000000001',true);
 begin
  perform ezra_profiles.apply_to_sme_project(closed,'a4000000-0000-4000-8000-000000000001');
  raise exception 'FAIL closed application';
 exception when check_violation then null; end;
 begin
  perform ezra_profiles.apply_to_sme_project(expired,'a4000000-0000-4000-8000-000000000001');
  raise exception 'FAIL expired application';
 exception when check_violation then null; end;
 begin
  perform ezra_profiles.apply_to_sme_project(full_project,'a4000000-0000-4000-8000-000000000001');
  raise exception 'FAIL full application';
 exception when check_violation then null; end;
 perform set_config('ezra.project_admin','true',true);
 perform ezra_profiles.decide_sme_project(visible,2,'approved','Local test');
 if (select title from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,12,null))<>'Private proposed title' then raise exception 'FAIL approved revision'; end if;
 if (select capacity from ezra_profiles.student_marketplace_projects('','Marketplace Test Category','',0,12,null))<>10 then raise exception 'FAIL approved capacity'; end if;
 raise notice 'PASS marketplace visibility, search, filters, pagination, guards, and revisions';
end $$;
rollback;
