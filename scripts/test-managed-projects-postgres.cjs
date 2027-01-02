/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript service test loader. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const postgres = require('postgres');
const { randomUUID } = require('node:crypto');

const target = new URL(process.env.PROJECT_TEST_DATABASE_URL || '');
assert.equal(target.hostname, '127.0.0.1');
assert.ok(/^554[0-9]{2}$/.test(target.port));
assert.ok(['/ezra_r5_test','/ezra_r5_m6_test'].includes(target.pathname));
assert.equal(target.username, 'ezra_checkout');
process.env.DATABASE_URL = target.href;
let actor = null;
const original = Module._load;
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name === '@/lib/packages/session') return { session: async () => actor,
    managementAdministrator: current => current?.role === 'admin' ? 'staff_test' : null };
  const resolved = name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name;
  return original.call(this, resolved, ...args);
};
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText, file);
const { database } = require('../lib/packages/store.ts');
const { saveProjectDraft, submitProject, listSMEProjects, getSMEProject, reviewProject, startProjectReview, setProjectAvailability } = require('../lib/projects/store.ts');
const { listAdminProjectQueue, adminProjectCounts, getAdminProjectDetails, listAdminSMEs, getAdminSME } = require('../lib/projects/admin.ts');
const { listSupervisors, getSupervisor, updateSupervisor, removeSupervisor } = require('../lib/sme/supervisors.ts');

const root = postgres(`postgres://127.0.0.1:${target.port}${target.pathname}`, { ssl: false });
const ids = { a: randomUUID(), b: randomUUID(), ca: randomUUID(), cb: randomUUID(), supervisor: randomUUID(), alternate: randomUUID(), other: randomUUID() };
const input = { title: 'Integration Project', description: 'Analyse service reporting.', category: 'Data Analysis',
  required_skills: ['SQL'], objectives: ['Summarise trends'], deliverables: ['Report'], duration_weeks: 4,
  starts_on: '2027-06-01', ends_on: '2027-07-01', application_deadline: '2027-05-01', capacity: 2,
  primary_supervisor_id: ids.supervisor };
