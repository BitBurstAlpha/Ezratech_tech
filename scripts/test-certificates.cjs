/* eslint-disable @typescript-eslint/no-require-imports */
require("./test-outcomes.cjs");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { randomUUID } = require("node:crypto");
const rows = new Map();
let identity = { user: randomUUID() + "/student", name: "Student", role: "student", actor: "student", space: randomUUID() };
let assessed = false;
let dbFailure = false;
let held = 0;
let queue = Promise.resolve();
function sql(parts, ...values) {
  if (dbFailure) throw Error("connection timeout: private details");
  const query = parts.join("?").replace(/\s+/g," ").toLowerCase();
  if (query.includes("to_regclass(")) return Promise.resolve([{ready:true}]);
  if (query.includes("course_student_ready(")) return Promise.resolve([{ready:true}]);
  if (query.includes("student_practice_holds")) { held++; return Promise.resolve([]); }
  if (query.includes("student_practice where student_id=") && query.includes("select course_id")) {
    return Promise.resolve([...rows.entries()].filter(([key]) => key.startsWith(values[0]+":"))
      .map(([key,record]) => ({ course_id:key.split(":")[1], record:structuredClone(record) })));
  }
  if (query.includes("insert into ezra_profiles.student_practice")) {
    const key=values[0]+":"+values[1];
    if (!rows.has(key)) rows.set(key,structuredClone(values[2]));
    return Promise.resolve([]);
  }
  if (query.includes("select record from ezra_profiles.student_practice")) {
    const record=rows.get(values[0]+":"+values[1]);
    return Promise.resolve(record ? [{record:structuredClone(record)}] : []);
  }
  if (query.includes("update ezra_profiles.student_practice")) {
    rows.set(values[1]+":"+values[2],structuredClone(values[0]));
    return Promise.resolve([]);
  }
  throw Error("Unexpected SQL: "+query);
}
sql.json = value => value;
sql.begin = task => {
  const result=queue.then(() => task(sql));
  queue=result.catch(() => {});
  return result;
};
const original = Module._load;
Module._load = function(name,...args) {
  if (name === "server-only") return {};
  if (name === "next/headers") return {headers:async()=>new Headers({host:"production.example"})};
  if (name === "next/cache") return {revalidatePath() {}};
  if (name === "@/lib/packages/session") return {session:async()=>identity};
  if (name === "@/lib/learning/store") return {readLearning:async()=>({assessmentComplete:assessed})};
  if (name === "@/lib/student-profile/store") return {readProfile:async()=>({profile:{sections:{Overview:[{"Full name":"Profile Student"}]}}})};
  if (name === "@/lib/packages/store") return {database:()=>sql};
  return original.call(this,name,...args);
};
process.env.DATABASE_URL="test-only";
const {savePractice}=require("../lib/certificates/actions.ts");
const {practiceCourses}=require("../lib/certificates/store.ts");
const {ownCertificate}=require("../lib/certificates/session.ts");
const {demoCatalogue}=require("../components/student/learning-plan/demo-catalogue.ts");
const {curricula}=require("../components/student/learning-plan/curriculum/index.ts");
async function run() {
  const course=demoCatalogue[0].key;
  const lessons=curricula[course].flatMap(module=>module.lessons);
  const save=event=>savePractice(identity.user,course,event);
  assert.equal((await save({type:"enrol"})).error,"Sign in as the assessed student to continue.");
  assessed=true;
  assert.equal((await save({type:"lesson",lesson:lessons[0].id})).error,"Complete demo checkout to save lesson progress.");
  assert.equal((await practiceCourses("persistent",identity.user))[course],undefined);
  const checked=await Promise.all(Array.from({length:8},()=>save({type:"enrol"})));
  assert.equal(new Set(checked.map(value=>value.record.receipt.reference)).size,1);
  const first=await save({type:"lesson",lesson:lessons[0].id});
  assert.equal(first.error,null);
  await Promise.all(lessons.slice(1).map(lesson=>save({type:"lesson",lesson:lesson.id})));
  const duplicate=await Promise.all(Array.from({length:5},()=>save({type:"lesson",lesson:lessons.at(-1).id})));
  assert.equal(duplicate.filter(value=>value.issued).length,0);
  assert.equal((await ownCertificate(course)).studentId,identity.user);
  assert.equal((await practiceCourses("other-instance",identity.user))[course].completed.length,lessons.length);
  const previous=identity;
  identity={...identity,user:randomUUID()+"/student"};
  assert.equal((await practiceCourses("persistent",identity.user))[course],undefined);
  assert.equal((await save({type:"lesson",lesson:lessons[0].id})).error,"Complete demo checkout to save lesson progress.");
  assert.equal((await savePractice(previous.user,course,{type:"enrol"})).error,"Sign in as the assessed student to continue.");
  identity=null;
  assert.equal((await savePractice(previous.user,course,{type:"enrol"})).error,"Sign in as the assessed student to continue.");
  identity=previous;
  dbFailure=true;
  await assert.rejects(()=>save({type:"enrol"}),/private details/);
  dbFailure=false;
  assert.equal((await practiceCourses("persistent",identity.user))[course].completed.length,lessons.length);
  assert.ok(held>0);
  console.log("Practice checks passed: assessment, checkout, concurrent duplicates, lessons, persistence model, isolation, session, database failure.");
}
run().catch(error=>{console.error(error);process.exitCode=1;});
