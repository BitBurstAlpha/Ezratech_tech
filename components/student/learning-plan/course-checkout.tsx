"use client";

import { useDemoCourse } from "./demo-course-progress";
import { CourseConfirmation, type CourseSummary } from "./course-confirmation";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Entrance, panel } from "../dashboard/overview-motion";
import { Icon } from "@/components/landing/icon";
import { formatDemoPrice, type DemoCourse } from "./demo-catalogue";

const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:transition-colors";

export function CourseCheckout({ course, student, firstLesson, summary }: { summary: CourseSummary; firstLesson: string; student: string; course: DemoCourse }) {
  const demo = useDemoCourse(student, course.key);
  const router = useRouter();
  const [error, setError] = useState(false);
  const discount = 0;
  const tax = 0;
  const subtotal = course.pricePence - discount;
  const total = subtotal + tax;
  if (demo.acquired) return <CourseConfirmation course={course} summary={summary} firstLesson={firstLesson} receipt={demo.receipt} />;
  return <>
    <Entrance><h1 className="text-2xl font-bold">Order details</h1>
      <p className="mb-6 mt-1 text-sm text-dashboard-muted">Review your selected course before completing checkout.</p>
    </Entrance>
    <div className="grid items-start gap-6 md:grid-cols-[7fr_5fr]">
      <div className="min-w-0 space-y-6">
        <Entrance order={1} className="overflow-hidden rounded-2xl border border-dashboard-line bg-white shadow-sm">
          <div className="relative aspect-video"><Image fill src={'/courses/course-' + course.image + '.jpg'} alt={course.alt} sizes="(min-width: 768px) 520px, 100vw" className="object-cover" /></div>
          <div className="space-y-3 p-5">
            <div className="flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-md bg-dashboard-soft px-2 py-1 text-dashboard-blue">{course.kind}</span><span className="rounded-md bg-section px-2 py-1">{course.category}</span></div>
            <h2 className="text-xl font-semibold">{course.title}</h2><p className="text-sm text-dashboard-muted">{course.description}</p>
            <p className="font-semibold tabular-nums text-green-700">{formatDemoPrice(course.pricePence)}</p>
          </div>
        </Entrance>
        <Entrance order={2} className={panel}><fieldset className="space-y-3">
          <legend className="mb-3 font-semibold">Payment method preview</legend>
          {["Demo Visa Card", "Demo Student Portal Balance"].map((method, i) =>
            <label key={method} className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashboard-line p-3 text-sm font-medium has-checked:border-primary has-checked:bg-dashboard-soft has-focus-visible:ring-2 has-focus-visible:ring-primary motion-safe:transition-colors motion-safe:duration-200">
              <input type="radio" name="demo-method" defaultChecked={i === 0} className="accent-primary" />{method}
            </label>)}
        </fieldset></Entrance>
      </div>
      <Entrance order={2} className="min-w-0 space-y-4">
        <section className={panel}><h2 className="mb-4 font-semibold">Order summary</h2>
          <dl className="space-y-3 text-sm">{Object.entries({ "Original price": course.pricePence, Discount: discount, Subtotal: subtotal, Tax: tax, Total: total }).map(([label, amount]) =>
            <div key={label} className={"flex justify-between gap-4 " + (label === "Subtotal" || label === "Total" ? "border-t border-dashboard-line pt-3 font-semibold" : "")}><dt>{label}</dt><dd className="tabular-nums">{formatDemoPrice(amount)}</dd></div>)}</dl>
        </section>
        <p className="rounded-xl bg-dashboard-soft p-3 text-sm font-semibold text-dashboard-blue">Prototype checkout: No payment will be taken</p>
        <p className="text-xs text-dashboard-muted">Prototype access and lesson progress are saved for your student identity for your student identity.</p>
        {error && <p role="alert">Demo enrolment could not be saved. Please try again.</p>}
        <button type="button" className={primary + " w-full"} onClick={async () => { const saved = await demo.checkout(); setError(!saved); if (saved) router.refresh(); }}>Complete Demo Checkout<Icon name="arrow" className="size-4" /></button>
      </Entrance>
    </div>
  </>;
}