const assignedInput = { ...input, primary_supervisor_id: ids.alternate };
let projectId;
async function fixture() {
  await root`insert into ezra_profiles.sme_accounts(id,email,full_name,salt,password_hash) values
    (${ids.a},${`r5-${ids.a}@example.test`},'Integration One','x','x'),
    (${ids.b},${`r5-${ids.b}@example.test`},'Integration Two','x','x')`;
  await root`insert into ezra_profiles.companies(id,owner_account_id,name) values
    (${ids.ca},${ids.a},'Integration One'),(${ids.cb},${ids.b},'Integration Two')`;
  await root`insert into ezra_profiles.supervisors(id,company_id,name,email,job_title,department) values
    (${ids.supervisor},${ids.ca},'Lead',${`lead-${ids.a}@example.test`},'Manager','IT'),
    (${ids.alternate},${ids.ca},'Alternate',${`alternate-${ids.a}@example.test`},'Lead','IT'),
    (${ids.other},${ids.cb},'Other Company',${`other-${ids.b}@example.test`},'Lead','IT')`;
}
async function cleanup() {
  if (projectId) {
    await root`delete from ezra_profiles.project_working_drafts where project_id=${projectId}`;
    await root`delete from ezra_profiles.project_approval_history where project_id=${projectId}`;
    await root`delete from ezra_profiles.project_supervisor_history where project_id=${projectId}`;
    await root`delete from ezra_profiles.project_revisions where project_id=${projectId}`;
    await root`delete from ezra_profiles.sme_projects where id=${projectId}`;
  }
  await root`delete from ezra_profiles.supervisors where id in (${ids.supervisor},${ids.alternate},${ids.other})`;
  await root`delete from ezra_profiles.companies where id in (${ids.ca},${ids.cb})`;
  await root`delete from ezra_profiles.sme_accounts where id in (${ids.a},${ids.b})`;
}
(async () => {
  try {
    await fixture();
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    projectId = await saveProjectDraft(null, { ...input, title: 'Saved draft' });
    assert.equal((await getSMEProject(projectId)).working.title, 'Saved draft');
    assert.equal((await getSMEProject(projectId)).project.primary_supervisor_id, ids.supervisor);
    assert.equal((await getSupervisor(ids.supervisor)).projectCount, 1);
    assert.equal((await getSupervisor(ids.supervisor)).projects[0].title, 'Saved draft');
    assert.equal((await listSMEProjects()).length, 1);
    assert.equal((await getSMEProject(projectId)).project.status, 'draft');
    await assert.rejects(() => listAdminProjectQueue('pending', '', 1));
    await assert.rejects(() => adminProjectCounts());
    await assert.rejects(() => listAdminSMEs());
    actor = { role: 'student', actor: 'student', space: randomUUID() };
    await assert.rejects(() => reviewProject(projectId, 1, 'approved', 'Not authorised'));
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    assert.equal((await listAdminProjectQueue('pending', '', 1)).total, 0);
    assert.equal((await listAdminProjectQueue('all', '', 1)).total, 0);
    const initialCounts = await adminProjectCounts();
    const [companyCount] = await root`select count(*)::int as count from ezra_profiles.companies`;
    assert.equal(initialCounts.totalSMEs, companyCount.count);
    assert.equal(initialCounts.totalProjects, 1);
    assert.equal(initialCounts.drafts, 1);
    assert.equal(initialCounts.activeSupervisors, 3);
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    await assert.rejects(() => saveProjectDraft(projectId, { ...input, primary_supervisor_id: ids.other }));
    await updateSupervisor(ids.alternate, { name: 'Alternate', email: `alternate-${ids.a}@example.test`,
      jobTitle: 'Lead', department: 'IT', phone: null, active: false });
    assert.equal((await getSupervisor(ids.alternate)).active, false);
    await assert.rejects(() => saveProjectDraft(projectId, assignedInput));
    await updateSupervisor(ids.alternate, { name: 'Alternate', email: `alternate-${ids.a}@example.test`,
      jobTitle: 'Lead', department: 'IT', phone: null, active: true });
    await saveProjectDraft(projectId, { ...assignedInput, title: 'Edited draft' });
    assert.equal((await getSMEProject(projectId)).working.title, 'Edited draft');
    assert.equal((await getSMEProject(projectId)).project.primary_supervisor_id, ids.alternate);
    assert.equal((await listSupervisors()).find(item => item.id === ids.alternate).projectCount, 1);
    actor = { role: 'sme', actor: 'sme', space: ids.b };
    assert.equal((await listSMEProjects()).length, 0);
    assert.equal(await getSMEProject(projectId), null);
    await assert.rejects(() => saveProjectDraft(projectId, input));
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    assert.equal(await submitProject(projectId, assignedInput), projectId);
    assert.equal((await getSMEProject(projectId)).pending.revision, 1);
    assert.equal((await getSupervisor(ids.alternate)).history[0].revision, 1);
    await assert.rejects(() => removeSupervisor(ids.alternate));
    await assert.rejects(() => saveProjectDraft(projectId, input));
    await assert.rejects(() => reviewProject(projectId, 1, 'approved', 'Approved'));
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    assert.equal((await listAdminProjectQueue('pending', '', 1)).total, 1);
    assert.equal((await listAdminProjectQueue('pending', 'Integration', 1)).total, 1);
    assert.equal((await listAdminProjectQueue('pending', 'Other Company', 1)).total, 0);
    assert.equal((await listAdminProjectQueue('approved', '', 1)).total, 0);
    assert.equal((await listAdminProjectQueue('all', '', 1)).total, 1);
    assert.equal((await adminProjectCounts()).pending, 1);
    assert.equal((await adminProjectCounts()).pendingApprovals, 1);
    const details = await getAdminProjectDetails(projectId);
    assert.equal(details.project.company_name, 'Integration One');
    assert.equal(details.revisions[0].payload.title, input.title);
    assert.equal(details.project.supervisor_name, 'Alternate');
    assert.equal(details.revisions[0].payload.primary_supervisor_id, ids.alternate);
    assert.equal((await getAdminSME(ids.ca)).projects.length, 1);
    const smeOverview = await listAdminSMEs('Integration One');
    assert.equal(smeOverview.total, 1);
    assert.ok(smeOverview.rows.some(item => item.id === ids.ca && item.pending_count === 1 && item.active_supervisors === 2));
    assert.equal((await listAdminSMEs('Integration One',2)).rows.length,0);
    await startProjectReview(projectId, 1);
    assert.equal((await listAdminProjectQueue('under_review', '', 1)).total, 1);
    await assert.rejects(() => startProjectReview(projectId, 1));
    await reviewProject(projectId, 1, 'changes_requested', 'Clarify the objective.');
    assert.equal((await listAdminProjectQueue('changes_requested', '', 1)).total, 1);
    await assert.rejects(() => reviewProject(projectId, 1, 'approved', 'Conflict'));
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    assert.equal((await getSMEProject(projectId)).history[0].feedback, 'Clarify the objective.');
    assert.equal((await getSMEProject(projectId)).project.latest_review_decision, 'changes_requested');
    await saveProjectDraft(projectId, { ...assignedInput, title: 'Corrected draft' });
    assert.equal((await getSMEProject(projectId)).working.title, 'Corrected draft');
    await submitProject(projectId, { ...assignedInput, title: 'Corrected draft' });
    assert.equal((await getSMEProject(projectId)).pending.revision, 2);
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    await assert.rejects(() => reviewProject(projectId, 1, 'approved', 'Stale revision'));
    await reviewProject(projectId, 2, 'approved', 'Ready.');
    assert.equal((await adminProjectCounts()).approved, 1);
    assert.equal((await adminProjectCounts()).published, 1);
    assert.equal((await listAdminProjectQueue('approved', '', 1)).total, 1);
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    assert.equal((await getSMEProject(projectId)).project.published, true);
    await submitProject(projectId, { ...input, title: 'Future revision' });
    const pending = await getSMEProject(projectId);
    assert.equal(pending.project.title, 'Corrected draft');
    assert.equal(pending.project.published, true);
    assert.equal(pending.project.primary_supervisor_id, ids.alternate);
    assert.equal(pending.pending.payload.title, 'Future revision');
    assert.equal(pending.pending.payload.primary_supervisor_id, ids.supervisor);
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    assert.equal((await listAdminProjectQueue('pending', '', 1)).total, 1);
    const revisionCounts = await adminProjectCounts();
    assert.equal(revisionCounts.totalProjects, 1);
    assert.equal(revisionCounts.pendingApprovals, 1);
    assert.equal(revisionCounts.published, 1);
    await reviewProject(projectId, 3, 'rejected', 'Insufficient scope.');
    assert.equal((await adminProjectCounts()).rejectedSubmissions, 1);
    assert.equal((await adminProjectCounts()).totalProjects, 1);
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    assert.equal((await getSMEProject(projectId)).project.title, 'Corrected draft');
    assert.equal((await getSMEProject(projectId)).project.published, true);
    await submitProject(projectId, { ...input, title: 'Approved revision' });
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    await reviewProject(projectId, 4, 'approved', 'Revised scope accepted.');
    assert.equal((await getAdminProjectDetails(projectId)).project.title, 'Approved revision');
    assert.equal((await getAdminProjectDetails(projectId)).project.primary_supervisor_id, ids.supervisor);
    actor = { role: 'sme', actor: 'sme', space: ids.a };
    assert.equal((await getSupervisor(ids.alternate)).history.length, 2);
    await assert.rejects(() => removeSupervisor(ids.supervisor));
    await assert.rejects(() => removeSupervisor(ids.alternate));
    actor = { role: 'admin', actor: 'admin', space: 'staff-test' };
    assert.equal((await adminProjectCounts()).approved, 1);
    await setProjectAvailability(projectId, 'applications_closed');
    assert.equal((await adminProjectCounts()).closed, 1);
    await setProjectAvailability(projectId, 'archived');
    assert.equal((await adminProjectCounts()).archived, 1);
    assert.equal((await adminProjectCounts()).published, 0);
    console.log('PASS managed/Admin projects and analytics: lifecycle, revision counts, SME pagination, rejected submissions, closing and archiving.');
  } finally {
    actor = null;
    await cleanup();
    await database().end({ timeout: 2 });
    await root.end({ timeout: 2 });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
