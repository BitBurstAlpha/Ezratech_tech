/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript test loader. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');

// Validate the entire connection target before importing any code that can open a pool.
assert.ok(process.env.PACKAGE_TEST_DATABASE_URL, 'Set PACKAGE_TEST_DATABASE_URL to the isolated local test database.');
const url = new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '55439');
assert.equal(url.pathname, '/ezra_package_test');
assert.equal(url.username, 'ezra_checkout');
assert.equal(url.hash, '');
process.env.DATABASE_URL = url.href;
Object.assign(process.env, { DEMO_SESSION_SECRET: randomUUID(), DEMO_APP_ORIGIN: 'http://localhost:3000' });

const jar = new Map();
const original = Module._load;
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name === 'next/headers') return { cookies: async () => ({
    get: key => jar.has(key) ? { value: jar.get(key) } : undefined,
    set: (key, value) => jar.set(key, value),
    delete: key => jar.delete(key),
  }) };
  return original.call(this, name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name, ...args);
};
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText, file);

const { database } = require('../lib/packages/store.ts');
const { issue, session } = require('../lib/packages/session.ts');
const { removeSupervisor } = require('../lib/sme/supervisors.ts');
const collection = require('../app/api/sme/supervisors/route.ts');
const record = require('../app/api/sme/supervisors/[id]/route.ts');
const origin = process.env.DEMO_APP_ORIGIN;
const sql = database();
const created = [];
const input = (email, name = 'Integration Supervisor') => ({
  name, email, jobTitle: 'Engineering Lead', department: 'Engineering', phone: '+44 20 1234 5678',
});
const context = id => ({ params: Promise.resolve({ id }) });
async function body(response) { return response.status === 204 ? null : response.json(); }
async function create(fields, requestOrigin = origin) {
  const response = await collection.POST(new Request(origin + '/api/sme/supervisors', {
    method: 'POST', headers: { origin: requestOrigin, 'content-type': 'application/json' }, body: JSON.stringify(fields),
  }));
  return { status: response.status, data: await body(response) };
}
async function list() { const response = await collection.GET(); return { status: response.status, data: await body(response) }; }
async function get(id) { const response = await record.GET(new Request(origin + '/api/sme/supervisors/' + id), context(id)); return { status: response.status, data: await body(response) }; }
async function update(id, fields) {
  const response = await record.PUT(new Request(origin + '/api/sme/supervisors/' + id, {
    method: 'PUT', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(fields),
  }), context(id));
  return { status: response.status, data: await body(response) };
}
async function remove(id) {
  const response = await record.DELETE(new Request(origin + '/api/sme/supervisors/' + id, { method: 'DELETE', headers: { origin } }), context(id));
  return { status: response.status, data: await body(response) };
}
async function companyFor(accountId) {
  const [row] = await sql.begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    return tx`select id from ezra_profiles.companies where owner_account_id=${accountId}`;
  });
  return row && String(row.id);
}
async function asAccount(accountId) {
  await issue('sme', accountId);
  assert.equal((await session())?.actor, 'sme');
}

