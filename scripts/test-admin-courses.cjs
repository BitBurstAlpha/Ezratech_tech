/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f)};
const {filterAdminCourses,filterAdminCategories}=require('../lib/learning/course-catalogue-filter.ts');
const courses=[{id:'planning',title:'Planning Tasks',category_id:'delivery',publication_status:'published'},{id:'new-course',title:'New Course',category_id:'technical',publication_status:'draft'},{id:'archived',title:'Archived Course',category_id:'delivery',publication_status:'archived'}];
assert.equal(filterAdminCourses(courses,{q:'  PLANNING '}).length,1);
assert.equal(filterAdminCourses(courses,{category:'delivery',status:'archived'})[0].id,'archived');
assert.equal(filterAdminCourses(courses,{q:'missing'}).length,0);
assert.equal(filterAdminCourses(courses,{}).length,3);
assert.equal(filterAdminCategories([{name:'Data Analytics',description:'SQL'},{name:'Communication',description:'Stakeholders'}],' sql ').length,1);
console.log('Admin course and category filtering checks passed.');
