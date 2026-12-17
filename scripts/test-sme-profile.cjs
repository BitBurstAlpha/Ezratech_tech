/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript test loader. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const {randomUUID}=require('node:crypto');
const url=new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');assert.equal(url.username,'ezra_checkout');assert.equal(url.pathname,'/ezra_package_test');
process.env.DATABASE_URL=url.href;
Object.assign(process.env,{DEMO_SESSION_SECRET:randomUUID(),DEMO_APP_ORIGIN:'http://localhost:3000'});
const jar=new Map();const original=Module._load;
Module._load=function(name,...args){if(name==='server-only')return {};if(name==='next/headers')return {cookies:async()=>({get:key=>jar.has(key)?{value:jar.get(key)}:undefined,set:(key,value)=>jar.set(key,value),delete:key=>jar.delete(key)})};return original.call(this,name.startsWith('@/')?path.resolve(__dirname,'..',name.slice(2)):name,...args);};
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {POST:authPOST}=require('../app/api/packages/[action]/route.ts');
const {GET,POST}=require('../app/api/sme/profile/route.ts');
const {session,issue}=require('../lib/packages/session.ts');
const {database}=require('../lib/packages/store.ts');
const {companyProfileCompletion}=require('../lib/sme/profile-completion.ts');
async function auth(action,fields){const body=new FormData();Object.entries(fields).forEach(([k,v])=>body.set(k,v));const r=await authPOST(new Request('http://localhost:3000/api/packages/'+action,{method:'POST',headers:{origin:process.env.DEMO_APP_ORIGIN},body}),{params:Promise.resolve({action})});return {status:r.status,...await r.json()};}
async function read(){const r=await GET();return {status:r.status,...await r.json()};}
async function save(fields,origin=process.env.DEMO_APP_ORIGIN){const r=await POST(new Request('http://localhost:3000/api/sme/profile',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(fields)}));return {status:r.status,...await r.json()};}
(async()=>{
 const suffix=randomUUID(), password='safe-password-123';
 const first={fullName:'Hannah Ward',companyName:'Northbridge Digital Ltd',email:`profile-a-${suffix}@example.test`,password,confirmPassword:password,terms:'on'};
 assert.equal((await auth('register-sme',first)).status,200);const firstId=(await session()).space;
 let result=await read();assert.equal(result.status,200);assert.equal(result.company.name,first.companyName);assert.equal(result.completion.complete,false);
 const values={name:'Northbridge Digital Ltd',industry:'Technology',companySize:'10–49 employees',website:'https://northbridge.example',description:'Software and product consultancy.',contactName:'Hannah Ward',contactEmail:first.email,contactPhone:'+44 161 496 0428',country:'United Kingdom',city:'Manchester',businessAddress:'28 Blossom Street'};
 assert.equal((await save({...values,contactEmail:'bad'})).status,400);
 assert.equal((await save({...values,name:''})).status,400);
 assert.equal((await save({...values,website:'javascript:alert(1)'})).status,400);
 assert.equal((await save(values,'https://wrong.example')).status,403);
 result=await save(values);assert.equal(result.status,200);assert.equal(result.completion.complete,true);assert.equal(result.completion.completed,10);assert.equal(result.company.status,'draft','profile completion is separate from onboarding');
 jar.clear();assert.equal((await read()).status,403);
 assert.equal((await auth('login-sme',{email:first.email,password})).status,200);
 assert.equal((await read()).company.description,values.description);
 assert.equal((await save({...values,city:'Leeds',companyId:'another-company'})).status,200);
 assert.equal((await read()).company.city,'Leeds');
 const second={...first,fullName:'Amira Shah',companyName:'Second Company',email:`profile-b-${suffix}@example.test`};
 assert.equal((await auth('register-sme',second)).status,200);const secondId=(await session()).space;
 assert.notEqual(firstId,secondId);assert.equal((await read()).company.name,second.companyName);
 assert.equal((await save({...values,name:'Second Company Updated',companyId:firstId})).status,200);
 const sql=database();const own=await sql.begin(async tx=>{await tx`select set_config('app.sme_account_id',${secondId},true)`;return tx`select owner_account_id,name from ezra_profiles.companies`;});
 assert.equal(own.length,1);assert.equal(String(own[0].owner_account_id),secondId);assert.equal(own[0].name,'Second Company Updated');
 assert.equal((await auth('register-sme',second)).status,400);
 const rows=await sql.begin(async tx=>{await tx`select set_config('app.sme_account_id',${firstId},true)`;return tx`select name,city from ezra_profiles.companies`;});
 assert.equal(rows.length,1);assert.equal(rows[0].name,first.companyName);assert.equal(rows[0].city,'Leeds');
 await issue('alex',randomUUID());assert.equal((await read()).status,403);assert.equal((await save(values)).status,403);
 await issue('admin',randomUUID());assert.equal((await read()).status,403);assert.equal((await save(values)).status,403);
 assert.deepEqual(companyProfileCompletion({...result.company,city:''}).missing,['city']);
 await sql.end({timeout:2});console.log('SME profile checks passed: retrieval, editing, persistence, validation, refresh, completion, company isolation, and role restrictions.');
})().catch(error=>{console.error(error);process.exitCode=1;});
