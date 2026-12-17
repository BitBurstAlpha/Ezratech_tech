/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript test loader. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const jar = new Map();
const accountId = randomUUID();
let accountCalls = 0;
const original = Module._load;
const SMEAccountInputError = class extends Error {};
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name === 'next/headers') return { cookies: async () => ({
    get: key => jar.has(key) ? { value: jar.get(key) } : undefined,
    set: (key,value) => jar.set(key,value),
    delete: key => jar.delete(key),
  }) };
  if (name === '@/lib/sme-account') return { SMEAccountInputError,
    smeIdentity: async id => id === accountId ? { name: 'Test SME' } : null,
    smeAccount: async () => { accountCalls++; return accountId; } };
  if (name === '@/lib/packages/store') return { database: () => { throw Error('Unexpected database access'); } };
  if (name === '@/lib/student-profile/account') return { studentAccount: () => { throw Error('Unexpected student access'); }, AccountInputError: class extends Error {} };
  if (name === '@/lib/learning/administration') return { AdministrationInputError: class extends Error {} };
  if (name === '@/lib/learning/store') return {};
  if (name === '@/lib/packages/checkout') return { CheckoutNotice: class extends Error {} };
  return original.call(this, name.startsWith('@/') ? path.join(root,name.slice(2)) : name, ...args);
};
require.extensions['.ts'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
}).outputText,file);
const { issue, session } = require('../lib/packages/session.ts');
const { POST } = require('../app/api/packages/[action]/route.ts');
const originalNodeEnv = process.env.NODE_ENV;
const originalFlag = process.env.DEMO_ALLOW_UNVERIFIED_SME;
const originalSecret = process.env.DEMO_SESSION_SECRET;
const originalOrigin = process.env.DEMO_APP_ORIGIN;
async function auth(action) {
  const form = new FormData();
  form.set('email','test@example.test');
  form.set('password','test-password');
  const response = await POST(new Request('http://localhost:3000/api/packages/' + action, {
    method: 'POST', headers: { origin: 'http://localhost:3000' }, body: form,
  }), { params: Promise.resolve({ action }) });
  return response.status;
}
(async () => {
  try {
    process.env.NODE_ENV = 'production';
    process.env.DEMO_SESSION_SECRET = randomUUID();
    process.env.DEMO_APP_ORIGIN = 'http://localhost:3000';
    for (const value of [undefined, 'false', 'TRUE', '1']) {
      if (value === undefined) delete process.env.DEMO_ALLOW_UNVERIFIED_SME;
      else process.env.DEMO_ALLOW_UNVERIFIED_SME = value;
      jar.clear(); await issue('sme',accountId);
      assert.equal(await session(),null);
      assert.equal(await auth('register-sme'),503);
      assert.equal(await auth('login-sme'),503);
      assert.equal(accountCalls,0);
    }
    process.env.DEMO_ALLOW_UNVERIFIED_SME = 'true';
    jar.clear();
    assert.equal(await auth('register-sme'),200);
    assert.equal((await session())?.actor,'sme');
    assert.equal(await auth('login-sme'),200);
    assert.equal((await session())?.space,accountId);
    assert.equal(accountCalls,2);
    delete process.env.DEMO_ALLOW_UNVERIFIED_SME;
    assert.equal(await session(),null,'Existing SME cookies close when the flag is disabled.');
    console.log('Production SME gate checks passed: disabled values, explicit enablement, registration, login, and signed sessions.');
  } finally {
    jar.clear();
    for (const [key,value] of Object.entries({ NODE_ENV: originalNodeEnv, DEMO_ALLOW_UNVERIFIED_SME: originalFlag, DEMO_SESSION_SECRET: originalSecret, DEMO_APP_ORIGIN: originalOrigin })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
