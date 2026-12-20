/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Module=require('node:module');
const ts=require('typescript');
require.extensions['.ts']=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);};
const original=Module._load;
Module._load=function(name,...args){if(name==='server-only')return {};if(name==='./store')return {readLearning:async()=>({assignedCourses:[]})};if(name==='@/lib/packages/store')return {database(){throw Error('Database not needed for filtering.');}};if(name==='@/lib/packages/session')return {session(){throw Error('Session not needed for filtering.');}};return original.call(this,name,...args);};
const {filterStudentCourses,activeAdditionalCourses}=require('../lib/learning/student-courses.ts');
const courses=[{title:'SQL Modelling',description:'Learn data design',category_id:'data',level:'beginner'},{title:'Project Updates',description:'Communicate progress',category_id:'delivery',level:'intermediate'}];
assert.equal(filterStudentCourses(courses,{q:'  DATA  '}).length,1);
assert.equal(filterStudentCourses(courses,{category:'delivery',level:'intermediate'})[0].title,'Project Updates');
assert.equal(filterStudentCourses(courses,{q:'missing'}).length,0);
assert.equal(filterStudentCourses(courses,{}).length,2);
assert.deepEqual(activeAdditionalCourses([{id:'assigned',assigned:true,enrolled:true},{id:'active',assigned:false,enrolled:true},{id:'removed',assigned:false,enrolled:false}]).map(c=>c.id),['active']);
console.log('Student course search and filter checks passed.');
