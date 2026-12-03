import { requireCourseStudent } from "@/lib/learning/course-session";
import { curricula } from "@/components/student/learning-plan/curriculum";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Brand } from "@/components/landing/brand";
import { CourseCheckout } from "@/components/student/learning-plan/course-checkout";
import { demoCatalogue } from "@/components/student/learning-plan/demo-catalogue";

export const metadata = { title: "Order details | EzraTech" };

export default async function Page({ params }: PageProps<"/student/checkout/[courseId]">) {
  const { courseId } = await params;
  const course = demoCatalogue.find(item => item.key === courseId);
  if (!course) notFound();
  const student = await requireCourseStudent("/student/checkout/" + course.key);
  const modules = curricula[course.key];
  const lessons = modules.flatMap(module => module.lessons);
  return <div className="min-h-screen bg-section text-dashboard-ink">
    <header className="border-b border-dashboard-line bg-white px-4 py-4">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
        <Link href="/student/learning-plan" className="text-sm font-semibold text-dashboard-blue hover:underline">← Back to Course Packages</Link>
        <Brand />
      </div>
    </header>
    <main className="mx-auto max-w-[58rem] px-4 py-8"><CourseCheckout summary={{ modules: modules.length, lessons: lessons.length, minutes: lessons.reduce((sum, lesson) => sum + lesson.minutes, 0) }} firstLesson={lessons[0].id} student={student.user} key={course.key} course={course} /></main>
  </div>;
}
