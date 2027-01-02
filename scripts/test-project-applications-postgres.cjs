/* eslint-disable @typescript-eslint/no-require-imports -- Isolated local PostgreSQL service integration. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const postgres=require('postgres');
const {randomUUID}=require('node:crypto');
const target=new URL(process.env.PROJECT_TEST_DATABASE_URL||'');
assert.equal(target.hostname,'127.0.0.1');assert.equal(target.port,'55445');assert.equal(target.pathname,'/ezra_r5_m6_test');assert.equal(target.username,'ezra_checkout');
process.env.DATABASE_URL=target.href;
let actor=null;
const original=Module._load;
Module._load=function(name,...args){if(name==='server-only')return {};if(name==='@/lib/packages/session')return {session:async()=>actor,managementAdministrator:current=>current?.role==='admin'?'local_test':null};return original.call(this,name.startsWith('@/')?path.resolve(__dirname,'..',name.slice(2)):name,...args);};
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {applyToProject,decideApplication,withdrawApplication,getSMEProject,listSMEProjects}=require('../lib/projects/store.ts');
const {listStudentApplications,listSMEApplicants}=require('../lib/projects/applications.ts');
const {readInitiation,confirmInitiation,startInitiation,registeredWorkspaceStarted,studentChecks,smeChecks,ProjectStartUnavailableError}=require('../lib/projects/initiation.ts');
const {getRegisteredWorkspace,listRegisteredWorkspaces}=require('../lib/projects/workspaces.ts');
const {adminProjectCounts,listAdminSMEs,getAdminSME}=require('../lib/projects/admin.ts');
const {summarizeSMEProjects}=require('../lib/projects/metrics.ts');
const {database}=require('../lib/packages/store.ts');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
require.extensions['.tsx']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);
const {InitiationAgreement}=require('../components/projects/initiation-agreement.tsx');
const root=postgres('postgres://127.0.0.1:55445/ezra_r5_m6_test',{ssl:false});
const id={smeA:randomUUID(),smeB:randomUUID(),companyA:randomUUID(),companyB:randomUUID(),supervisorA:randomUUID(),supervisorB:randomUUID(),students:Array.from({length:4},randomUUID)};
const projects=[];
const profile=(name)=>({sections:{Overview:[{'Full name':name}], 'Career Goals':[{'Target role':'Data Analyst'}],Skills:[{'Skill name':'SQL'}]}});
const payload=(title,supervisor,capacity=2)=>({title,description:'Isolated application integration fixture.',category:'Data',required_skills:['SQL'],objectives:['Analyse'],deliverables:['Report'],duration_weeks:4,starts_on:'2028-07-01',ends_on:'2028-08-01',application_deadline:'2028-06-01',capacity,primary_supervisor_id:supervisor});
async function createProject(title,capacity=2,company=id.companyA,owner=id.smeA,supervisor=id.supervisorA){
 return root.begin(async tx=>{await tx`select set_config('app.sme_account_id',${owner},true)`;const [made]=await tx`select ezra_profiles.submit_sme_project(null,${company},${tx.json(payload(title,supervisor,capacity))}::jsonb) as id`;await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id','local_test',true)`;await tx`select ezra_profiles.decide_sme_project(${made.id},1,'approved','Test')`;projects.push(made.id);return made.id;});
}
async function fixture(){
 await root`insert into ezra_profiles.sme_accounts(id,email,full_name,salt,password_hash) values
 (${id.smeA},${`app-${id.smeA}@example.test`},'Applications SME A','x','x'),(${id.smeB},${`app-${id.smeB}@example.test`},'Applications SME B','x','x')`;
 await root`insert into ezra_profiles.companies(id,owner_account_id,name) values (${id.companyA},${id.smeA},'Applications A'),(${id.companyB},${id.smeB},'Applications B')`;
 await root`insert into ezra_profiles.supervisors(id,company_id,name,email,job_title,department) values
 (${id.supervisorA},${id.companyA},'Lead A',${`lead-${id.smeA}@example.test`},'Lead','IT'),(${id.supervisorB},${id.companyB},'Lead B',${`lead-${id.smeB}@example.test`},'Lead','IT')`;
 for(let i=0;i<id.students.length;i++){
  const student=id.students[i],user=`${student}/student`;
  await root`insert into ezra_profiles.student_accounts(id,email,salt,password_hash) values (${student},${`app-${student}@example.test`},'x','x')`;
  await root`insert into ezra_profiles.student_profiles(user_id,profile) values (${user},${root.json(profile(`Student ${i+1}`))})`;
  await root`insert into ezra_demo.learning_plans(user_id,assessment,assessment_dispute,assessment_complete) values (${user},'{}','{}',${i<3})`;
  await root`insert into ezra_demo.course_assignments(user_id,course_id) values (${user},'communication')`;
  if(i<3) await root`insert into ezra_profiles.student_practice(student_id,course_id,record)
    select ${user},'communication',jsonb_build_object('completed',jsonb_agg(id)) from ezra_demo.course_lessons where course_id='communication'`;
 }
}
async function cleanup(){
 for(const project of projects){
  await root`delete from ezra_profiles.project_workspace_task_updates where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_messages where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_files where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_deliverables where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_tasks where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_activity where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspace_members where workspace_id in (select w.id from ezra_profiles.project_workspaces w join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${project})`;
  await root`delete from ezra_profiles.project_workspaces where application_id in (select application_id from ezra_profiles.project_initiations where project_id=${project})`;
  await root`delete from ezra_profiles.project_initiation_history where application_id in (select application_id from ezra_profiles.project_initiations where project_id=${project})`;
  await root`delete from ezra_profiles.project_initiations where project_id=${project}`;
  await root`delete from ezra_profiles.project_application_history where application_id in (select id from ezra_profiles.project_applications where project_id=${project})`;
  await root`delete from ezra_profiles.project_applications where project_id=${project}`;
  await root`delete from ezra_profiles.project_approval_history where project_id=${project}`;
  await root`delete from ezra_profiles.project_supervisor_history where project_id=${project}`;
  await root`delete from ezra_profiles.project_revisions where project_id=${project}`;
  await root`delete from ezra_profiles.sme_projects where id=${project}`;
 }
 for(const student of id.students){const user=`${student}/student`;await root`delete from ezra_profiles.student_practice where student_id=${user}`;await root`delete from ezra_demo.course_assignments where user_id=${user}`;await root`delete from ezra_demo.learning_plans where user_id=${user}`;await root`delete from ezra_profiles.student_profiles where user_id=${user}`;await root`delete from ezra_profiles.student_accounts where id=${student}`;}
 await root`delete from ezra_profiles.supervisors where id in (${id.supervisorA},${id.supervisorB})`;
 await root`delete from ezra_profiles.companies where id in (${id.companyA},${id.companyB})`;
 await root`delete from ezra_profiles.sme_accounts where id in (${id.smeA},${id.smeB})`;
 await root`delete from ezra_profiles.project_initiation_terms where approved_by='local_test_only'`;
}
const student=(index)=>{actor={role:'student',actor:'student',space:id.students[index],user:`${id.students[index]}/student`};};
const sme=(index)=>{actor={role:'sme',actor:'sme',space:index===0?id.smeA:id.smeB};};
(async()=>{try{
 await fixture();
 const first=await createProject('Application Project One',1),second=await createProject('Application Project Two',2),foreign=await createProject('Other SME Project',1,id.companyB,id.smeB,id.supervisorB);
 student(3);await assert.rejects(()=>applyToProject(first));
 student(0);const a1=await applyToProject(first);const b1=await applyToProject(second);assert.notEqual(a1,b1);await assert.rejects(()=>applyToProject(first));
 assert.equal((await listStudentApplications()).length,2);
 student(1);const a2=await applyToProject(first);const b2=await applyToProject(second);assert.equal((await listStudentApplications()).length,2);assert.ok(!(await listStudentApplications()).some(row=>row.id===a1));
 sme(1);assert.equal((await listSMEApplicants(foreign)).length,0);assert.equal(summarizeSMEProjects(await listSMEProjects()).totalProjects,1);assert.equal(summarizeSMEProjects(await listSMEProjects()).totalApplications,0);await assert.rejects(()=>listSMEApplicants(first));await assert.rejects(()=>decideApplication(a1,'selected','Cross-company'));
 sme(0);assert.equal((await listSMEApplicants(first)).length,2);
 await decideApplication(b1,'under_review','Reviewing');await decideApplication(b1,'rejected','Scope does not match');
 student(0);assert.equal((await listStudentApplications()).find(row=>row.id===b1).feedback,'Scope does not match');
 student(1);await withdrawApplication(b2);await assert.rejects(()=>withdrawApplication(b2));assert.equal((await listStudentApplications()).find(row=>row.id===b2).status,'withdrawn');
 sme(0);const selection=await Promise.allSettled([decideApplication(a1,'selected','Selected'),decideApplication(a2,'selected','Selected')]);
 assert.equal(selection.filter(item=>item.status==='fulfilled').length,1);
 const selected=(await listSMEApplicants(first)).filter(row=>row.status==='selected');assert.equal(selected.length,1);assert.equal(selected[0].history.length,2);
 const selectedId=selected[0].id, selectedStudent=selected[0].student_id;
 const selectedIndex=id.students.indexOf(selectedStudent);
 assert.equal((await root`select count(*)::int as count from ezra_profiles.project_initiations where application_id=${selectedId}`)[0].count,1);
 assert.equal((await readInitiation(selectedId,'sme')).project_snapshot.company,'Applications A');
 await assert.rejects(()=>startInitiation(selectedId));
 await assert.rejects(()=>startInitiation(b1));
 const missingMarkup=renderToStaticMarkup(React.createElement(InitiationAgreement,{title:'Project Participation Agreement',completed:false,started:false,action:async()=>{}}));
 assert.match(missingMarkup,/Approved document not supplied/);assert.doesNotMatch(missingMarkup,/Confirm agreement/);
 await assert.rejects(()=>confirmInitiation(selectedId,'sme','agreement',true),error=>error.code==='23514');
 student(id.students.indexOf(selectedStudent));
 await assert.rejects(()=>confirmInitiation(selectedId,'student','projectAgreementReviewed',true),error=>error.code==='23514');
 await assert.rejects(()=>confirmInitiation(selectedId,'student','ndaReviewed',false));
 const unversionedStudent=Object.fromEntries(studentChecks.map(([key])=>[key,true]));
 const unversionedSME=Object.fromEntries(smeChecks.map(([key])=>[key,true]));
 await assert.rejects(()=>root.begin(async tx=>{
  await tx`update ezra_profiles.project_initiations set student_checks=${tx.json(unversionedStudent)}::jsonb,
   sme_checks=${tx.json(unversionedSME)}::jsonb where application_id=${selectedId}`;
  await tx`select set_config('app.sme_account_id',${id.smeA},true)`;
  await tx`select ezra_profiles.start_project_initiation(${selectedId})`;
 }),error=>error.code==='23514' && error.message==='Approved agreement confirmations incomplete');
 const terms=[['student_project_participation','Project Participation Agreement'],['student_confidentiality','Student Confidentiality / NDA'],
  ['student_portfolio_permission','Portfolio and Work Evidence Permission'],['sme_project_agreement_confidentiality','SME Project Agreement and Confidentiality Terms']];
 for(const [key,title] of terms) await root`insert into ezra_profiles.project_initiation_terms(document_key,version,title,content,approved_at,approved_by,is_current)
  values(${key},'local-v1',${title},${`LOCAL TEST DOCUMENT for ${title}. No legal effect.`},now(),'local_test_only',true)`;
 const availableDocument=(await readInitiation(selectedId,'student')).documents.find(row=>row.document_key==='student_project_participation');
 assert.match(availableDocument.content,/LOCAL TEST DOCUMENT/);
 const approvedMarkup=renderToStaticMarkup(React.createElement(InitiationAgreement,{title:'Project Participation Agreement',document:{...availableDocument,accepted_at:new Date().toISOString()},completed:true,started:false,action:async()=>{}}));
 assert.match(approvedMarkup,/LOCAL TEST DOCUMENT/);assert.match(approvedMarkup,/local-v1/);
 sme(1);await assert.rejects(()=>readInitiation(selectedId,'sme'));await assert.rejects(()=>confirmInitiation(selectedId,'sme','scope'));
 await assert.rejects(()=>confirmInitiation(selectedId,'sme','agreement',true));
 student(id.students.indexOf(selectedStudent));assert.equal(await registeredWorkspaceStarted(selectedId),false);
 assert.equal((await readInitiation(selectedId,'student')).project_id,first);
 for(const [key] of studentChecks) await confirmInitiation(selectedId,'student',key,true);
 assert.equal(Object.keys((await readInitiation(selectedId,'student')).student_checks).length,studentChecks.length);
 student(id.students.indexOf(selectedStudent)===0?1:0);await assert.rejects(()=>readInitiation(selectedId,'student'));
 await assert.rejects(()=>confirmInitiation(selectedId,'student','ndaReviewed',true));
 await assert.rejects(()=>readInitiation(b1,'student'));
 sme(0);for(const [key] of smeChecks) await confirmInitiation(selectedId,'sme',key,true);
 assert.equal(Object.keys((await readInitiation(selectedId,'sme')).sme_checks).length,smeChecks.length);
 const accepted=await root`select actor_type,actor_id,recorded_at,details from ezra_profiles.project_initiation_history
  where application_id=${selectedId} and details->>'document_key' is not null`;
 assert.equal(accepted.length,4);assert.ok(accepted.every(row=>row.recorded_at && row.details.version==='local-v1'));
 assert.equal(accepted.filter(row=>row.actor_type==='student' && row.actor_id===selectedStudent).length,3);
 assert.equal(accepted.filter(row=>row.actor_type==='sme' && row.actor_id===id.smeA).length,1);
 await startInitiation(selectedId);await startInitiation(selectedId);
 assert.equal((await readInitiation(selectedId,'sme')).status,'started');
 const [firstWorkspace]=await root`select id,supervisor_id,project_snapshot from ezra_profiles.project_workspaces where application_id=${selectedId}`;
 assert.equal(firstWorkspace.supervisor_id,id.supervisorA);
 assert.equal(firstWorkspace.project_snapshot.title,'Application Project One');
 assert.equal((await root`select count(*)::int as count from ezra_profiles.project_workspace_activity where workspace_id=${firstWorkspace.id}`)[0].count,1);
 await assert.rejects(()=>root`insert into ezra_profiles.project_workspaces(application_id,supervisor_id,project_snapshot,activated_at)
  values(${selectedId},${id.supervisorA},'{}',now())`,error=>error.code==='23505');
 assert.equal((await root`select count(*)::int as count from ezra_profiles.project_workspace_members where workspace_id=${firstWorkspace.id}`)[0].count,3);
 assert.equal((await root`select has_table_privilege('ezra_checkout','ezra_profiles.project_workspaces','insert') as allowed`)[0].allowed,false);
 assert.equal((await root`select has_table_privilege('ezra_checkout','ezra_profiles.project_workspace_messages','insert') as allowed`)[0].allowed,false);
 const [task]=await root`insert into ezra_profiles.project_workspace_tasks(workspace_id,title,position) values(${firstWorkspace.id},'Local test task',0) returning id`;
 await root`insert into ezra_profiles.project_workspace_task_updates(workspace_id,task_id,actor_kind,actor_id,note)
  values(${firstWorkspace.id},${task.id},'student',${selectedStudent},'Local test update')`;
 await assert.rejects(()=>root`insert into ezra_profiles.project_workspace_task_updates(workspace_id,task_id,actor_kind,actor_id,note)
  values(${firstWorkspace.id},${task.id},'student',${id.students[3]},'Wrong member')`,error=>error.code==='23503');
 await assert.rejects(()=>root`insert into ezra_profiles.project_workspace_messages(workspace_id,author_kind,author_id,body)
  values(${firstWorkspace.id},'student',${id.students[3]},'Wrong member')`,error=>error.code==='23503');
 assert.equal((await getRegisteredWorkspace(firstWorkspace.id,'sme')).application_id,selectedId);
 assert.equal((await listRegisteredWorkspaces('sme')).length,1);
 sme(1);await assert.rejects(()=>getRegisteredWorkspace(firstWorkspace.id,'sme'));
 assert.equal((await listRegisteredWorkspaces('sme')).length,0);
 student(id.students.indexOf(selectedStudent));assert.equal(await registeredWorkspaceStarted(selectedId),true);
 assert.equal((await getRegisteredWorkspace(firstWorkspace.id,'student')).application_id,selectedId);
 student(id.students.indexOf(selectedStudent)===0?1:0);assert.equal(await registeredWorkspaceStarted(selectedId),false);
 await assert.rejects(()=>getRegisteredWorkspace(firstWorkspace.id,'student'));
 await assert.rejects(()=>getRegisteredWorkspace(randomUUID(),'student'));
 actor={role:'student',actor:'alex',space:id.students[0]};await assert.rejects(()=>getRegisteredWorkspace(firstWorkspace.id,'student'));
 const history=await root`select event from ezra_profiles.project_initiation_history where application_id=${selectedId}`;
 assert.equal(history.length,15);
 sme(0);
 assert.equal((await getSMEProject(first)).project.selected_count,1);
 const ownMetrics=summarizeSMEProjects(await listSMEProjects());
 assert.equal(ownMetrics.totalProjects,2);assert.equal(ownMetrics.totalApplications,4);
 assert.equal(ownMetrics.activeApplicants,2);assert.equal(ownMetrics.selectedStudents,1);
 assert.equal(ownMetrics.availablePlaces,2);
 actor={role:'admin',actor:'admin',space:'staff-local_test'};
 const adminMetrics=await adminProjectCounts();
 const [companyCount]=await root`select count(*)::int as count from ezra_profiles.companies`;
 assert.equal(adminMetrics.totalSMEs,companyCount.count);assert.equal(adminMetrics.totalProjects,3);
 assert.equal(adminMetrics.totalApplications,4);assert.equal(adminMetrics.applicationsUnderReview,0);
 assert.equal(adminMetrics.selectedStudents,1);assert.equal(adminMetrics.activeSupervisors,2);
 const overview=await listAdminSMEs('Applications A',1);
 assert.equal(overview.total,1);assert.equal(overview.rows[0].applications_count,4);
 assert.equal(overview.rows[0].selected_count,1);assert.equal(overview.rows[0].active_supervisors,1);
 const projectStats=(await getAdminSME(id.companyA)).projects.find(row=>row.id===first);
 assert.equal(projectStats.selected_count,1);assert.equal(projectStats.active_applicants_count,2);
 assert.equal(Math.max(0,projectStats.capacity-projectStats.selected_count),0);
 const multiProject=await createProject('Workspace Multi Project',2);
 student(selectedIndex);const multiA=await applyToProject(multiProject);
 student(2);const multiB=await applyToProject(multiProject);
 sme(0);await decideApplication(multiA,'selected','Workspace test');await decideApplication(multiB,'selected','Workspace test');
 assert.equal((await listRegisteredWorkspaces('sme')).length,1,'Selection alone must not create Workspace access');
 student(2);assert.equal((await listRegisteredWorkspaces('student')).length,0);
 student(selectedIndex);for(const [key] of studentChecks) await confirmInitiation(multiA,'student',key,true);
 student(2);for(const [key] of studentChecks) await confirmInitiation(multiB,'student',key,true);
 sme(0);for(const [key] of smeChecks) await confirmInitiation(multiA,'sme',key,true);
 for(const [key] of smeChecks) await confirmInitiation(multiB,'sme',key,true);
 await startInitiation(multiA);await startInitiation(multiB);
 const multiRows=await root`select w.id,w.application_id,w.project_snapshot from ezra_profiles.project_workspaces w
  join ezra_profiles.project_initiations i on i.application_id=w.application_id where i.project_id=${multiProject}`;
 assert.equal(multiRows.length,2);assert.notEqual(multiRows[0].id,multiRows[1].id);
 student(selectedIndex);assert.equal((await listRegisteredWorkspaces('student')).length,2);
 student(2);assert.equal((await listRegisteredWorkspaces('student')).length,1);
 const othersWorkspace=multiRows.find(row=>row.application_id===multiA);
 await assert.rejects(()=>getRegisteredWorkspace(othersWorkspace.id,'student'));
 sme(1);await assert.rejects(()=>getRegisteredWorkspace(multiRows[0].id,'sme'));
 assert.equal((await listRegisteredWorkspaces('sme')).length,0);
 await root`update ezra_profiles.sme_projects set title='Later approved title' where id=${multiProject}`;
 sme(0);for(const row of multiRows) assert.equal((await getRegisteredWorkspace(row.id,'sme')).project_snapshot.title,'Workspace Multi Project');
 assert.equal((await root`select count(*)::int as count from ezra_profiles.project_workspaces where application_id in (${multiA},${multiB})`)[0].count,2);
 student(2);await assert.rejects(()=>applyToProject(first));
 const pending=await applyToProject(second);
 sme(0);await decideApplication(pending,'selected','Selected for start-safety test');
 student(2);for(const [key] of studentChecks) await confirmInitiation(pending,'student',key,true);
 sme(0);for(const [key] of smeChecks) await confirmInitiation(pending,'sme',key,true);
 await root.begin(async tx=>{
  await tx`update ezra_profiles.project_initiation_terms set is_current=false where document_key='student_confidentiality' and version='local-v1'`;
  await tx`insert into ezra_profiles.project_initiation_terms(document_key,version,title,content,approved_at,approved_by,is_current)
   values('student_confidentiality','local-v2','Student Confidentiality / NDA','LOCAL TEST DOCUMENT version 2. No legal effect.',now(),'local_test_only',true)`;
 });
 await assert.rejects(()=>startInitiation(pending),error=>error.code==='23514' && error.message==='Approved agreement confirmations incomplete');
 student(2);await confirmInitiation(pending,'student','ndaReviewed',true);
 const versionHistory=await root`select details->>'version' as version from ezra_profiles.project_initiation_history
  where application_id=${pending} and details->>'document_key'='student_confidentiality' order by id`;
 assert.deepEqual(versionHistory.map(row=>row.version),['local-v1','local-v2']);
 sme(0);
 let releaseSuspension,notifyLocked;
 const suspensionLocked=new Promise(resolve=>{notifyLocked=resolve});
 const suspensionGate=new Promise(resolve=>{releaseSuspension=resolve});
 const suspending=root.begin(async tx=>{
  await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id','local_test',true)`;
  await tx`select ezra_profiles.set_sme_project_availability(${second},'suspended')`;
  notifyLocked();await suspensionGate;
 });
 await suspensionLocked;
 let startSettled=false;
 const startDuringSuspension=startInitiation(pending).then(()=>{startSettled=true;return {ok:true}},error=>{startSettled=true;return {ok:false,error}});
 await new Promise(resolve=>setTimeout(resolve,60));
 assert.equal(startSettled,false,'Start must wait for the project state lock');
 releaseSuspension();await suspending;
 const blockedStart=await startDuringSuspension;
 assert.equal(blockedStart.ok,false);assert.ok(blockedStart.error instanceof ProjectStartUnavailableError);
 const afterSuspension=await readInitiation(pending,'sme');
 assert.equal(afterSuspension.status,'pending');
 assert.equal(Object.keys(afterSuspension.student_checks).length,studentChecks.length);
 assert.equal(Object.keys(afterSuspension.sme_checks).length,smeChecks.length);
 await assert.rejects(()=>startInitiation(pending),ProjectStartUnavailableError);
 await assert.rejects(()=>applyToProject(second));
 await root.begin(async tx=>{await tx`select set_config('ezra.project_admin','true',true),set_config('ezra.project_admin_id','local_test',true)`;await tx`select ezra_profiles.set_sme_project_availability(${second},'archived')`});
 await assert.rejects(()=>startInitiation(pending),ProjectStartUnavailableError);
 assert.equal((await readInitiation(pending,'sme')).history.filter(event=>event.event==='started').length,0);
 console.log('PASS registered Workspaces, applications and initiation: idempotent start, separate Student/project contexts, scoped access, immutable snapshots, agreements, project safety and capacity.');
}catch(error){console.error(error);process.exitCode=1;}finally{actor=null;await cleanup();await database().end({timeout:2});await root.end({timeout:2});}})();
