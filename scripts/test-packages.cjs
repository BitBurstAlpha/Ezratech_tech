/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript test loader. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { randomUUID } = require("node:crypto");
const url = new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.ok(["55439", "55440", "55441"].includes(url.port) || (url.port === "55445" && url.pathname === "/ezra_r5_m6_test"));
assert.equal(url.username, "ezra_checkout");
assert.ok(["/ezra_package_test", "/ezra_r5_m6_test"].includes(url.pathname));
process.env.DATABASE_URL = url.href;
function localRoleUrl(name, role) {
  if (!process.env[name]) throw Error(`Set ${name} for the isolated local test database.`);
  const candidate = new URL(process.env[name]);
  assert.equal(candidate.hostname, "127.0.0.1");
  assert.equal(candidate.port, url.port);
  assert.equal(candidate.pathname, url.pathname);
  assert.equal(candidate.username, role);
  return candidate.href;
}
localRoleUrl("ADMIN_DELETION_DATABASE_URL", "ezra_admin_deletion");
localRoleUrl("COURSE_ADMIN_DATABASE_URL", "ezra_course_admin");
Object.assign(process.env, { DEMO_SESSION_SECRET: randomUUID(), DEMO_PRESENTER_KEY: randomUUID(),
  DEMO_APP_ORIGIN: "http://localhost:3000", PAYPAL_ENV: "sandbox", PAYPAL_CLIENT_ID: "mock", PAYPAL_CLIENT_SECRET: "mock" });
