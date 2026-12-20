"use client";

import { PackageForm } from "@/components/packages/forms";
import { useDemoCourse } from "./demo-course-progress";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Icon } from "@/components/landing/icon";
import { Entrance, panel } from "../dashboard/overview-motion";
import type { AssignedCourse, LearningActivity } from "./learning-data";

import { demoCatalogue, formatDemoPrice } from "./demo-catalogue";
import { practiceCourseComplete } from "@/lib/certificates/completion";
import { useContext } from "react";
import { PracticeContext } from "./demo-course-progress";

export type PackageOffer = { id: string; name: string; price: string | null; currency: string; active: boolean };
type Status = "not_started" | "in_progress" | "completed";
type Course = LearningActivity | AssignedCourse;
type Tile = {
  key: string; title: string; description: string; category: string; image: string; alt: string;
  kind: "Mandatory" | "Optional"; pricePence?: number; rating?: number; students?: number;
  activity?: Course; status?: Status; accessible?: boolean; packageId?: string | null; offer?: PackageOffer;
};

const actionStyle = "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-dashboard-blue px-3.5 py-2 text-sm font-semibold text-white hover:brightness-95 focus-visible:outline-dashboard-blue";
const rank = { not_started: 0, in_progress: 1, completed: 2 };
const control = "min-w-0 rounded-xl border border-dashboard-line bg-white px-4 py-2.5 text-sm focus-visible:outline-dashboard-blue";

function CourseCard({ localCheckout, tile, index, assessed, signedIn, studentKey, lessons, onOpen }: { localCheckout: boolean; studentKey: string | null; lessons: string[]; tile: Tile; index: number; assessed: boolean; signedIn: boolean; onOpen: (course: Course) => void }) {
  const reduced = useReducedMotion();
  const demo = useDemoCourse(studentKey, tile.key);
  const practice = useContext(PracticeContext)[tile.key];
  const demoLabel = practiceCourseComplete(tile.key, practice) ? "Completed" : demo.started ? "Continue Learning" : "Start Course";
  const { activity, status } = tile;
  const canBuy = signedIn && tile.offer?.active && Number(tile.offer.price) > 0;
  const label = status === "completed" ? "Completed" : status === "in_progress" ? "Continue Learning" : "Start Course";
  const checkoutPath = "/student/checkout/" + tile.key;
  const assessmentRequired = !assessed || !activity;
  function courseAction() {
    if (demo.acquired) return <Link className={actionStyle} href={"/student/courses/" + tile.key}>{demoLabel}</Link>;
    if (tile.accessible) {
      if (assessmentRequired) return <Link className={actionStyle} href="/student/assessment">Start Course</Link>;
      return <button className={actionStyle} onClick={() => onOpen(activity)}>{label}</button>;
    }
    if (tile.pricePence !== undefined) {
      if (localCheckout) return <PackageForm action="local-student" label="Buy Course" destination={checkoutPath} buttonClassName={actionStyle} />;
      return <Link className={actionStyle} prefetch={false} href={checkoutPath}>Buy Course</Link>;
    }
    if (canBuy) return <Link className={actionStyle} href="/student/packages">Buy</Link>;
    return <button disabled className={actionStyle + " opacity-50"}>Buy</button>;
  }
  return <motion.article id={activity ? 'course-' + activity.id : undefined}
    layout={reduced ? false : "position"} initial={reduced ? false : { opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : .22, delay: reduced ? 0 : Math.min(index, 5) * .025 } }}
    whileHover={reduced ? undefined : { y: -3 }} transition={{ duration: reduced ? 0 : .2 }}
    className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-dashboard-line bg-white shadow-sm">
    <div className="relative aspect-video overflow-hidden bg-dashboard-soft">
      <Image fill src={'/courses/course-' + tile.image + '.jpg'} alt={tile.alt}
        sizes="(min-width: 1280px) 360px, (min-width: 1024px) 30vw, (min-width: 768px) 50vw, 100vw"
        className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]" />
    </div>
    <div className="flex flex-1 flex-col px-4 pt-4">
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className={'shrink-0 rounded-md px-2 py-1 ' + (tile.kind === 'Mandatory' ? 'bg-dashboard-soft text-dashboard-blue' : 'bg-section text-dashboard-muted')}>{tile.kind}</span>
        <span className="truncate text-dashboard-muted" title={tile.category}>{tile.category}</span>
        {tile.rating !== undefined && <span className="ml-auto shrink-0" aria-label={`Prototype rating: ${tile.rating} out of 5`}><span aria-hidden="true" className="text-amber-600">★</span> {tile.rating.toFixed(1)}</span>}
      </div>
      <h2 className="mt-3 line-clamp-2 min-h-12 text-lg leading-6 font-semibold tracking-tight">{demo.acquired && tile.accessible ? (
        assessmentRequired ? <Link href="/student/assessment" title="Open assigned activity" className="hover:underline">{tile.title}</Link> :
          <button type="button" onClick={() => onOpen(activity)} title="Open assigned activity" className="text-left hover:underline">{tile.title}</button>
      ) : tile.title}</h2>
      <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-dashboard-muted">{tile.description}</p>
      <div className="mt-auto flex min-h-12 items-center justify-between gap-2 py-3 text-xs text-dashboard-muted">
        {!!lessons.length && <span className="inline-flex items-center gap-1.5"><Icon name="learning" className="size-4 shrink-0 text-dashboard-blue" />
          {demo.acquired ? `${demo.completed.length}/${lessons.length} completed` : `${lessons.length} lessons`}
        </span>}
        {tile.students !== undefined && <span aria-label={`${tile.students} prototype students`}>{tile.students.toLocaleString("en-GB")} students</span>}
        {tile.pricePence === undefined && !tile.accessible && <span>{canBuy ? "Purchase through " + tile.offer?.name + "." : signedIn ? "Package checkout is not available." : "Sign in to view package access."}</span>}
      </div>
    </div>
    <footer className="mx-4 flex items-center justify-between gap-2 border-t border-dashboard-line py-3">
      <span className="font-semibold tabular-nums text-dashboard-ink">{tile.pricePence !== undefined && formatDemoPrice(tile.pricePence)}</span>
      {courseAction()}
    </footer>
  </motion.article>;
}

