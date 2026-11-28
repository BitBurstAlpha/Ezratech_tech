import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@/components/landing/icon";
import { ActionLink, Entrance, panel } from "../../dashboard/overview-motion";
import { useDemoProgress } from "../../progress/demo-progress";
import { developmentActivities } from "./development-data";

export function ResultLearning() {
  const { progress, activityStatus, learningPercent, learningCompletedCount } = useDemoProgress();
  const courses = progress.assignedCourses ?? developmentActivities;
  const reduced = useReducedMotion();
  return <Entrance order={4} className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-bold">Your Next Learning Plan</h2>
        <p className="mt-1 text-sm text-dashboard-muted">{courses.length ? `${learningCompletedCount} of ${courses.length} required courses completed` : "No courses have been assigned yet."}</p>
      </div>
      <ActionLink primary href="/student/learning-plan">Start Learning Plan</ActionLink>
    </div>
    {courses.length > 0 && <>
      <div role="progressbar" aria-label="Required course completion" aria-valuenow={learningPercent} aria-valuemin={0} aria-valuemax={100}
        className="my-5 h-1.5 overflow-hidden rounded-full bg-dashboard-soft">
        <motion.div className="h-full origin-left rounded-full bg-dashboard-blue" initial={reduced ? false : { scaleX: 0 }}
          animate={{ scaleX: learningPercent / 100 }} transition={{ duration: reduced ? 0 : 0.3 }} />
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {courses.map(course => {
          const state = activityStatus(course.id);
          const status = state === "completed" ? "Completed" : state === "in_progress" ? "In progress" : "Assigned";
          return <li key={course.id}><Link prefetch={false} href={`/student/learning-plan#course-${encodeURIComponent(course.id)}`}
            className="group flex h-full flex-col items-start gap-3 rounded-xl border border-dashboard-line p-4 hover:bg-dashboard-soft motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-0.5">
            <span className="flex w-full items-center justify-between gap-2 text-dashboard-blue"><Icon name="learning" className="size-5" /><Icon name="arrow" className="size-4" /></span>
            <h3 className="text-sm font-semibold">{course.title}</h3>
            <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-dashboard-muted">
              {course.duration && <span className="inline-flex items-center gap-1"><Icon name="clock" className="size-4" />{course.duration}</span>}
              <span className={state === "completed" ? "rounded-full bg-green-50 px-2 py-1 text-green-800" : "rounded-full bg-dashboard-soft px-2 py-1 text-dashboard-blue"}>{status}</span>
            </div>
          </Link></li>;
        })}
      </ul>
    </>}
  </Entrance>;
}
