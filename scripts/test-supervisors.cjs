/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const owners = new Map(), records = new Map();
const referenced = new Set();
let actor = null;
const sql = async (strings, ...values) => {
  const query = strings.join('?').replace(/\s+/g, ' ').trim();
  if (query.includes('set_config')) { sql.owner = values[0]; return []; }
  if (query.includes('from ezra_profiles.companies')) { const id = owners.get(sql.owner); return id ? [{ id }] : []; }
  const company = values.find(value => [...owners.values()].includes(value));
  if (query.startsWith('insert into ezra_profiles.supervisors')) {
    const [company_id,name,email,job_title,department,phone] = values;
    if ([...records.values()].some(row => row.company_id === company_id && row.email === email)) throw { code:'23505' };
    const row = {id:randomUUID(),company_id,name,email,job_title,department,phone,active:true,created_at:new Date(),updated_at:new Date()}; records.set(row.id,row); return [row];
  }
  if (query.startsWith('select s.*,')) {
    if (query.includes('order by')) return [...records.values()].filter(row => row.company_id === company).map(row => ({...row,project_count:0}));
    const row = records.get(values[0]); return row && row.company_id === values[1] ? [{...row,project_count:0}] : [];
  }
  if (query.startsWith('select id,title,status,published,availability_status from ezra_profiles.sme_projects') || query.startsWith('select h.project_id,h.revision,h.supervisor_name,h.assigned_at,p.title,p.status')) {
    return [];
  }
  if (query.startsWith('update ezra_profiles.supervisors')) {
    const row = records.get(values[6]); if (!row || row.company_id !== values[7]) return [];
    Object.assign(row,{name:values[0],email:values[1],job_title:values[2],department:values[3],phone:values[4],active:values[5] ?? row.active}); return [row];
  }
  if (query.startsWith('delete from ezra_profiles.supervisors')) {
    const row = records.get(values[0]); if (!row || row.company_id !== values[1]) return [];
    if (referenced.has(row.id)) throw {code:'23503'};
    records.delete(row.id); return [{id:row.id}];
  }
  throw new Error(query);
};
const database = () => ({ begin: async fn => fn(sql) });
const original = Module._load;
Module._load = function(name,...args) {
  if (name === 'server-only') return {};
  if (name === '@/lib/packages/store') return { database };
  if (name === '@/lib/packages/session') return { session: async () => actor };
  return original.call(this,name.startsWith('@/') ? path.join(root,name.slice(2)) : name,...args);
};
require.extensions['.ts'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
const service = require('../lib/sme/supervisors.ts');
const first = randomUUID(), second = randomUUID(); owners.set(first,randomUUID()); owners.set(second,randomUUID());
const input = {name:'Jane Doe',email:'JANE@example.test',jobTitle:'Lead',department:'Engineering',phone:null};
const error = async (fn,status) => assert.rejects(Promise.resolve().then(fn),cause => cause.status === status);
(async () => {
  await error(() => service.listSupervisors(),403);
  await error(() => service.getSupervisor('invalid'),403);
  await error(() => service.updateSupervisor('invalid',input),403);
  await error(() => service.removeSupervisor('invalid'),403);
  actor = {role:'sme',actor:'northstar',space:first}; await error(() => service.listSupervisors(),403);
  actor = {role:'sme',actor:'sme',space:first};
  await error(() => service.createSupervisor({...input,name:''}),400);
  await error(() => service.createSupervisor({...input,companyId:owners.get(second)}),400);
  await error(() => service.createSupervisor({...input,email:'invalid'}),400);
  const created = await service.createSupervisor(input); assert.equal(created.email,'jane@example.test');
  assert.equal((await service.listSupervisors()).length,1);
  await assert.rejects(() => service.createSupervisor(input), cause => service.supervisorFailure(cause).status === 409);
  assert.equal((await service.getSupervisor(created.id)).name,'Jane Doe');
  const updated = await service.updateSupervisor(created.id,{...input,name:'Jane Smith'}); assert.equal(updated.name,'Jane Smith');
  assert.equal((await service.updateSupervisor(created.id,{...input,name:'Jane Smith',active:false})).active,false);
  assert.equal((await service.getSupervisor(created.id)).active,false);
  await service.updateSupervisor(created.id,{...input,name:'Jane Smith',active:true});
  actor = {role:'sme',actor:'sme',space:second};
  assert.equal((await service.listSupervisors()).length,0);
  await error(() => service.getSupervisor(created.id),404);
  await error(() => service.updateSupervisor(created.id,input),404);
  await error(() => service.removeSupervisor(created.id),404);
  actor = {role:'sme',actor:'sme',space:first};
  referenced.add(created.id);
  await assert.rejects(() => service.removeSupervisor(created.id), cause => service.supervisorFailure(cause).status === 409);
  assert.equal((await service.getSupervisor(created.id)).name,'Jane Smith');
  referenced.delete(created.id);
  await service.removeSupervisor(created.id);
  await error(() => service.getSupervisor(created.id),404);
  assert.equal(service.supervisorFailure({code:'23503'}).status,409);
  console.log('Supervisor authentication, validation, isolation and CRUD checks passed.');
})().catch(cause => {console.error(cause);process.exitCode=1;});
