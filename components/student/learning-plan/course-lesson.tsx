"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useDemoCourse } from "./demo-course-progress";
import { LessonPanel } from "./course-curriculum";
import { Entrance, panel } from "../dashboard/overview-motion";
import type { Lesson } from "./curriculum/types";

export function CourseLesson({ student, courseId, lesson, lessonIds }: {
  student: string; courseId: string; lesson: Lesson; lessonIds: string[];
}) {
  const { acquired, started, completed, mark } = useDemoCourse(student, courseId, lessonIds);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (acquired && !started) mark("started");
  }, [acquired, started, mark]);
  const base = "/student/courses/" + courseId;
  if (!acquired) return <section className={panel}><p className="mb-3">Complete demo checkout to start this course on this device.</p><Link className="text-dashboard-blue underline" href={"/student/checkout/" + courseId}>Open demo checkout</Link></section>;
  const index = lessonIds.indexOf(lesson.id);
  const next = lessonIds[index + 1];
  return <Entrance className={panel}>
    <Link href={base} className="text-sm font-semibold text-dashboard-blue">← Back to Course Curriculum</Link>
    <p className="mt-5 text-sm text-dashboard-muted">Lesson {index + 1} of {lessonIds.length} · {lesson.minutes} min</p>
    <h2 className="mt-1 text-xl font-bold">{lesson.title}</h2>
    <p aria-live="polite" className="mt-3 text-sm">{completed.length} of {lessonIds.length} lessons completed</p>
    <progress className="w-full accent-primary" aria-label="Course progress" value={completed.length} max={lessonIds.length} />
    <LessonPanel lesson={lesson} done={completed.includes(lesson.id)} finish={() => setError(!mark(lesson.id))} />
    {error && <p role="alert">Allow browser storage to save lesson progress.</p>}
    {next && <Link className="mt-4 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white" href={base + "/lessons/" + next}>Next Lesson →</Link>}
  </Entrance>;
}
