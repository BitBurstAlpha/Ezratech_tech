/* eslint-disable @typescript-eslint/no-require-imports -- Uses the existing isolated TypeScript test loader. */
require("./test-outcomes.cjs");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".tsx"] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }
).outputText, filename);
const { renderToBuffer } = require("@react-pdf/renderer");
const { CertificateDocument } = require("../components/student/learning-plan/certificate-document.tsx");
const temporary = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "ezra-cert-test-"));
process.env.TMPDIR = temporary;
const epoch = Date.now();
const prefix = epoch + "-" + randomUUID();
const student = { user: prefix + "/first", name: "Session Student", role: "student" };
let identity = student;
let assessed = false;
const heldAccounts = [];
const load = Module._load;
Module._load = function(name, ...args) {
  if (name === "server-only") return {};
  if (name === "next/headers") return { headers: async () => new Headers({host: "localhost"}) };
  if (name === "next/cache") return { revalidatePath() {} };
  if (name === "@/lib/packages/session") return { session: async () => identity };
  if (name === "@/lib/learning/store") return { readLearning: async () => ({assessmentComplete: assessed}) };
  if (name === "@/lib/student-profile/store") return { readProfile: async () => ({profile: {sections: {Overview: [{"Full name": "Profile Student"}]}}}) };
  if (name === "@/lib/packages/store") return { database: () => async (parts, ...values) => {
    const query = parts.join("?");
    if (query.includes("to_regclass('ezra_profiles.student_practice_holds')")) return [{ready:true}];
    if (query.includes("insert into ezra_profiles.student_practice_holds")) { heldAccounts.push(values[0]); return []; }
    throw Error("Unexpected practice database query");
  } };
  return load.call(this,name,...args);
};
Object.assign(process.env, { NODE_ENV:"development", DATABASE_URL:"test-profile-adapter", EZRA_COURSE_DEV_SESSION: prefix, EZRA_COURSE_RESET:"true" });
delete process.env.NETLIFY;
delete process.env.CONTEXT;
const { demoCatalogue } = require("../components/student/learning-plan/demo-catalogue.ts");
const { curricula } = require("../components/student/learning-plan/curriculum/index.ts");
const { savePractice } = require("../lib/certificates/actions.ts");
const { ownCertificate, developmentGeneration } = require("../lib/certificates/session.ts");
const { practiceCourses } = require("../lib/certificates/store.ts");
const refs = new Set();
async function exercise(course) {
  const lessons = curricula[course.key].flatMap(module => module.lessons);
  assert.equal(lessons.length,6);
  const save = event => savePractice(identity.user,course.key,event);
  assert.equal(await ownCertificate(course.key),null);
  await assert.rejects(() => save({type:"lesson",lesson:lessons[0].id}));
  await save({type:"enrol"});
  await assert.rejects(() => save({type:"lesson",lesson:"unknown"}));
  for (const lesson of lessons.slice(0,5)) {
    const {record} = await save({type:"lesson",lesson:lesson.id});
    assert.equal(record.certificate,null);
  }
  assert.equal(await ownCertificate(course.key),null);
  const results = await Promise.all([0,1].map(() => save({type:"lesson",lesson:lessons[5].id})));
  assert.equal(results.filter(result => result.issued).length,1);
  const cert = await ownCertificate(course.key);
  assert.equal(cert.name,"Profile Student");
  assert.equal(cert.studentId,identity.user);
  assert.equal(cert.title,course.title);
  assert.equal(cert.description,course.description);
  assert.equal(cert.minutes,lessons.reduce((sum,l) => sum+l.minutes,0));
  assert.equal(cert.courseId,course.key);
  assert.ok(Date.now()-Date.parse(cert.completedAt)<60_000);
  assert.equal(cert.issuedAt,cert.completedAt);
  assert.ok(!refs.has(cert.reference));
  refs.add(cert.reference);
  assert.deepEqual(practiceCourses(prefix,identity.user)[course.key].certificate,cert);
  assert.deepEqual(await ownCertificate(course.key),cert);
  const pdf = (await renderToBuffer(CertificateDocument({record:cert}))).toString("latin1");
  assert.ok(pdf.startsWith("%PDF-"));
  assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length,1);
  const bounds = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
  assert.ok(bounds && Math.abs(Number(bounds[1])-841.89)<0.1 && Math.abs(Number(bounds[2])-595.28)<0.1);

}
async function run() {
  await assert.rejects(() => savePractice(student.user,"planning",{type:"enrol"}));
  assessed = true;
  for (const course of demoCatalogue) await exercise(course);
  identity = {...student,user:prefix + "/second"};
  assert.deepEqual(practiceCourses(prefix,identity.user),{});
  await assert.rejects(() => savePractice(student.user,"planning",{type:"enrol"}));
  await exercise(demoCatalogue[0]);
  identity = student;
  assessed = false;
  assert.equal(await ownCertificate("planning"),null);
  assessed = true;
  assert.ok(await ownCertificate("planning"));
  const accountId = randomUUID();
  identity = { actor:"student", role:"student", space:accountId, user:accountId+"/student", name:"Registered Student" };
  assessed = false;
  await assert.rejects(() => savePractice(identity.user,"planning",{type:"enrol"}));
  assert.deepEqual(heldAccounts,[]);
  assessed = true;
  await assert.rejects(() => savePractice("another/student","planning",{type:"enrol"}));
  assert.deepEqual(heldAccounts,[]);
  await savePractice(identity.user,"planning",{type:"enrol"});
  assert.deepEqual(heldAccounts,[accountId]);
  identity = student;
  process.env.EZRA_COURSE_DEV_SESSION = (epoch+1) + "-" + randomUUID();
  assert.equal(await ownCertificate("planning"),null);
  assert.deepEqual(practiceCourses(prefix,student.user),{});
  assert.equal(developmentGeneration("public.example"),undefined);
  process.env.NODE_ENV = "production";
  assert.equal(developmentGeneration("localhost"),undefined);
  console.log("Certificate checks passed for six curricula, session and assessment guards, practice hold identity, saved profile names, duplicate submissions, independent students and development reset.");
}
run().catch(error => { console.error(error); process.exitCode=1; }).finally(() => fs.rmSync(temporary,{recursive:true,force:true}));