const cookieJar = new Map();
const original = Module._load;
Module._load = function(name, ...args) {
  if (name === "server-only") return {};
  if (name === "next/headers") return { cookies: async () => ({
    get: key => cookieJar.has(key) ? { value: cookieJar.get(key) } : undefined,
    set: (key, value) => cookieJar.set(key, value)
  }) };
  return original.call(this, name.startsWith("@/") ? path.resolve(__dirname, "..", name.slice(2)) : name, ...args);
};
require.extensions[".ts"] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 }
}).outputText,file);
const { POST } = require("../app/api/packages/[action]/route.ts");
const { database,catalogue,owns } = require("../lib/packages/store.ts");
const { session } = require("../lib/packages/session.ts");
const provider = new Map();
let outcome = "completed";
let captureRequests = 0;
global.fetch = async (address, options) => {
  const target = new URL(address);
  assert.equal(target.origin,"https://api-m.sandbox.paypal.com");
  if (target.pathname.endsWith("/token")) return Response.json({access_token:"test-token"});
  const [,id,action] = target.pathname.split("/orders")[1].split("/");
  if (!id) {
    const order = { id: randomUUID(), status: "CREATED", purchase_units: JSON.parse(options.body).purchase_units };
    order.links = [{rel:"payer-action",href:"https://www.sandbox.paypal.com/checkoutnow?token="+order.id}];
    provider.set(order.id,order);
    return Response.json(order);
  }
  const order = provider.get(id);
  if (action === "capture") {
    captureRequests++;
    if (outcome === "declined") return Response.json({details:[{issue:"INSTRUMENT_DECLINED"}]}, {status:422});
    order.status = "COMPLETED";
    const unit = order.purchase_units[0];
    unit.payments = {captures:[{id:randomUUID(),status:"COMPLETED",amount:outcome === "mismatch" ? {...unit.amount,value:"0.01"} : unit.amount}]};
    if (outcome === "timeout") throw new Error("Lost capture response");
  }
  return Response.json(order);
};
async function call(action, fields = {}, host = "localhost:3000") {
  const data = new FormData();
  Object.entries(fields).forEach(([k,v])=>data.set(k,v));
  const req = new Request("http://localhost:3000/api/packages/"+action,{method:"POST",headers:{origin:process.env.DEMO_APP_ORIGIN,host},body:data});
  const res = await POST(req,{params:Promise.resolve({action})});
  return {status:res.status,...await res.json()};
}
async function login(actor,mode="resume") {
  const result = await call("session",{actor,mode,key:process.env.DEMO_PRESENTER_KEY});
  assert.equal(result.status,200);
  return (await session()).user;
}
async function order(pkg) {
  const form = {id:pkg,price:"0",user_id:"other",status:"completed"};
  const [first,again] = await Promise.all([call("order",form),call("order",form)]);
  assert.equal(first.status,200);
  assert.equal(first.url,again.url);
  const remote = provider.get(new URL(first.url).searchParams.get("token"));
  assert.equal(remote.purchase_units[0].amount.value,"3.21");
  return { remote, id:remote.purchase_units[0].reference_id };
}
// Render the real catalogue with a fresh student snapshot, as on a page refresh.
async function cardActions(user) {
  require.extensions[".tsx"] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 }
  }).outputText,file);
  const { createElement } = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { CourseCatalogue } = require("../components/student/learning-plan/course-catalogue.tsx");
  const { readLearning } = require("../lib/learning/store.ts");
  const { learningActivityStatus } = require("../components/student/progress/progress-state.ts");
  const state = await readLearning(user);
  const html = renderToStaticMarkup(createElement(CourseCatalogue, {
    courses: state.assignedCourses ?? [], packages: await catalogue(), assessed: state.assessmentComplete,
    signedIn: true, paidAccess: await owns(user,"learning"), activityStatus: id => learningActivityStatus(state,id),
    careerGoal: "", completed: state.completedActivities.length, percent: 0, onOpen: () => {}
  }));
  return [...html.matchAll(/<article\b[\s\S]*?<\/article>/g)].map(([card]) => {
    const action = card.match(/>(Buy Course|Start Course|Continue Learning|Completed)(?:<svg|<\/button>|<\/a>)/);
    assert.ok(action, "Every course card has an action");
    return action[1];
  });
}
async function main() {
  const sql = database();
  assert.equal((await catalogue()).filter(p=>["free","starter","learning","project"].includes(p.id)).length,4);
  assert.deepEqual((await catalogue()).filter(p=>["free","starter"].includes(p.id)).map(p=>p.price),["0.00","0.00"]);
  assert.equal((await call("order",{id:"learning"})).status,403);
  assert.equal((await call("session",{actor:"admin",key:"wrong",mode:"resume"})).status,403);
  Object.assign(process.env, { NODE_ENV: "production", DEMO_LOCAL_STUDENT: "true" });
  assert.equal((await call("local-student")).status,403);
  process.env.NODE_ENV = "development";
  process.env.NETLIFY = "true";
  assert.equal((await call("local-student")).status,403);
  delete process.env.NETLIFY;
  assert.equal((await call("local-student", {}, "demo.netlify.app")).status,403);
  assert.equal((await call("local-student", {actor:"admin",space:"other",mode:"purchased"})).status,200);
  const local = await session();
  assert.equal(local.actor,"alex");
  assert.match(local.space,/^[a-f0-9-]{36}$/);
  assert.equal(await owns(local.user,"learning"),false);
  assert.equal((await call("local-student")).status,200);
  assert.equal((await session()).user,local.user);
  await login("admin");
  assert.equal((await call("local-student")).status,403);
  for (const id of ["learning"]) {
    const update = {id,description:"Test package",inclusions:"First\nSecond",price:"3.21"};
    assert.equal((await call("edit",update)).status,200);
    assert.equal((await catalogue()).find(p=>p.id===id).active,false);
    assert.equal((await call("edit",{...update,active:"on"})).status,200);
    assert.deepEqual((await catalogue()).find(p=>p.id===id).inclusions,["First","Second"]);
  }
  assert.equal((await call("edit",{id:"project",description:"Retired",inclusions:"None",price:"3.21"})).status,404);
  const alex = await login("alex");
  assert.equal((await call("edit")).status,403);
  assert.equal((await call("order",{id:"free"})).status,409);
  assert.equal((await call("order",{id:"project"})).status,409);
  assert.equal((await call("activity",{id:"planning",status:"started"})).status,403);
  const buyAll = Array(6).fill("Buy Course");
  assert.deepEqual(await cardActions(alex), buyAll);
  const learning = require("../lib/learning/actions.ts");
  await learning.recordLearning({type:"completeAssessment",answers:{data:1,analysis:0,communication:2,delivery:1},evidenceProvided:true});
  for (const id of ["planning","communication","updates"]) {
    await assert.rejects(() => learning.recordLearning({type:"startActivity",id}));
  }
  assert.deepEqual(await cardActions(alex), buyAll);
  const {remote,id} = await order("learning");
  assert.equal((await call("capture",{id})).status,"pending");
  assert.equal(await owns(alex,"learning"),false);
  await login("emma");
  assert.equal((await call("capture",{id})).status,409);
  await login("alex");
  remote.status = "APPROVED";
  outcome = "timeout";
  const results = await Promise.all([call("capture",{id}),call("capture",{id})]);
  assert.deepEqual(results.map(r=>r.status),["completed","completed"]);
  assert.equal(captureRequests,1);
  assert.equal((await sql`select * from ezra_demo.purchases where order_id=${id}`).length,1);
  assert.equal((await sql`select * from ezra_demo.course_progress where user_id=${alex}`).length,0);
  assert.equal(await owns((await session()).user,"learning"),true);
  const unlocked = ["Start Course","Start Course","Start Course","Buy Course","Buy Course","Buy Course"];
  assert.deepEqual(await cardActions(alex), unlocked);
  assert.equal((await call("order",{id:"learning"})).status,409);
  for (const status of ["started","completed"]) {
    assert.equal((await call("activity",{id:"planning",status})).status,status);
    assert.deepEqual(await cardActions(alex), ["Continue Learning",...unlocked.slice(1)]);
  }
  assert.equal(await owns(await login("emma"),"learning"),false);
  for (const mode of ["cancel","declined","mismatch"]) {
    const user = await login("emma","empty");
    const other = await order("learning");
    outcome = mode;
    other.remote.status = "APPROVED";
    const result = await call(mode==="cancel" ? "cancel":"capture",{id:other.id});
    assert.equal(result.status,mode==="cancel" ? "cancelled":mode==="declined" ? "failed":503);
    assert.equal(await owns(user,"learning"),false);
  }
  const paidCompany = await login("northstar","resume");
  assert.equal((await call("create-course")).status,403);
  assert.equal((await call("order",{id:"project"})).status,409);
  assert.equal((await call("session",{actor:"northstar",key:process.env.DEMO_PRESENTER_KEY,mode:"purchased"})).status,400);
  assert.equal((await call("session",{actor:"willow",key:process.env.DEMO_PRESENTER_KEY,mode:"cancelled"})).status,400);
  assert.equal(await owns(paidCompany,"project"),false);
  assert.equal(await owns(await login("willow"),"project"),false);
  assert.equal(await owns(await login("alex","cancelled"),"learning"),false);
  await login("admin");
  const courseId = "exercise-" + randomUUID();
  const newPackage = "package-" + randomUUID();
  assert.equal((await call("create-package",{id:newPackage,title:"Fictional practice package",description:"Demo",inclusions:"Exercise"})).status,200);
  const course = {id:courseId,title:"Fictional assigned course",description:"Demo lesson",scenario:"Review fictional totals",question:"What changed?",minutes:"15",package:newPackage};
  assert.equal((await call("create-course",course)).status,200);
  assert.equal((await call("assign",{id:courseId,student:"alex"})).status,200);
  const { readLearning } = require("../lib/learning/store.ts");
  const { recordLearning } = require("../lib/learning/actions.ts");
  const assignedStudent = await login("alex");
  const plan = await readLearning(assignedStudent);
  assert.equal(plan.assignedCourses.length,4);
  assert.equal(plan.assignedCourses.find(c=>c.id===courseId).title,course.title);
  await recordLearning({type:"completeAssessment",answers:{data:1,analysis:0,communication:2,delivery:1},evidenceProvided:true});
  await assert.rejects(()=>recordLearning({type:"startActivity",id:courseId}));
  await login("admin");
  assert.equal((await call("course",{...course,package:""})).status,200);
  await login("alex");
  await recordLearning({type:"startActivity",id:courseId});
  await recordLearning({type:"completeActivity",id:courseId});
  assert.deepEqual((await readLearning(assignedStudent)).completedActivities,[courseId]);
  assert.equal((await readLearning(await login("emma"))).completedActivities.includes(courseId),false);
  const credentials = {email: randomUUID() + "@example.test", password: "account-test-password"};
  const registration = {...credentials, "first-name":"River", "last-name":"Student", "confirm-password":credentials.password, agreement:"on"};
  assert.equal((await call("register-student", registration)).status,200);
  const registered = await session();
  assert.equal(registered.name,"River Student");
  assert.equal((await readLearning(registered.user)).assessmentComplete,false);
  await recordLearning({type:"completeAssessment", answers:{data:1,analysis:0,communication:2,delivery:1}, evidenceProvided:true});
  assert.equal((await call("register-student", {...registration,email:"second-" + credentials.email})).status,200);
  assert.equal((await readLearning((await session()).user)).assessmentComplete,false);
  cookieJar.clear();
  assert.equal((await call("login-student", {...credentials,password:"wrong"})).status,400);
  assert.equal(await session(),null);
  assert.equal((await call("login-student", {...credentials,email:credentials.email.toUpperCase()})).status,200);
  assert.equal((await session()).user,registered.user);
  assert.equal((await readLearning(registered.user)).assessmentComplete,true);
  const { listStudents, studentDetails } = require("../lib/admin/students.ts");
  const { DELETE } = require("../app/api/admin/students/[id]/route.ts");
  const { deletionDatabase } = require("../lib/admin/deletion-connection.ts");
  const missingId = randomUUID();
  await assert.rejects(() => sql`select ezra_profiles.delete_student_account(${missingId}::uuid,'integration')`, { code: "42501" });
  assert.equal((await deletionDatabase()`select ezra_profiles.delete_student_account(${missingId}::uuid,'integration') as outcome`)[0].outcome,"missing");
  const roleSql = require("postgres")(localRoleUrl("PACKAGE_TEST_OWNER_DATABASE_URL", "ezra_test"), {prepare:false,max:1});
  for (const role of ["anon","authenticated"]) {
    await roleSql`set role ${roleSql(role)}`;
    await assert.rejects(() => roleSql`select ezra_profiles.delete_student_account(${missingId}::uuid,'integration')`, {code:"42501"});
    await roleSql`reset role`;
  }
  await roleSql.end();
  const deleteAccount = (confirmation, id=registered.space) => DELETE(new Request("http://localhost:3000/api/admin/students/"+id,{
    method:"DELETE", headers:{origin:process.env.DEMO_APP_ORIGIN}, body:JSON.stringify({confirmation,operation:"permanent-delete"})
  }),{params:Promise.resolve({id})});
  const oldStudentCookie = [...cookieJar];
  assert.equal((await call("register-student",registration)).status,400);
  for (const role of ["student","northstar","admin"]) {
    if (role !== "student") await login(role);
    await assert.rejects(()=>listStudents("","",1), /NEXT_REDIRECT/);
    await assert.rejects(()=>studentDetails(registered.space), /NEXT_REDIRECT/);
    assert.equal((await deleteAccount("DELETE")).status,403);
  }
  const key = randomUUID();
  process.env.EZRA_STUDENT_ADMINS = JSON.stringify({integration:key});
  assert.equal((await call("admin-login",{administrator:"integration",key:"wrong"})).status,403);
  assert.equal((await call("admin-login",{administrator:"integration",key})).status,200);
  assert.equal((await listStudents(credentials.email,"active",1)).rows.length,2);
  assert.equal((await listStudents("River Student","",1)).rows.some(r=>r.id===registered.space),true);
  const fixtureEmail = randomUUID()+"@example.test";
  await sql`insert into ezra_profiles.student_accounts(id,email,salt,password_hash)
    select gen_random_uuid(),i::text || ${fixtureEmail},'fixture','fixture' from generate_series(1,21) i`;
  const first = await listStudents(fixtureEmail,"incomplete",1), second = await listStudents(fixtureEmail,"incomplete",2);
  assert.equal(first.rows.length,20);
  assert.equal(second.rows.length,1);
  assert.ok(!first.rows.some(r=>r.id===second.rows[0].id));
  await sql`update ezra_demo.learning_plans set interest_submitted=true where user_id=${registered.user}`;
  await sql`insert into ezra_demo.orders(user_id,package_id,provider,amount,currency) values(${registered.user},'learning','paypal-sandbox',1,'GBP')`;
  const details = await studentDetails(registered.space);
  assert.equal(details.student.assessment_complete,true);
  assert.equal(details.courses.length,3);
  assert.ok(!JSON.stringify(details).includes("password_hash"));
  assert.equal((await deleteAccount("delete")).status,400);
  assert.deepEqual(await studentDetails(registered.space),details);
  assert.equal((await deleteAccount("DELETE")).status,409);
  assert.deepEqual(await studentDetails(registered.space),details);
  await sql`update ezra_demo.learning_plans set interest_submitted=false where user_id=${registered.user}`;
  assert.equal((await deleteAccount("DELETE")).status,409);
  const target = (await listStudents("second-"+credentials.email,"",1)).rows[0];
  const owner = target.id+"/student";
  await sql`insert into ezra_demo.course_progress(user_id,activity_id,status) values(${owner},'planning','started')`;
  const {curricula}=require("../components/student/learning-plan/curriculum/index.ts");
  const lessons=curricula.planning.flatMap(module=>module.lessons.map(lesson=>lesson.id));
  const targetPractice={receipt:{reference:"EZT-2026-00000002",completedAt:new Date().toISOString(),pricePence:0},started:true,completed:lessons,certificate:{studentId:owner,reference:"TEST-CERT"}};
  await sql`insert into ezra_profiles.student_practice(student_id,course_id,record) values(${owner},'planning',${sql.json(targetPractice)})`;
  await sql`insert into ezra_profiles.student_practice_holds(student_id) values(${target.id}) on conflict do nothing`;
  const beforeDelete = await studentDetails(target.id);
  await assert.rejects(deletionDatabase().begin(async tx => {
    const [result] = await tx`select ezra_profiles.delete_student_account(${target.id},'integration') as outcome`;
    assert.equal(result.outcome,"deleted");
    await tx`select 1/0`;
  }),{code:"22012"});
  assert.deepEqual(await studentDetails(target.id),beforeDelete);
  assert.equal((await sql`select 1 from ezra_profiles.student_practice where student_id=${owner}`).length,1);
  assert.equal((await deleteAccount("DELETE",target.id)).status,200);
  assert.equal((await deleteAccount("DELETE",target.id)).status,404);
  assert.equal(await studentDetails(target.id),null);
  assert.equal((await sql`select 1 from ezra_profiles.student_practice where student_id=${owner}`).length,0);
  assert.equal((await listStudents(target.email,"",1)).rows.length,0);
  for (const table of ["ezra_profiles.student_profiles","ezra_demo.learning_plans","ezra_demo.course_assignments","ezra_demo.course_progress"]) {
    assert.equal((await sql`select 1 from ${sql(table)} where user_id=${owner}`).length,0);
  }
  assert.equal((await call("login-student",{...credentials,email:target.email})).status,400);
  const holdId = second.rows[0].id;
  await sql`insert into ezra_profiles.student_practice_holds(student_id) values(${holdId}) on conflict do nothing`;
  const holdOwner = holdId + "/student";
  const practiceRecord = {receipt:{reference:"EZT-2026-00000001",completedAt:new Date().toISOString(),pricePence:0},started:true,completed:["planning-1"],certificate:{studentId:holdOwner}};
  await sql`insert into ezra_profiles.student_practice(student_id,course_id,record) values(${holdOwner},'planning',${sql.json(practiceRecord)})`;
  assert.equal((await deleteAccount("DELETE",holdId)).status,200);
  assert.ok(await studentDetails(registered.space));
  assert.equal((await sql`select 1 from ezra_profiles.student_practice where student_id=${holdOwner}`).length,0);
  cookieJar.clear();
  for (const [name,value] of oldStudentCookie) cookieJar.set(name,value);
  assert.equal((await session()).user,registered.user);
  console.log("Student registration, listing, access, confirmation, retention, rollback and revocation checks passed.");
  console.log("Package integration checks passed with PostgreSQL and mocked Sandbox responses.");
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{ await database().end(); await require("../lib/admin/deletion-connection.ts").deletionDatabase().end(); });
