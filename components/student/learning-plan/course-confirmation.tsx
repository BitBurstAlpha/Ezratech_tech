"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Icon, type IconName } from "@/components/landing/icon";
import { Entrance } from "../dashboard/overview-motion";
import { formatDemoPrice, type DemoCourse } from "./demo-catalogue";
import type { DemoReceipt } from "./demo-course-progress";

export type CourseSummary = { modules: number; lessons: number; minutes: number };
const benefits: { icon: IconName; label: string }[] = [
  { icon: "learning", label: "Full lesson access" },
  { icon: "assessment", label: "Practical exercises" },
  { icon: "student", label: "Sample certificate available after completion" },
];

export function CourseConfirmation({ course, receipt, summary, firstLesson }: {
  course: DemoCourse; receipt: DemoReceipt | null; summary: CourseSummary; firstLesson: string;
}) {
  const reduced = useReducedMotion();
  return <div className="mx-auto grid min-h-[calc(100svh-9rem)] max-w-3xl content-center">
    <Entrance className="overflow-hidden rounded-2xl border border-dashboard-line bg-white shadow-sm">
      <header className="flex flex-col items-center border-b border-green-100 bg-green-50 px-5 py-9 text-center">
        <motion.span initial={reduced ? false : { scale: 0.8 }} animate={{ scale: 1 }} transition={{ duration: reduced ? 0 : 0.25 }}
          className="mb-5 grid size-14 place-items-center rounded-full bg-green-700 text-white ring-8 ring-green-100">
          <Icon name="check" className="size-7" />
        </motion.span>
        <h1 tabIndex={-1} ref={node => node?.focus({ preventScroll: true })} className="text-2xl font-bold tracking-tight">Payment Successful!</h1>
        <p className="mt-2 max-w-lg text-pretty text-sm leading-relaxed">Your demo enrolment is confirmed and you now have access to this course. No real payment was taken.</p>
      </header>
      <div className="space-y-6 p-5 sm:p-8">
        <article className="flex flex-col gap-4 rounded-xl border border-dashboard-line bg-section p-4 sm:flex-row sm:items-center">
          <div className="relative aspect-video overflow-hidden rounded-lg sm:w-44 sm:shrink-0">
            <Image fill src={'/courses/course-' + course.image + '.jpg'} alt={course.alt} sizes="(min-width: 640px) 176px, 100vw" className="object-cover" />
          </div>
          <div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded bg-dashboard-soft px-2 py-1 uppercase text-dashboard-blue">{course.kind}</span>
              <span className="rounded bg-white px-2 py-1 uppercase">{course.category}</span>
              <span className="rounded-full bg-green-100 px-2 py-1 text-green-800">Enrolled</span>
            </div>
            <h2 className="my-2 text-lg font-semibold">{course.title}</h2>
            <p className="text-sm text-dashboard-muted">{summary.modules} modules · {summary.lessons} lessons · {summary.minutes} min estimated</p>
          </div>
        </article>
        {receipt ? <dl aria-label="Demo receipt" className="grid gap-4 rounded-xl border border-dashboard-line bg-section p-4 text-sm sm:grid-cols-3">
          <div><dt>Order reference</dt><dd className="mt-1 font-mono font-semibold">{receipt.reference}</dd></div>
          <div><dt>Date</dt><dd className="mt-1 font-semibold"><time dateTime={receipt.completedAt}>{new Date(receipt.completedAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</time></dd></div>
          <div><dt>Demo amount</dt><dd className="mt-1 font-semibold text-green-700">{formatDemoPrice(receipt.pricePence)}</dd></div>
        </dl> : <p className="rounded-xl bg-section p-4 text-sm">Your existing demo enrolment predates order receipts. Course price · {formatDemoPrice(course.pricePence)}</p>}
        <ul className="grid gap-2 sm:grid-cols-3">{benefits.map(({ icon, label }) => <li key={icon} className="flex items-center gap-2 rounded-lg bg-dashboard-soft/50 p-3 text-xs font-medium">
          <Icon name={icon} className="size-4 shrink-0 text-dashboard-blue" />{label}
        </li>)}</ul>
        <nav aria-label="Course actions" className="flex flex-col gap-3 border-t border-dashboard-line pt-4 sm:flex-row sm:justify-between">
          <Link href="/student/learning-plan" className="rounded-xl border border-dashboard-line px-4 py-3 text-center text-sm font-semibold hover:bg-section">Browse Course Packages</Link>
          <Link href={'/student/courses/' + course.key + '/lessons/' + firstLesson} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover">Start Learning <Icon name="arrow" className="size-4" /></Link>
        </nav>
      </div>
    </Entrance>
  </div>;
}