export function CourseCatalogue({ localCheckout, courses, packages, careerGoal, completed, percent, activityStatus, assessed, paidAccess, signedIn, studentKey = null, lessonIds = {}, onOpen, assignedOnly = false }: {
  studentKey?: string | null; lessonIds?: Record<string,string[]>;
  localCheckout: boolean; signedIn: boolean; assessed: boolean; courses: Course[]; packages: PackageOffer[]; careerGoal: string; completed: number; percent: number;
  activityStatus: (id: string) => Status; paidAccess: boolean; onOpen: (course: Course) => void; assignedOnly?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All Courses");
  const [sort, setSort] = useState("Recommended");
  const reduced = useReducedMotion();
  const learningPackage = packages.find(item => item.id === "learning");
  const tiles: Tile[] = demoCatalogue.filter(item => !assignedOnly || courses.some(course => course.id === item.key)).map(item => ({
    ...item, offer: item.kind === "Mandatory" && (!assessed || courses.some(course => course.id === item.key)) ? learningPackage : undefined,
    accessible: item.kind === "Mandatory" && paidAccess && !assessed,
  }));
  for (const activity of courses) {
    let tile = tiles.find(item => item.key === activity.id);
    if (!tile) {
      tile = { key: "assigned-" + activity.id, kind: "Mandatory", category: "Career Readiness",
        image: "project-delivery", alt: "Project planning workspace", title: activity.title, description: activity.description };
      tiles.push(tile);
    }
    const packageId = "packageId" in activity ? activity.packageId : activity.id === "planning" ? "learning" : null;
    Object.assign(tile, { activity, kind: "Mandatory", title: activity.title, description: activity.description,
      status: activityStatus(activity.id), offer: packages.find(item => item.id === packageId),
      accessible: signedIn && "accessible" in activity && activity.accessible && (packageId !== "learning" || paidAccess) });
  }
  const search = query.trim().toLowerCase();
  const visible = tiles.filter(tile => (filter === "All Courses" || filter === tile.kind) &&
    [tile.title, tile.description, tile.category].some(value => value.toLowerCase().includes(search)));
  if (sort === "Title A-Z") visible.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "Progress") visible.sort((a, b) => (b.status ? rank[b.status] : -1) - (a.status ? rank[a.status] : -1));
  if (sort === "Highest rating") visible.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (sort === "Most popular") visible.sort((a, b) => (b.students ?? 0) - (a.students ?? 0));
  return <div className="space-y-5 text-dashboard-ink">
    <Entrance className={panel}>
      <dl className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4 xl:grid-cols-[1.3fr_1fr_1fr_1fr_1.4fr]">
        {Object.entries({ "Career goal": careerGoal || "Not set yet", "Mandatory assigned": courses.length, "Mandatory completed": completed, ...(assignedOnly ? {} : { "Optional available": tiles.filter(tile => tile.kind === "Optional").length }) }).map(([label, value]) =>
          <div key={label}><dt className="text-xs text-dashboard-muted">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}
        <div className="col-span-full xl:col-span-1"><dt className="text-xs text-dashboard-muted">Mandatory progress</dt>
          <dd className="mt-1 font-semibold text-dashboard-blue">{percent}%
            <div role="progressbar" aria-label="Mandatory learning progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-1.5 overflow-hidden rounded-full bg-dashboard-soft">
              <motion.div className="h-full origin-left rounded-full bg-dashboard-blue" initial={false} animate={{ scaleX: percent / 100 }} transition={{ duration: reduced ? 0 : .3 }} />
            </div></dd></div>
      </dl>
    </Entrance>
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <input type="search" aria-label="Search courses" placeholder="Search courses…" value={query} onChange={e => setQuery(e.target.value)} className={control + " flex-1"} />
      <select aria-label="Sort courses" value={sort} onChange={e => setSort(e.target.value)} className={control}>
        {["Recommended", "Title A-Z", "Progress", "Highest rating", "Most popular"].map(item => <option key={item}>{item}</option>)}</select>
      <select aria-label="Filter courses" value={filter} onChange={e => setFilter(e.target.value)} className={control}>
        {(assignedOnly ? ["All Courses", "Mandatory"] : ["All Courses", "Mandatory", "Optional"]).map(item => <option key={item}>{item}</option>)}</select>
    </div>
    <p className="text-xs text-dashboard-muted"><strong>Prototype data</strong> · Course prices, ratings and student counts are illustrative. Buy Course opens a payment-free checkout preview.</p>
    {visible.length ? <div className="grid auto-rows-fr gap-5 md:grid-cols-2 lg:grid-cols-3">
      {visible.map((tile, index) => <CourseCard localCheckout={localCheckout} studentKey={studentKey} lessons={lessonIds[tile.key] ?? []} key={tile.key} tile={tile} index={index} assessed={assessed} signedIn={signedIn} onOpen={onOpen} />)}
    </div> : <p role="status" className={panel}>No courses match. Try another search or choose a different filter.</p>}
  </div>;
}
