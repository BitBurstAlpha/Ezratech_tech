import { curricula } from "@/components/student/learning-plan/curriculum";
import { readLearning } from "@/lib/learning/store";
import { DashboardCard, DashboardLink } from "@/components/student/dashboard/dashboard-card";
import { Icon } from "@/components/landing/icon";
import { session } from "@/lib/packages/session";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { LearningPlanTabs } from "@/components/student/learning-plan/learning-plan-tabs";
import { readStudentCourseGroups } from "@/lib/learning/student-courses";
import styles from "../dashboard/dashboard.module.css";
import { catalogue, owns } from "@/lib/packages/store";

export const metadata: Metadata = { title: "Learning Plan | EzraTech", description: "Targeted learning recommendations based on your skills assessment." };
export default async function StudentLearningPlanPage({ searchParams }: PageProps<"/student/learning-plan">) {
  const buyer = await session();
  const student = buyer?.role === "student" ? buyer : null;
  if (!student || !(await readLearning(student.user)).assessmentComplete) {
    return <div className={styles.dashboard}>
      <DashboardShell activePath="/student/learning-plan" title="Learning Plan" subtitle="Your personalised learning recommendations.">
        <DashboardCard title="Learning Plan Locked" action={<Icon name="lock" className="h-5 w-5 text-muted" />}>
          <p className="mb-5 text-sm leading-7 text-muted">Please complete your Skills Assessment to unlock your Learning Plan and access your recommended courses.</p>
          <DashboardLink href="/student/assessment" primary>Complete Skills Assessment</DashboardLink>
        </DashboardCard>
      </DashboardShell>
    </div>;
  }
  const allowed = await owns(student.user, "learning").catch(() => false);
  const packages = (await catalogue().catch(() => [])).filter(item => item.audience === "student").map(({ id, name, price, currency, active }) => ({ id, name, price, currency, active }));
  const query = await searchParams;
  const groups = await readStudentCourseGroups();
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan" title="My Learning Plan" subtitle="Track assigned learning for project readiness and courses you choose to explore.">{query.marketplace === "courses" && <p role="status" className="mb-4">Complete every required course below to continue towards Project Marketplace access.</p>}{query.error&&<p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-800">{query.error}</p>}<LearningPlanTabs initialTab={query.tab==="additional"?"additional":"assigned"} assignedCount={groups.assignedCourses.length} additionalCourses={groups.additionalCourses} removed={query.removed==="1"} plan={{localCheckout:false,studentKey:student.user,lessonIds:Object.fromEntries(Object.entries(curricula).map(([id, modules]) => [id, modules.flatMap(module => module.lessons.map(lesson => lesson.id))])),signedIn:true,paidAccess:allowed,packages}}/></DashboardShell></div>;
}
