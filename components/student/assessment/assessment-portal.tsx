"use client";
import { MotionConfig } from "motion/react";
import { useStudentIdentity } from "../dashboard/student-identity";
import { DashboardShell } from "../dashboard/dashboard-shell";
import styles from "@/app/student/dashboard/dashboard.module.css";
import { AssessmentFlow } from "./assessment-flow";
import { AssessmentResults } from "./assessment-results";

export function AssessmentPortal({ result = false }: { result?: boolean }) {
  const profile = useStudentIdentity();
  return <MotionConfig reducedMotion="user"><div className={styles.dashboard}>
    <DashboardShell activePath="/student/assessment" title="Skills Assessment"
      subtitle="Understand your strengths and discover where to develop next."
      studentId={profile.actor === "emma" ? "emma-clarke" : undefined}>
      {result ? <AssessmentResults {...profile} /> : <AssessmentFlow {...profile} />}
    </DashboardShell>
  </div></MotionConfig>;
}
