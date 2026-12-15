/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript test loader. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
const url = new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.username, 'ezra_checkout');
assert.equal(url.pathname, '/ezra_package_test');
process.env.DATABASE_URL = url.href;
Object.assign(process.env, { DEMO_SESSION_SECRET: randomUUID(), DEMO_APP_ORIGIN: 'http://localhost:3000' });
const jar = new Map();
const original = Module._load;
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name === 'next/navigation') return { redirect: target => { throw new Error('REDIRECT '+target); } };
  if (name === 'next/headers') return { cookies: async () => ({
    get: key => jar.has(key) ? { value: jar.get(key) } : undefined,
    set: (key,value) => jar.set(key,value),
    delete: key => jar.delete(key)
  }) };
  return original.call(this, name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name, ...args);
};
require.extensions['.tsx'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText,file);
require.extensions['.ts'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText,file);
const { POST } = require('../app/api/packages/[action]/route.ts');
const { database } = require('../lib/packages/store.ts');
const { session, issue } = require('../lib/packages/session.ts');
const { signOut } = require('../lib/learning/sign-out.ts');
const { default: SMELayout } = require('../app/sme/layout.tsx');
async function call(action, fields={}, origin='http://localhost:3000') {
  const data = new FormData();
  Object.entries(fields).forEach(([key,value]) => data.set(key,value));
  const response = await POST(new Request('http://localhost:3000/api/packages/'+action,{method:'POST',headers:{origin},body:data}),{params:Promise.resolve({action})});
  return {status:response.status,...await response.json()};
}
(async () => {
  const email = 'sme-'+randomUUID()+'@example.test';
  const form = {fullName:'Hannah Ward',companyName:'Northbridge Digital Ltd',email,password:'safe-password-123',confirmPassword:'safe-password-123',terms:'on'};
  assert.equal((await call('register-sme',{...form,email:'bad'})).status,400);
  assert.equal((await call('register-sme',{...form,companyName:''})).status,400);
  assert.equal((await call('register-sme',{...form,confirmPassword:'wrong'})).status,400);
  assert.equal((await call('register-sme',{...form,terms:''})).status,400);
  assert.equal((await call('register-sme',form,'http://bad.test')).status,403);
  const registered = await call('register-sme',form);
  assert.equal(registered.status,200);
  assert.equal(registered.url,'/sme/onboarding');
  const actor = await session();
  assert.equal(actor.role,'sme');
  assert.equal(actor.name,'Hannah Ward');
  assert.equal((await call('sme-demo')).status,403);
  assert.equal((await session()).actor,'sme');
  const sql = database();
  const accounts = await sql`select id,password_hash from ezra_profiles.sme_accounts where email=${email}`;
  assert.equal(accounts.length,1);
  assert.notEqual(accounts[0].password_hash,form.password);
  const companies = await sql`select id from ezra_profiles.companies where owner_account_id=${actor.space}`;
  // RLS requires the authenticated account context, even for a matching ID.
  assert.equal(companies.length,0);
  const own = await sql.begin(async tx => {
    await tx`select set_config('app.sme_account_id',${actor.space},true)`;
    return tx`select name from ezra_profiles.companies`;
  });
  assert.equal(own.length,1);
  assert.equal(own[0].name,form.companyName);
  assert.equal((await call('register-sme',form)).status,400);
  assert.equal((await sql`select count(*)::int as n from ezra_profiles.sme_accounts where email=${email}`)[0].n,1);
  assert.equal((await call('login-sme',{email,password:'wrong'})).status,400);
  jar.clear();
  assert.equal((await session()),null);
  assert.equal((await call('login-sme',{email,password:form.password})).status,200);
  assert.equal((await session()).role,'sme');
  await assert.rejects(() => signOut(), /REDIRECT \/$/);
  assert.equal(await session(),null);
  assert.equal((await call('sme-demo')).status,200);
  assert.equal((await session()).actor,'northstar');
  await issue('alex',randomUUID());
  assert.equal((await session()).role,'student');
  await assert.rejects(() => SMELayout({children:'private'}), /REDIRECT \/sme\/sign-in/);
  await issue('admin',randomUUID());
  assert.equal((await session()).role,'admin');
  await assert.rejects(() => SMELayout({children:'private'}), /REDIRECT \/sme\/sign-in/);
  jar.clear();
  await assert.rejects(() => SMELayout({children:'private'}), /REDIRECT \/sme\/sign-in/);
  await sql.end({timeout:2});
  console.log('SME auth checks passed: validation, CSRF origin, transaction, password hash, duplicate, login, session roles, and company RLS.');
})().catch(error => { console.error(error); process.exitCode=1; });
