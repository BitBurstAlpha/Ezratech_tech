/* eslint-disable @typescript-eslint/no-require-imports -- Use the project's isolated TypeScript loader. */
require("./test-outcomes.cjs");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { randomUUID } = require("node:crypto");
const url = new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.username, "ezra_checkout");
assert.equal(url.pathname, "/ezra_package_test");
process.env.DATABASE_URL = url.href;
process.env.DEMO_SESSION_SECRET = randomUUID();
process.env.EZRA_STUDENT_ADMINS = JSON.stringify({ tester: randomUUID() });
const jar = new Map();
const original = Module._load;
Module._load = function (name, ...args) {
  if (name === "server-only") return {};
  if (name === "next/headers")
    return {
      cookies: async () => ({
        get: (k) => jar.get(k),
        set: (k, value) => jar.set(k, { value }),
      }),
    };
  return original.call(this, name, ...args);
};
const { issue } = require("../lib/packages/session.ts");
const { database } = require("../lib/packages/store.ts");
const {
  readDirectory,
  changeDirectory,
} = require("../lib/directory/actions.ts");
const {readStudentSkills,readAdminSkills,manageSkill,setRoleSkill}=require("../lib/directory/skills-actions.ts");
const {withSkillActor,syncStudentSkills}=require("../lib/directory/skill-store.ts");
const runId = randomUUID();
async function change(action, values, expected = true) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  const result = await changeDirectory(action, form);
  assert.equal(result.ok, expected, action + " · " + result.message);
}
async function run() {
  const staff = () => issue("admin", "staff-tester");
  const sme = () => issue("northstar", runId);
  const student = () => issue("emma", runId);
  await change("department", { title: "Anonymous department" }, false);
  await change("role", { title: "Anonymous role" }, false);
  await issue("admin", runId);
  await assert.rejects(readDirectory("admin"));
  await change("department", { title: "Presenter department" }, false);
  await staff();
  const skillDirectory=await readAdminSkills();
  const known=Object.fromEntries(skillDirectory.skills.map(skill=>[skill.name,skill.id]));
  const roleDirectory=await readDirectory("admin");
  const roleId=name=>roleDirectory.roles.find(role=>role.title===name)?.id;
  for(const [role,expected] of [["Frontend Developer","React"],["Backend Developer","Node.js"],["Data Analyst","Power BI"]])
    assert(skillDirectory.mappings.some(mapping=>mapping.job_role_id===roleId(role)&&mapping.skill_id===known[expected]));
  await student();
  await assert.rejects(readAdminSkills);
  assert.equal((await manageSkill(new FormData())).ok,false);
  assert.equal((await setRoleSkill(roleId("Backend Developer"),known.React,true)).ok,false);
  await change("select",{id:roleId("Frontend Developer")});
  let studentSkills=await readStudentSkills();
  assert(studentSkills.skills.some(skill=>skill.name==="React"));
  await withSkillActor("student",(sql,user)=>syncStudentSkills(sql,user,["JavaScript","React"]));
  await change("select",{id:roleId("Backend Developer")});
  studentSkills=await readStudentSkills();
  assert(studentSkills.skills.some(skill=>skill.name==="Node.js"));
  assert(studentSkills.selected.some(skill=>skill.name==="JavaScript"));
  assert(studentSkills.selected.some(skill=>skill.name==="React"));
  await change("select",{id:roleId("Data Analyst")});
  assert((await readStudentSkills()).skills.some(skill=>skill.name==="Power BI"));
  assert((await readStudentSkills()).selected.some(skill=>skill.name==="React"));
  await staff();
  const skillName="Accessibility Testing "+runId;
  const form=new FormData();form.set("name",skillName);form.set("category","Quality");form.set("active","on");
  assert.equal((await manageSkill(form)).ok,true);
  assert.equal((await manageSkill(form)).ok,false);
  const newSkill=(await readAdminSkills()).skills.find(skill=>skill.name===skillName);
  assert.equal((await setRoleSkill(roleId("Frontend Developer"),newSkill.id,true)).ok,true);
  assert.equal((await setRoleSkill(roleId("Backend Developer"),newSkill.id,true)).ok,true);
  assert.equal((await readAdminSkills()).mappings.filter(mapping=>mapping.skill_id===newSkill.id).length,2);
  const editSkill=new FormData();editSkill.set("id",newSkill.id);editSkill.set("name",skillName+" Updated");editSkill.set("category","Quality");
  assert.equal((await manageSkill(editSkill)).ok,true);
  assert.equal((await readAdminSkills()).skills.find(skill=>skill.id===newSkill.id).is_active,false);
  editSkill.set("active","on");
  assert.equal((await manageSkill(editSkill)).ok,true);
  assert.equal((await readAdminSkills()).skills.find(skill=>skill.id===newSkill.id).is_active,true);
  assert.equal((await setRoleSkill(roleId("Frontend Developer"),newSkill.id,false)).ok,true);
  await change(
    "department",
    { id: randomUUID(), title: "Missing department" },
    false,
  );
  await change(
    "role",
    { id: randomUUID(), title: "Missing role", department: randomUUID() },
    false,
  );
  const departmentTitle = "Test " + runId;
  await change("department", { title: departmentTitle, active: "on" });
  const dept = (await readDirectory("admin")).departments.find(
    (d) => d.name === departmentTitle,
  ).id;
  await change("department", {
    id: dept,
    title: departmentTitle,
    description: "Updated",
    active: "on",
  });
  await change("role", { department: dept, title: "Engineer", active: "on" });
  await change(
    "role",
    { department: dept, title: " engineer ", active: "on" },
    false,
  );
  await change(
    "role",
    { department: "", title: "Unassigned", active: "on" },
    false,
  );
  const role = (await readDirectory("admin")).roles.find(
    (r) => r.department_id === dept,
  );
  await change("role", {
    id: role.id,
    department: dept,
    title: "Software engineer",
    active: "on",
  });
  // Distinct titles may have the same URL-friendly spelling.
  await change("role", {
    department: dept,
    title: "C++ Specialist",
    active: "on",
  });
  await change("role", {
    department: dept,
    title: "C# Specialist",
    active: "on",
  });
  for (const [actor, audience] of [
    ["northstar", "sme"],
    ["emma", "student"],
  ]) {
    await issue(actor, runId);
    for (const [action, id] of [
      ["department", dept],
      ["role", role.id],
    ]) {
      await change(action, { title: "Unauthorised", department: dept }, false);
      await change(
        action,
        { id, title: "Unauthorised", department: dept },
        false,
      );
    }
    await database().begin(async (sql) => {
      await sql`select set_config('ezra.directory_actor',${audience},true),set_config('ezra.directory_user',${runId + "/" + actor},true)`;
      assert.equal(
        (
          await sql`update ezra_demo.departments set name='Unauthorised' where id=${dept}`
        ).count,
        0,
      );
      assert.equal(
        (
          await sql`update ezra_demo.job_roles set title='Unauthorised' where id=${role.id}`
        ).count,
        0,
      );
    });
  }
  await sme();
  await assert.rejects(
    database().begin(async (sql) => {
      await sql`select set_config('ezra.directory_actor','sme',true),set_config('ezra.directory_user',${runId + "/northstar"},true)`;
      await sql`insert into ezra_demo.job_roles(department_id,title,slug) values(${dept},'Denied','denied')`;
    }),
    (e) => e.code === "42501",
  );
  await change("role", { title: "Denied", department: dept }, false);
  await assert.rejects(readDirectory("admin"));
  assert((await readDirectory("sme")).roles.some((r) => r.id === role.id));
  for (const title of [
    "Software engineer",
    "A new role",
    "A new role",
    "Rejected role",
  ])
    await change("request", {
      department: dept,
      title,
      description: "Needed for project delivery",
    });
  await staff();
  const requests = (await readDirectory("admin")).requests.filter(
    (r) => r.company_id === runId + "/northstar",
  );
  assert.equal(requests.length, 4);
  await Promise.all(
    requests.map((r) =>
      change(r.proposed_role_title === "Rejected role" ? "reject" : "approve", {
        id: r.id,
        description: "Reviewed",
      }),
    ),
  );
  await change("approve", { id: requests[0].id }, false);
  const directory = await readDirectory("admin");
  assert.equal(
    directory.roles.filter((r) => r.department_id === dept).length,
    4,
  );
  assert.equal(
    directory.requests.filter(
      (r) => r.company_id === runId + "/northstar" && r.status === "approved",
    ).length,
    3,
  );
  await student();
  await assert.rejects(readDirectory("admin"));
  await change("approve", { id: requests[0].id }, false);
  await change("select", { id: role.id });
  assert.equal((await readDirectory("student")).selected, role.id);
  await issue("alex", runId);
  assert.equal((await readDirectory("student")).selected, "");
  await staff();
  await change("role", {
    id: role.id,
    department: dept,
    title: "Software engineer",
  });
  await student();
  await change("select", { id: role.id }, false);
  await staff();
  await change("department", { id: dept, title: departmentTitle });
  await sme();
  assert(!(await readDirectory("sme")).departments.some((d) => d.id === dept));
  assert(
    !(await readDirectory("sme")).roles.some((r) => r.department_id === dept),
  );
  await change(
    "request",
    { department: dept, title: "Inactive", description: "Test" },
    false,
  );
  console.log(
    "PASS directory management, request history, concurrent approvals, access policies and student ownership",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => database().end());
