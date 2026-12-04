"use client";
import { useContext } from "react";
import Link from "next/link";
import { PracticeContext } from "./demo-course-progress";
import { certificateDate } from "@/lib/certificates/types";

export function MyCertificates() {
  const courses = useContext(PracticeContext);
  const certificates = Object.values(courses).flatMap(course => course.certificate ?? [])
    .sort((a,b) => b.completedAt.localeCompare(a.completedAt));
  return <section className="rounded-2xl border border-dashboard-line bg-white p-5 shadow-sm">
    <h2 className="mb-4 text-lg font-bold">My Certificates</h2>
    {certificates.length ? <ul className="grid gap-4 lg:grid-cols-2">{certificates.map(record => {
      const preview = "/student/courses/" + record.courseId + "/certificate";
      return <li key={record.reference} className="space-y-2 rounded-xl border border-dashboard-line p-4 text-sm">
        <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">Completed</span>
        <h3 className="font-semibold">{record.title}</h3>
        <p>Completed {certificateDate(record.completedAt)}</p>
        <p className="break-all text-xs text-dashboard-muted">{record.reference}</p>
        <div className="flex flex-wrap gap-4 pt-2 font-semibold text-primary">
          <Link href={preview}>View Certificate</Link><a href={preview + "/pdf?download=1"}>Download PDF</a>
        </div>
      </li>;
    })}</ul> : <p className="text-sm text-dashboard-muted">No certificates earned yet. Complete all lessons in a course to unlock your certificate.</p>}
  </section>;
}
