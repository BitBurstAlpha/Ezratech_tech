"use client";
import Link from "next/link";
import Image from "next/image";
import { useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Entrance, Fill, panel } from "../dashboard/overview-motion";
import { Icon } from "@/components/landing/icon";
import { PracticeContext, useDemoCourse } from "./demo-course-progress";
import { savePractice } from "@/lib/certificates/actions";
import { useRouter } from "next/navigation";
import { CompletionDialog } from "./completion-dialog";
import type { Certificate } from "@/lib/certificates/types";
import { demoCatalogue, type DemoCourse } from "./demo-catalogue";
import type { CourseModule, Lesson } from "./curriculum/types";

const button = "rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-offset-2 disabled:bg-section disabled:text-dashboard-muted";
export function LessonPanel({ lesson, done, finish, next }: { lesson: Lesson; done: boolean; finish: () => void; next?: () => void }) {
  const [response, setResponse] = useState("");
  return <div className="mt-3 space-y-4 rounded-xl bg-section p-4 text-sm leading-6 sm:p-5">
    <p><strong>Learning objective</strong> · {lesson.objective}</p>
    <p>{lesson.teaching}</p>
    {lesson.code && <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-white p-3"><code>{lesson.code.replaceAll("\\n","\n")}</code></pre>}
    <p><strong>Worked example</strong> · {lesson.example}</p>
    <label className="block font-semibold">{lesson.question}
      <textarea value={response} onChange={e => setResponse(e.target.value)} placeholder="Write your practice answer" className="mt-2 block w-full rounded-lg border border-dashboard-line bg-white p-3 font-normal" /></label>
    {(response.trim() || done) && <details><summary className="cursor-pointer font-semibold text-dashboard-blue">Suggested answer</summary><p className="mt-2">{lesson.answer}</p></details>}
    {done ? <div className="flex flex-wrap items-center gap-4"><button disabled className="rounded-xl bg-green-100 px-4 py-2 font-semibold text-green-800">Completed</button>{next && <button className={button} onClick={next}>Next lesson</button>}</div>
      : <button className={button} onClick={finish}>Complete Lesson</button>}
  </div>;
}

export function Curriculum({ course, modules, student, initialLesson = "" }: { initialLesson?: string; course: DemoCourse; modules: CourseModule[]; student: string }) {
  const lessons = modules.flatMap(module => module.lessons);
  const demo = useDemoCourse(student, course.key);
  const [expanded, setExpanded] = useState<number[]>([Math.max(0, modules.findIndex(module => module.lessons.some(lesson => lesson.id === initialLesson)))]);
  const [active, setActive] = useState(initialLesson);
  const router = useRouter();
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const preview = "/student/courses/" + course.key + "/certificate";
  const courses = useContext(PracticeContext);
  const nextCourse = demoCatalogue.slice(demoCatalogue.findIndex(item => item.key === course.key) + 1)
    .find(item => !courses[item.key]?.certificate);
  const [error, setError] = useState("");
  const { acquired, started } = demo;
  useEffect(() => {
    if (active && acquired && !started) {
      void savePractice(student, course.key, { type: "start" }).catch(() => setError("Your lesson progress could not be saved. Please try again."));
    }
  }, [active, acquired, started, student, course.key]);
  const reduced = useReducedMotion();
  const percent = Math.round(100 * demo.completed.length / lessons.length);
  async function finish(lesson: string) {
    try {
      const result = await savePractice(student, course.key, { type: "lesson", lesson });
      if (result.error) { setError(result.error); return; }
      if (result.issued) setCertificate(result.record?.certificate ?? null);
      setError("");
      router.refresh();
    } catch { setError("Your lesson progress could not be saved. Please try again."); }
  }
  function open(lesson: Lesson) {
    setError("");
    setActive(lesson.id);
    const index = modules.findIndex(module => module.lessons.includes(lesson));
    setExpanded(current => current.includes(index) ? current : [...current, index]);
    requestAnimationFrame(() => document.getElementById("lesson-" + lesson.id)?.focus());
  }
  if (!demo.acquired) return <section className={panel}><h2 className="font-semibold">{course.title}</h2><p className="my-3 text-sm">Complete demo checkout to access these practice lessons for your student account.</p><Link className="text-dashboard-blue underline" href={"/student/checkout/" + course.key}>Open demo checkout</Link></section>;
  return <div className="space-y-5">
    <Link className="text-sm font-semibold text-dashboard-blue" href="/student/learning-plan">← Back to Learning Plan</Link>
    <Entrance className={panel}><div className="grid items-start gap-5 sm:grid-cols-[minmax(10rem,30%)_1fr]">
      <div className="relative aspect-video overflow-hidden rounded-xl"><Image fill src={'/courses/course-' + course.image + '.jpg'} alt={course.alt} sizes="(min-width: 640px) 300px, 90vw" className="object-cover" /></div>
      <div><p className="flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-md bg-dashboard-soft px-2 py-1 text-dashboard-blue">{course.kind}</span>{course.category}</p>
        <h2 className="my-2 text-xl font-bold">{course.title}</h2><p className="text-sm">{course.description}</p>
        <p className="mt-3 text-xs text-dashboard-muted">Demo data · ★ {course.rating} · {course.students.toLocaleString("en-GB")} students · {lessons.reduce((sum,l) => sum+l.minutes,0)} minutes</p></div>
    </div><div className="mt-5 flex flex-wrap items-center gap-4 border-t border-dashboard-line pt-4">
      <div className="min-w-40 flex-1"><p aria-live="polite" className="mb-2 text-sm font-semibold">{percent}% · {demo.completed.length} of {lessons.length} lessons completed</p>
        <div role="progressbar" aria-label="Practice course progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-section"><Fill value={percent} /></div></div>
      <button className={percent === 100 ? "rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800" : button} disabled={!demo.certificate} onClick={() => router.push(preview)}>
        {percent !== 100 && <Icon name="lock" className="mr-2 inline size-4" />}Get My Certificate</button></div>
    </Entrance>
    <p className="text-xs text-dashboard-muted">Prototype educational material. Progress is saved for your student identity. Practice completion is separate from verified learning and project readiness.</p>
    {error && <p role="alert">{error}</p>}
    {modules.map((module,i) => <section key={module.title} className={panel}>
      <h3><button aria-expanded={expanded.includes(i)} aria-controls={"module-"+i} className="flex w-full flex-wrap items-center justify-between gap-2 text-left font-semibold" onClick={() => setExpanded(current => current.includes(i) ? current.filter(n => n !== i) : [...current,i])}>
        <span>{i+1}. {module.title}</span><span className="text-xs text-dashboard-blue">{module.lessons.filter(l => demo.completed.includes(l.id)).length} / {module.lessons.length} lessons {expanded.includes(i) ? "▴" : "▾"}</span></button></h3>
      <AnimatePresence initial={false}>{expanded.includes(i) && <motion.div id={"module-"+i} initial={{ height:0, opacity:0 }} animate={{ height:"auto", opacity:1 }} exit={{ height:0, opacity:0 }} transition={{ duration: reduced ? 0 : .2 }} className="overflow-hidden">
        <ul className="mt-4 divide-y divide-dashboard-line">{module.lessons.map(lesson => {
          const done = demo.completed.includes(lesson.id);
          const next = lessons[lessons.indexOf(lesson)+1];
          return <li key={lesson.id} className="py-2"><button id={"lesson-"+lesson.id} aria-expanded={active === lesson.id} onClick={() => active === lesson.id ? setActive("") : open(lesson)} className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left text-sm hover:bg-dashboard-soft">
            {done ? <motion.span initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.2}} aria-label="Completed" className="rounded-full bg-green-100 p-1 text-green-700"><Icon name="check" className="size-4" /></motion.span> : <span aria-hidden="true" className="text-dashboard-blue">▷</span>}
            <span className="flex-1 font-medium">{lesson.title}</span><span className="text-xs text-dashboard-muted">{lesson.minutes} min</span></button>
            {active === lesson.id && <LessonPanel key={lesson.id} lesson={lesson} done={done} finish={() => finish(lesson.id)} next={next && (() => open(next))} />}</li>;
        })}</ul>
      </motion.div>}</AnimatePresence></section>)}
    {certificate && <CompletionDialog record={certificate} course={course} preview={preview}
      close={() => setCertificate(null)} next={nextCourse && (courses[nextCourse.key] ? "/student/courses/" : "/student/checkout/") + nextCourse.key} />}
  </div>;
}
