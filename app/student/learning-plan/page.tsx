import { curricula } from "@/components/student/learning-plan/curriculum";
import { readLearning } from "@/lib/learning/store";
import { DashboardCard, DashboardLink } from "@/components/student/dashboard/dashboard-card";
import { Icon } from "@/components/landing/icon";
import { session } from "@/lib/packages/session";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { LearningPlan } from "@/components/student/learning-plan/learning-plan";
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
  const { marketplace } = await searchParams;
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan" title="Learning Plan" subtitle="Explore your required career-readiness courses and optional specialist courses.">{marketplace === "courses" && <p role="status" className="mb-4">Complete every required course below to continue towards Project Marketplace access.</p>}<LearningPlan localCheckout={false} studentKey={student.user} lessonIds={Object.fromEntries(Object.entries(curricula).map(([id, modules]) => [id, modules.flatMap(module => module.lessons.map(lesson => lesson.id))]))} signedIn paidAccess={allowed} packages={packages} /></DashboardShell></div>;
}
