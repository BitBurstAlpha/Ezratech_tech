import { notFound } from "next/navigation";
import { requireCourseStudent } from "@/lib/learning/course-session";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { curricula } from "@/components/student/learning-plan/curriculum";
import { demoCatalogue } from "@/components/student/learning-plan/demo-catalogue";
import { Curriculum } from "@/components/student/learning-plan/course-curriculum";
import styles from "../../../../dashboard/dashboard.module.css";

export default async function Page({ params }: PageProps<"/student/courses/[courseId]/lessons/[lessonId]">) {
  const { courseId, lessonId } = await params;
  const course = demoCatalogue.find(item => item.key === courseId);
  if (!course) notFound();
  const modules = curricula[course.key];
  const moduleEntry = modules.find(item => item.lessons.some(lesson => lesson.id === lessonId));
  const lesson = moduleEntry?.lessons.find(item => item.id === lessonId);
  if (!moduleEntry || !lesson) notFound();
  const student = await requireCourseStudent('/student/courses/' + courseId + '/lessons/' + lessonId);
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan" title={course.title} subtitle={moduleEntry.title}>
    <Curriculum key={student.user + courseId + lesson.id} student={student.user} course={course} modules={modules} initialLesson={lesson.id} />
  </DashboardShell></div>;
}
