import Link from "next/link";
import { enrolAction, removeOptionalCourseAction } from "@/app/student/courses/actions";
import type { StudentCourse } from "@/lib/learning/student-courses";
export function OptionalCourseControls({course}:{course:StudentCourse}){
 if(course.assigned)return <p className="text-sm font-semibold text-green-700">Assigned in your Learning Plan</p>;
 if(course.enrolled)return <details className="mt-4 rounded-lg border border-border bg-section p-3 text-sm"><summary className="cursor-pointer font-semibold text-primary">Remove from Additional Courses</summary><p className="my-3 text-muted">This removes the course from your active list. Your lessons, assessment attempts, and any certificate remain saved. You can re-enrol later.</p><form action={removeOptionalCourseAction}><input type="hidden" name="courseId" value={course.id}/><button className="rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold text-red-700">Confirm removal</button></form></details>;
 if(!course.entitled)return <p className="mt-3 text-sm text-amber-800">An active package is required. <Link className="underline" href="/student/packages">View packages</Link></p>;
 if(course.student_delivery==="legacy_demo"&&!course.demo_receipt)return <p className="mt-3 text-sm text-muted">Complete demo checkout to add this course to Additional Courses.</p>;
 return <form action={enrolAction} className="mt-4"><input type="hidden" name="courseId" value={course.id}/><button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">{course.previously_enrolled?"Re-enrol in Course":"Enrol in Course"}</button></form>;
}
