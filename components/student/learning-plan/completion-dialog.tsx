"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@/components/landing/icon";
import type { DemoCourse } from "./demo-catalogue";
import type { Certificate } from "@/lib/certificates/types";

const secondary = "rounded-xl border border-dashboard-line px-4 py-3 text-center text-sm font-semibold hover:bg-dashboard-soft";

export function CompletionDialog({ record, course, preview, close, next }: {
  record: Certificate; course: DemoCourse; preview: string;
  close: () => void; next?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="completion-title" onCancel={close}
    className="fixed inset-0 m-auto max-h-[90svh] w-[min(32rem,92vw)] overflow-y-auto rounded-2xl bg-white p-0 text-dashboard-ink shadow-xl backdrop:bg-slate-900/30 backdrop:backdrop-blur-[2px]">
    <motion.div initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .2 }}
      className="relative space-y-4 p-6 text-center sm:p-8">
      <button aria-label="Close" onClick={close} className="absolute top-2 right-2 grid size-11 place-items-center rounded-full hover:bg-section">×</button>

        <div aria-hidden="true" className="mx-auto grid size-16 place-items-center rounded-full bg-green-50 text-3xl">🎉</div>
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800"><Icon name="check" className="size-4" />Course Completed</span>
        <h2 id="completion-title" className="text-2xl font-bold">Congratulations, {record.name}!</h2>
        <p className="text-sm leading-6">You have successfully completed all lessons in <strong>{course.title}</strong>. Your certificate is now available.</p>
        <Link href={preview} className="block w-full rounded-xl bg-dashboard-blue px-4 py-3 text-sm font-semibold text-white">View Certificate</Link>
      <div className="grid gap-2 sm:grid-cols-2">
        <Link className={secondary} href={"/student/courses/" + course.key} onClick={close}>Back to Course</Link>
        <Link className={secondary + " text-dashboard-blue"} onClick={close} href={next ?? "/student/learning-plan"}>Next Course</Link>
      </div>
    </motion.div>
  </dialog>;
}
