import { curricula } from "@/components/student/learning-plan/curriculum";
import { headers } from "next/headers";
import { localStudentAvailable, session } from "@/lib/packages/session";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { LearningPlan } from "@/components/student/learning-plan/learning-plan";
import styles from "../dashboard/dashboard.module.css";
import { catalogue, owns } from "@/lib/packages/store";

export const metadata: Metadata = { title: "Learning Plan | EzraTech", description: "Targeted learning recommendations based on your skills assessment." };
export default async function StudentLearningPlanPage({ searchParams }: PageProps<"/student/learning-plan">) {
  const buyer = await session();
  const student = buyer?.role === "student" ? buyer : null;
  const localCheckout = !buyer && localStudentAvailable((await headers()).get("host"));
  const allowed = student ? await owns(student.user, "learning").catch(() => false) : false;
  const packages = (await catalogue().catch(() => [])).filter(item => item.audience === "student").map(({ id, name, price, currency, active }) => ({ id, name, price, currency, active }));
  const { marketplace } = await searchParams;
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan" title="Learning Plan" subtitle="Explore your required career-readiness courses and optional specialist courses.">{!student && <p role="status" className="mb-4">Project Marketplace is locked. <a className="underline" href="/demo#payment-demo">Select a student identity in the Demo Control Centre</a> before starting courses to record verified progress.</p>}{marketplace === "courses" && <p role="status" className="mb-4">Complete every required course below to continue towards Project Marketplace access.</p>}<LearningPlan localCheckout={localCheckout} studentKey={student?.user ?? null} lessonIds={Object.fromEntries(Object.entries(curricula).map(([id, modules]) => [id, modules.flatMap(module => module.lessons.map(lesson => lesson.id))]))} signedIn={Boolean(student)} paidAccess={allowed} packages={packages} /></DashboardShell></div>;
}
