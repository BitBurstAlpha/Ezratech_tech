"use client";
import { useStudentIdentity } from "@/components/student/dashboard/student-identity";
import { useState } from "react";
import { Icon } from "@/components/landing/icon";
import { DashboardCard, DashboardLink } from "@/components/student/dashboard/dashboard-card";
import { ActivityDialog } from "./activity-dialog";
import { prototypeNote, type LearningActivity } from "./learning-data";
import { developmentLearningPlan, developmentActivities, reassessmentAvailable } from "@/components/student/assessment/development/development-data";
import { useDemoProgress } from "@/components/student/progress/demo-progress";
export function LearningPlan({ paidAccess }: { paidAccess: boolean }) {
  const identity = useStudentIdentity();
  const { progress: demoProgress, dispatch, learningComplete: allComplete, learningPercent: progress, learningCompletedCount: completedCount, activityStatus, projectsUnlocked, readinessUnlocked, workspaceUnlocked } = useDemoProgress();
  const assigned = demoProgress.assignedCourses;
  const plan = assigned ? { ...developmentLearningPlan,
    estimatedTime: assigned.reduce((sum, course) => sum + course.minutes, 0) + " minutes",
    areas: [{ title: "Assigned courses", reason: "EzraTech selected these courses for your learning plan.", activities: assigned }],
  } : developmentLearningPlan;
  const available = reassessmentAvailable(demoProgress);
  const practiceNeeded = demoProgress.assessment.reassessment.status === "more_practice";
  const started = demoProgress.startedActivities;
  const [active, setActive] = useState<LearningActivity | null>(null);
  const activityCount = plan.areas.reduce((count, area) => count + area.activities.length, 0);
  async function open(activity: LearningActivity) {
    if (await dispatch({ type: "startActivity", id: activity.id })) setActive(activity);
  }
  async function complete(id: string) {
    if (!await dispatch({ type: "completeActivity", id })) return;
    if (practiceNeeded && id === "planning") await dispatch({ type: "completeReassessmentPractice" });
    setActive(null);
  }
  if (!demoProgress.assessmentComplete) return <DashboardCard title="Complete your skills assessment"><DashboardLink href="/student/assessment">Open skills assessment</DashboardLink></DashboardCard>;
  return <div className="space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">{identity.name} <span className="mx-2 text-border">/</span>Career goal: <span className="font-semibold text-ink">{identity.careerGoal || "Not set yet"}</span></p><span className="rounded-full border border-primary/20 bg-blue-light px-3 py-1.5 text-xs font-medium text-primary">AI-assisted recommendation</span></div><p className="text-xs leading-6 text-muted">Recommendations are based on your assessment evidence and are simulated for this prototype.</p>
    <DashboardCard title="Learning Plan Summary" action={<span className="rounded-full bg-blue-light px-3 py-1.5 text-xs font-semibold text-primary">{allComplete ? "Completed" : "In Progress"}</span>}><dl className="grid gap-5 sm:grid-cols-3">{[{ label: "Required Courses", value: activityCount }, { label: "Estimated Learning Time", value: plan.estimatedTime }].map(item => <div key={item.label}><dt className="text-xs text-muted">{item.label}</dt><dd className="mt-2 text-xl font-semibold">{item.value}</dd></div>)}</dl><div className="mb-3 mt-6 flex items-center justify-between text-sm"><span className="text-muted">Learning progress</span><span className="font-semibold text-primary" aria-live="polite">{progress}%</span></div><div role="progressbar" aria-label="Learning plan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-section"><div className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${progress}%` }} /></div><p className="mt-3 text-xs text-muted">{completedCount} of {activityCount} required courses completed</p></DashboardCard>
    <DashboardCard title="Why am I seeing this plan?"><ul className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{plan.sources.map(source => <li key={source} className="flex items-center gap-2 text-sm"><Icon name="check" className="h-4 w-4 text-primary" />{source}</li>)}</ul><p className="text-sm leading-6 text-muted">{plan.rationale}</p></DashboardCard>
    {plan.areas.map(area => <DashboardCard key={area.title} title={area.title} action={<span className="rounded-full bg-section px-3 py-1.5 text-xs text-muted">Required</span>}><div className="mb-5 border-l-2 border-primary/30 pl-4"><h3 className="mb-2 text-xs font-semibold text-primary">Why this was recommended</h3><p className="max-w-3xl text-sm leading-6 text-muted">{area.reason}</p></div><div className={`grid gap-4 ${area.activities.length > 1 ? "lg:grid-cols-2" : ""}`}>{area.activities.map(activity => { const state = activityStatus(activity.id); const done = state === "completed"; const status = done ? "Completed" : state === "in_progress" ? "In Progress" : "Not Started"; return <article id={`course-${activity.id}`} key={activity.id} className="flex flex-col rounded-lg border border-border bg-section p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted">{activity.type}</span><span className={`inline-flex items-center gap-1 text-xs font-medium ${done ? "text-green-700" : "text-muted"}`}>{done && <Icon name="check" className="h-3.5 w-3.5" />}{status}</span></div><h3 className="text-base font-semibold">{activity.title}</h3><p className="mb-4 mt-3 text-sm leading-6 text-muted">{activity.description}</p><p className="mb-5 flex items-center gap-2 text-xs text-muted"><Icon name="clock" className="h-4 w-4" />{activity.duration}</p>{(assigned ? !assigned.find(course => course.id === activity.id)?.accessible : activity.id === "planning" && !paidAccess) ? <DashboardLink href="/student/packages">View Learning Package</DashboardLink> : <button type="button" onClick={() => open(activity)} className="mt-auto inline-flex w-fit items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">{done ? "Review Activity" : started.includes(activity.id) ? "Continue Activity" : activity.button}<Icon name="arrow" className="h-4 w-4" /></button>}</article>; })}</div></DashboardCard>)}
    <DashboardCard title="Your Demonstrated Strengths"><ul className="mb-4 flex flex-wrap gap-3">{plan.strengths.map(strength => <li key={strength} className="rounded-lg bg-blue-light px-3 py-2 text-sm font-medium text-primary">{strength}</li>)}</ul><p className="text-sm leading-6 text-muted">{plan.strengthsDescription}</p></DashboardCard>
    {practiceNeeded && (assigned ? assigned.some(course => course.id === "planning" && course.accessible) : paidAccess) && <DashboardCard title="Additional Practice Recommended"><p className="mb-4 text-sm leading-7 text-muted">Practise communicating a delay, its impact and a recovery plan before another reassessment. Your completed learning activities remain recorded.</p><button type="button" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white" onClick={() => open({ ...developmentActivities[0], title: "Recovery Planning Practice" })}>Start Additional Practice</button></DashboardCard>}
    {allComplete && <section role="status" className="rounded-xl border border-primary/20 bg-blue-light p-6"><h2 className="text-2xl font-semibold">Learning Plan Complete</h2><p className="my-4 text-sm leading-6 text-muted">{plan.completionDescription}</p>{projectsUnlocked ? <DashboardLink href="/student/projects" primary>Explore Project Marketplace</DashboardLink> : readinessUnlocked ? <DashboardLink href="/student/readiness" primary>Continue to Readiness Check</DashboardLink> : available ? <DashboardLink href="/student/reassessment" primary>Start Reassessment</DashboardLink> : <DashboardLink href="/student/assessment/result">View Assessment Status</DashboardLink>}</section>}
    {workspaceUnlocked && <DashboardCard title="Project Workspace"><DashboardLink primary href="/student/workspace/northstar-sales-analysis">Open Workspace</DashboardLink></DashboardCard>}
    <p className="text-xs leading-6 text-muted"><span className="font-semibold">Prototype Demo</span> · {prototypeNote}</p>
    {active && <ActivityDialog key={active.id} activity={active} onClose={() => setActive(null)} onComplete={complete} />}
  </div>;
}
