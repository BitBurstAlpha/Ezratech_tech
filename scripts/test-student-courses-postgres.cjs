/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Module=require('node:module');
const ts=require('typescript');
const postgres=require('postgres');
const url=new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');assert.ok(['55440','55441'].includes(url.port));assert.equal(url.pathname,'/ezra_package_test');assert.equal(url.username,'ezra_checkout');
const sql=postgres(url.href,{prepare:false,max:2,ssl:false});
require.extensions['.ts']=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);};
const original=Module._load;
Module._load=function(name,...args){if(name==='server-only')return {};if(name==='./store')return {readLearning:async()=>({assignedCourses:[]})};if(name==='@/lib/packages/store')return {database:()=>sql};if(name==='@/lib/packages/session')return {session:async()=>({role:'student',user:'catalogue-test/student'})};return original.call(this,name,...args);};
const {listStudentCourses,getStudentCourse,readStudentCourseGroups}=require('../lib/learning/student-courses.ts');
(async()=>{try{const courses=await listStudentCourses();const demo=['planning','communication','updates','preview-sql','preview-powerbi','preview-python'];for(const id of demo){const course=courses.find(c=>c.id===id);assert(course,`Missing demo course ${id}`);assert(course.module_count>0);assert(course.lesson_count>0);}assert.equal(await getStudentCourse('missing-course'),null);const groups=await readStudentCourseGroups();assert.deepEqual(groups.assignedCourses,[]);assert.deepEqual(groups.additionalCourses,[]);console.log('Student catalogue PostgreSQL projection and six demo courses passed.');}finally{await sql.end();}})().catch(error=>{console.error(error);process.exitCode=1;});
