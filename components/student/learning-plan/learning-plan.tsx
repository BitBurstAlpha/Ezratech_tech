"use client";
import { useStudentIdentity } from "@/components/student/dashboard/student-identity";
import { useState } from "react";
import { CourseCatalogue, type PackageOffer } from "./course-catalogue";
import { DashboardCard, DashboardLink } from "@/components/student/dashboard/dashboard-card";
import { ActivityDialog } from "./activity-dialog";
import { prototypeNote, type LearningActivity } from "./learning-data";
import { developmentLearningPlan, developmentActivities, reassessmentAvailable } from "@/components/student/assessment/development/development-data";
import { useDemoProgress } from "@/components/student/progress/demo-progress";
export function LearningPlan({ localCheckout, paidAccess, packages, signedIn, studentKey, lessonIds }: { localCheckout: boolean; studentKey: string | null; lessonIds: Record<string,string[]>; signedIn: boolean; paidAccess: boolean; packages: PackageOffer[] }) {
  const identity = useStudentIdentity();
  const { progress: demoProgress, dispatch, learningComplete: allComplete, learningPercent: progress, learningCompletedCount: completedCount, activityStatus, projectsUnlocked, readinessUnlocked, workspaceUnlocked } = useDemoProgress();
  const assigned = demoProgress.assignedCourses;
  const mandatory = signedIn ? assigned ?? [] : [];
  const available = reassessmentAvailable(demoProgress);
  const practiceNeeded = demoProgress.assessment.reassessment.status === "more_practice";
  const [active, setActive] = useState<LearningActivity | null>(null);
  async function open(activity: LearningActivity) {
    if (await dispatch({ type: "startActivity", id: activity.id })) setActive(activity);
  }
  async function complete(id: string) {
    if (!await dispatch({ type: "completeActivity", id })) return;
    if (practiceNeeded && id === "planning") await dispatch({ type: "completeReassessmentPractice" });
    setActive(null);
  }
  return <div className="space-y-6">
    {!demoProgress.assessmentComplete && <DashboardCard title="Complete your skills assessment"><DashboardLink href="/student/assessment">Open skills assessment</DashboardLink></DashboardCard>}
    <CourseCatalogue localCheckout={localCheckout} studentKey={studentKey} lessonIds={lessonIds} courses={mandatory} packages={packages} careerGoal={identity.careerGoal}
      signedIn={signedIn} completed={signedIn ? completedCount : 0} percent={signedIn ? progress : 0} activityStatus={activityStatus}
      assessed={demoProgress.assessmentComplete} paidAccess={paidAccess} onOpen={open} />
    {demoProgress.assessmentComplete && practiceNeeded && paidAccess && (assigned ? assigned.some(course => course.id === "planning" && course.accessible) : paidAccess) && <DashboardCard title="Additional Practice Recommended"><p className="mb-4 text-sm leading-7 text-muted">Practise communicating a delay, its impact and a recovery plan before another reassessment. Your completed learning activities remain recorded.</p><button type="button" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white" onClick={() => open({ ...developmentActivities[0], title: "Recovery Planning Practice" })}>Start Additional Practice</button></DashboardCard>}
    {demoProgress.assessmentComplete && allComplete && <section role="status" className="rounded-xl border border-primary/20 bg-blue-light p-6"><h2 className="text-2xl font-semibold">Learning Plan Complete</h2><p className="my-4 text-sm leading-6 text-muted">{developmentLearningPlan.completionDescription}</p>{projectsUnlocked ? <DashboardLink href="/student/projects" primary>Explore Project Marketplace</DashboardLink> : readinessUnlocked ? <DashboardLink href="/student/readiness" primary>Continue to Readiness Check</DashboardLink> : available ? <DashboardLink href="/student/reassessment" primary>Start Reassessment</DashboardLink> : <DashboardLink href="/student/assessment/result">View Assessment Status</DashboardLink>}</section>}
    {demoProgress.assessmentComplete && workspaceUnlocked && <DashboardCard title="Project Workspace"><DashboardLink primary href="/student/workspace/northstar-sales-analysis">Open Workspace</DashboardLink></DashboardCard>}
    <p className="text-xs leading-6 text-muted"><span className="font-semibold">Prototype Demo</span> · {prototypeNote}</p>
    {active && <ActivityDialog key={active.id} activity={active} onClose={() => setActive(null)} onComplete={complete} />}
  </div>;
}