(async () => {
  try {
    const accounts = await sql`select id from ezra_profiles.sme_accounts order by created_at desc`;
    const companies = [];
    for (const account of accounts) {
      const id = String(account.id), companyId = await companyFor(id);
      if (companyId) companies.push({ accountId: id, companyId });
      if (companies.length === 2) break;
    }
    assert.equal(companies.length, 2, 'Create two local SME accounts with companies before running this test.');
    const [first, second] = companies;
    assert.notEqual(first.companyId, second.companyId);
    const email = `supervisor-pg-${randomUUID()}@example.test`;
    const changedEmail = `supervisor-updated-${randomUUID()}@example.test`;
    const fields = input(email);

    jar.clear();
    assert.equal((await list()).status, 403);
    assert.equal((await create(fields)).status, 403);
    assert.equal((await get(randomUUID())).status, 403);
    assert.equal((await update(randomUUID(), fields)).status, 403);
    assert.equal((await remove(randomUUID())).status, 403);
    await issue('admin', randomUUID());
    assert.equal((await list()).status, 403);
    await issue('northstar', randomUUID()); // Presenter SME is not an authenticated company owner.
    assert.equal((await create(fields)).status, 403);

    await asAccount(first.accountId);
    assert.equal((await create({ ...fields, name: '' })).status, 400);
    assert.equal((await create({ ...fields, email: 'invalid' })).status, 400);
    assert.equal((await create({ ...fields, companyId: second.companyId })).status, 400);
    assert.equal((await create(fields, 'http://wrong.example')).status, 403);
    const firstCreated = await create(fields);
    assert.equal(firstCreated.status, 201);
    const firstId = firstCreated.data.supervisor.id;
    created.push({ accountId: first.accountId, id: firstId });
    assert.equal(firstCreated.data.supervisor.email, email);
    assert.equal((await create(fields)).status, 409, 'Email is unique within a company.');
    assert.ok((await list()).data.supervisors.some(row => row.id === firstId));
    assert.equal((await get(firstId)).data.supervisor.name, fields.name);
    assert.equal((await get(randomUUID())).status, 404);
    const edited = await update(firstId, input(changedEmail, 'Updated Supervisor'));
    assert.equal(edited.status, 200);
    assert.equal(edited.data.supervisor.name, 'Updated Supervisor');
    assert.equal(edited.data.supervisor.email, changedEmail);
    assert.equal((await update(firstId, { ...fields, phone: 'bad' })).status, 400);
    assert.equal((await update(randomUUID(), fields)).status, 404);

    // The restricted SQL role must see no supervisor rows without transaction-local ownership context.
    assert.equal((await sql`select id from ezra_profiles.supervisors where id=${firstId}`).length, 0);
    const deniedEmail = `${randomUUID()}@example.test`;
    await assert.rejects(
      () => sql`insert into ezra_profiles.supervisors(company_id,name,email,job_title,department)
        values(${first.companyId},'Unauthorized',${deniedEmail},'Lead','Engineering')`,
      error => error.code === '42501',
    );
    const firstOwnRows = await sql.begin(async tx => {
      await tx`select set_config('app.sme_account_id',${first.accountId},true)`;
      return tx`select id from ezra_profiles.supervisors where id=${firstId}`;
    });
    assert.equal(firstOwnRows.length, 1);

    await asAccount(second.accountId);
    assert.ok(!(await list()).data.supervisors.some(row => row.id === firstId));
    assert.equal((await get(firstId)).status, 404);
    assert.equal((await update(firstId, fields)).status, 404);
    assert.equal((await remove(firstId)).status, 404);
    const crossRows = await sql.begin(async tx => {
      await tx`select set_config('app.sme_account_id',${second.accountId},true)`;
      const selected = await tx`select id from ezra_profiles.supervisors where id=${firstId}`;
      const updated = await tx`update ezra_profiles.supervisors set name='Forbidden' where id=${firstId} returning id`;
      const deleted = await tx`delete from ezra_profiles.supervisors where id=${firstId} returning id`;
      return { selected, updated, deleted };
    });
    assert.equal(crossRows.selected.length, 0);
    assert.equal(crossRows.updated.length, 0);
    assert.equal(crossRows.deleted.length, 0);
    const secondCreated = await create(fields); // Same email is allowed for a different company.
    assert.equal(secondCreated.status, 201);
    created.push({ accountId: second.accountId, id: secondCreated.data.supervisor.id });
    assert.ok((await list()).data.supervisors.some(row => row.id === secondCreated.data.supervisor.id));
    assert.equal((await remove(secondCreated.data.supervisor.id)).status, 204);
    created.pop();
    assert.equal((await get(secondCreated.data.supervisor.id)).status, 404);

    await asAccount(first.accountId);
    assert.equal((await get(firstId)).data.supervisor.name, 'Updated Supervisor');
    assert.equal((await remove(firstId)).status, 204);
    created.pop();
    assert.equal((await get(firstId)).status, 404);
    console.log('PostgreSQL supervisor CRUD, validation, authentication, uniqueness, and company RLS checks passed.');
  } finally {
    try {
      for (const item of created.reverse()) {
        await asAccount(item.accountId);
        await removeSupervisor(item.id);
      }
    } finally {
      jar.clear();
      await sql.end({ timeout: 2 });
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
