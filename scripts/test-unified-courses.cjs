/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f)};
const {demoCatalogue}=require('../components/student/learning-plan/demo-catalogue.ts');
const modules={planning:require('../components/student/learning-plan/curriculum/planning.ts').default,communication:require('../components/student/learning-plan/curriculum/risks.ts').default,updates:require('../components/student/learning-plan/curriculum/updates.ts').default,'preview-sql':require('../components/student/learning-plan/curriculum/sql.ts').default,'preview-powerbi':require('../components/student/learning-plan/curriculum/powerbi.ts').default,'preview-python':require('../components/student/learning-plan/curriculum/python.ts').default};
const schema=fs.readFileSync('supabase/migrations/20261218000100_unified_courses.sql','utf8');
const seed=fs.readFileSync('supabase/migrations/20261218000200_demo_course_compatibility.sql','utf8');
const baseline=fs.readFileSync('supabase/migrations/20261125202908_baseline.sql','utf8');
assert.equal(demoCatalogue.length,6);
for(const c of demoCatalogue){assert(modules[c.key]?.length);const ids=modules[c.key].flatMap(m=>m.lessons.map(l=>l.id));assert.equal(ids.length,new Set(ids).size,`duplicate lesson id ${c.key}`);assert(ids.every(id=>seed.includes(`'${c.key}'`) && seed.includes(`'${id}'`)));assert(seed.includes(`publication_status='published' where id='${c.key}'`));}
for(const id of ['planning','communication','updates']) assert(baseline.includes(`'${id}'`));
for(const table of ['course_categories','course_modules','course_lessons','course_assessments','course_questions','course_answer_options','optional_course_enrolments','course_assessment_attempts','course_lesson_progress']) {assert(schema.includes(`create table ezra_demo.${table}`));assert(schema.includes(`alter table ezra_demo.${table} enable row level security`));}
assert(schema.includes("Course needs a module and playable lesson"));assert(schema.includes("Course assessment is incomplete"));
assert(schema.includes("Course is not open for enrolment"));assert(schema.includes("Move the course to draft before editing content"));
assert(!/\bdelete\s+from\s+ezra_demo\.(course_progress|course_assignments|learning_plans)|\bdelete\s+from\s+ezra_profiles\.student_practice|\btruncate\s+ezra_/i.test(schema+seed));
assert(!schema.includes('create policy answer_student'));
assert(schema.includes('create policy answer_admin'));
assert(!seed.includes('on conflict(id) do update'));
console.log('Unified course migration and six curricula compatibility checks passed.');
