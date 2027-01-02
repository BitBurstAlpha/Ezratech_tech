/* eslint-disable @typescript-eslint/no-require-imports -- Local-only database fixture. */
const assert = require('node:assert/strict');
const postgres = require('postgres');

const url = new URL(process.env.LOCAL_PREVIEW_DATABASE_URL || '');
assert.equal(url.hostname, '127.0.0.1', 'Local PostgreSQL required');
assert.equal(url.port, '55445', 'Expected the isolated Milestone 5 cluster');
assert.equal(url.pathname, '/ezra_r5_test', 'Expected the isolated Milestone 5 database');
assert.equal(url.password, '', 'Do not use a credentialed database URL');
const email = process.env.LOCAL_PREVIEW_SME_EMAIL;
assert.ok(email && email.endsWith('@example.test'), 'Select an existing local SME test account');
const reviewer = process.env.LOCAL_PREVIEW_ADMIN_ID;
assert.match(reviewer || '', /^[a-z0-9_]{1,64}$/, 'Select a configured local staff ID');

const db = postgres(url.href, { ssl: false });
const titles = [
  'LOCAL PREVIEW: Reporting Dashboard',
  'LOCAL PREVIEW: Service Research',
  'LOCAL PREVIEW: Workflow Analysis',
];
const supervisors = [
  ['LOCAL PREVIEW: Amina Hart', 'local-preview-supervisor-1@example.invalid'],
  ['LOCAL PREVIEW: Ben Okafor', 'local-preview-supervisor-2@example.invalid'],
  ['LOCAL PREVIEW: Cara Patel', 'local-preview-supervisor-3@example.invalid'],
];

async function main() {
  const [account] = await db`select a.id as account_id,c.id as company_id,c.name
    from ezra_profiles.sme_accounts a join ezra_profiles.companies c on c.owner_account_id=a.id
    where a.email=${email}`;
  assert.ok(account, 'Existing SME and company relationship required');
  const existing = await db`select count(*)::int as count from ezra_profiles.sme_projects where company_id=${account.company_id}`;
  assert.ok(existing.length, 'Project migration required');
  const ids = [];
  for (const [name, address] of supervisors) {
    const [row] = await db`insert into ezra_profiles.supervisors(company_id,name,email,job_title,department,active)
      values(${account.company_id},${name},${address},'Project Supervisor','Operations',true)
      on conflict(company_id,email) do update set active=true returning id`;
    ids.push(row.id);
  }
  for (let index = 0; index < titles.length; index++) {
    const [prior] = await db`select id from ezra_profiles.sme_projects where company_id=${account.company_id} and title=${titles[index]}`;
    if (prior) continue;
    const payload = { title: titles[index], description: 'Local test project for the Requirement 5 browser preview.',
      category: 'Business Analysis', required_skills: ['Research', 'Communication'],
      objectives: ['Investigate the current workflow'], deliverables: ['Findings report'],
      duration_weeks: 6, starts_on: '2027-07-01', ends_on: '2027-08-12',
      application_deadline: '2027-06-20', capacity: 2, primary_supervisor_id: ids[index] };
    await db.begin(async tx => {
      await tx`select set_config('app.sme_account_id',${account.account_id},true)`;
      const [created] = index === 0
        ? await tx`select ezra_profiles.save_sme_project_draft(null,${account.company_id},${tx.json(payload)}::jsonb) as id`
        : await tx`select ezra_profiles.submit_sme_project(null,${account.company_id},${tx.json(payload)}::jsonb) as id`;
      if (index === 2) {
        await tx`select set_config('ezra.project_admin','true',true)`;
        await tx`select set_config('ezra.project_admin_id',${reviewer},true)`;
        await tx`select ezra_profiles.decide_sme_project(${created.id},1,'approved','Approved for local preview')`;
      }
    });
  }
  const rows = await db`select title,status,published from ezra_profiles.sme_projects
    where company_id=${account.company_id} and title = any(${titles}) order by title`;
  console.log('Local preview company:', account.name);
  console.log('Local preview supervisors:', ids.length);
  console.log('Local preview project states:', rows.map(row => `${row.status}${row.published ? ' (published)' : ''}`).join(', '));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.end({ timeout: 2 }));
