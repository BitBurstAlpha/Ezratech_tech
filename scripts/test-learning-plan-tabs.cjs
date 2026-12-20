/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Module=require('node:module');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const ts=require('typescript');
require.extensions['.tsx']=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);};
const original=Module._load;
Module._load=function(name,...args){
 if(name==='next/link')return {__esModule:true,default:({href,children,...props})=>React.createElement('a',{href,...props},children)};
 if(name==='@/components/student/progress/demo-progress')return {useDemoProgress:()=>({progress:{assignedCourses:[{id:'planning'},{id:'updates'}]},learningPercent:50,learningCompletedCount:1,projectsUnlocked:false})};
 if(name==='./demo-catalogue')return {demoCatalogue:[{key:'preview-sql',image:'sql-analytics'}]};
 if(name==='./demo-course-progress')return {useDemoCourse:()=>({completed:['lesson-one'],certificate:null})};
 if(name==='@/app/student/courses/actions')return {removeOptionalCourseAction:()=>{}};
 if(name==='./learning-plan')return {LearningPlan:()=>React.createElement('div',null,'assigned-flow-marker')};
 return original.call(this,name,...args);
};
const {LearningPlanTabs}=require('../components/student/learning-plan/learning-plan-tabs.tsx');
const course={id:'preview-sql',title:'SQL & Data Modelling',category_name:'Data Analytics',level:'beginner',minutes:60,student_delivery:'legacy_demo',lesson_count:3,completed_lessons:0,assessment_required:false,assessment_passed:false,complete:false,entitled:true,thumbnail_url:null};
function render(tab,additionalCourses){return renderToStaticMarkup(React.createElement(LearningPlanTabs,{initialTab:tab,assignedCount:2,additionalCourses,removed:false,plan:{studentKey:'test/student'}}));}
const assigned=render('assigned',[course]);
assert.equal((assigned.match(/role="tab"/g)||[]).length,2);
assert.match(assigned,/Assigned Courses/);assert.match(assigned,/Additional Courses/);
assert.match(assigned,/assigned-flow-marker/);
assert.match(assigned,/1 of 2 assigned courses completed/);
assert.match(assigned,/id="learning-panel-additional"[^>]*hidden=""/);
const additional=render('additional',[course]);
assert.match(additional,/id="learning-panel-assigned"[^>]*hidden=""/);
assert.match(additional,/SQL &amp; Data Modelling/);
assert.match(additional,/1 of 3 lessons completed/);
assert.match(additional,/Confirm removal/);
assert.match(additional,/Continue Learning/);
const empty=render('additional',[]);
assert.match(empty,/No additional courses selected/);
assert.doesNotMatch(empty,/SQL &amp; Data Modelling/);
console.log('Learning Plan two-tab rendering, assigned isolation, additional progress and empty state passed.');
