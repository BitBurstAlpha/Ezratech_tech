/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript helper test. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const original = Module._load;
Module._load = function(name, ...args) { return name === 'server-only' ? {} : original.call(this, name, ...args); };
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, file);
const { localWorkspacePreview } = require('../lib/learning/local-workspace-preview.ts');
const before = Object.fromEntries(['NODE_ENV','EZRA_LOCAL_WORKSPACE_PREVIEW','NETLIFY','DEMO_LOCAL_STUDENT','DATABASE_URL','DEMO_APP_ORIGIN'].map(key => [key,process.env[key]]));
function check(changes, identity, expected) {
  for (const [key,value] of Object.entries(changes)) { if (value === undefined) delete process.env[key]; else process.env[key]=value; }
  assert.equal(localWorkspacePreview(identity),expected);
}
try {
  const alex={role:'student',actor:'alex'};
  const base={NODE_ENV:'development',EZRA_LOCAL_WORKSPACE_PREVIEW:'true',DEMO_LOCAL_STUDENT:'true',NETLIFY:undefined,
    DATABASE_URL:'postgres://ezra_checkout@127.0.0.1:55445/ezra_r5_test',DEMO_APP_ORIGIN:'http://localhost:3000'};
  check(base,alex,true);
  check({EZRA_LOCAL_WORKSPACE_PREVIEW:undefined},alex,false);
  check(base,{role:'student',actor:'emma'},false);
  check(base,{role:'sme',actor:'sme'},false);
  check({...base,DATABASE_URL:'postgres://ezra_checkout@127.0.0.1:55445/other'},alex,false);
  check({...base,DATABASE_URL:'postgres://user:secret@127.0.0.1:55445/ezra_r5_test'},alex,false);
  check({...base,DATABASE_URL:'postgres://ezra_checkout@production.example:55445/ezra_r5_test'},alex,false);
  check({...base,NODE_ENV:'production'},alex,false);
  check({...base,NETLIFY:'true'},alex,false);
  console.log('Local Workspace preview gate checks passed.');
} finally { for (const [key,value] of Object.entries(before)) { if (value === undefined) delete process.env[key]; else process.env[key]=value; } }
