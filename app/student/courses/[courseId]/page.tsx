import { notFound } from "next/navigation";

import { requireCourseStudent } from "@/lib/learning/course-session";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { demoCatalogue } from "@/components/student/learning-plan/demo-catalogue";
import { curricula } from "@/components/student/learning-plan/curriculum";
import { Curriculum } from "@/components/student/learning-plan/course-curriculum";
import styles from "../../dashboard/dashboard.module.css";

export default async function Page({ params }: PageProps<"/student/courses/[courseId]">) {
  const { courseId } = await params;
  const course = demoCatalogue.find(item => item.key === courseId);
  if (!course) notFound();
  const student = await requireCourseStudent("/student/courses/" + course.key);
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan" title="Course Curriculum" subtitle="Practice lessons and track your prototype course progress.">
    <Curriculum key={student.user + courseId} student={student.user} course={course} modules={curricula[course.key]} />
  </DashboardShell></div>;
}
