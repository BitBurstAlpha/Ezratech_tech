"use client";
import { Icon } from "@/components/landing/icon";
import { useDemoProgress } from "../../progress/demo-progress";
import { ActionLink, Entrance, panel } from "../../dashboard/overview-motion";
import type { ResultStudent } from "../assessment-results";
import { assessmentCapabilities, assessmentStage, capabilityLevels, reassessmentAvailable } from "./development-data";
import { HumanReviewAction, AssessmentPrototypeNote } from "./human-review-action";
import { assessmentFindings, levelLabels } from "./result-findings";
import { ResultLearning } from "./result-learning";

const summaries = {
  ready: ["Project ready", "You can explore project opportunities", "You have completed the learning and readiness checks required for Marketplace access."],
  reassessment_complete: ["Development confirmed", "Your development has been confirmed", "Your updated capability levels are shown below. Your project access status reflects the remaining eligibility checks."],
  reassessment_available: ["Reassessment available", "Your next step is reassessment", "You have completed your assigned learning. Take the follow-up assessment to review your progress."],
  human_review: ["Human review pending", "Your assessment is awaiting review", "You can review your recorded capability levels and learning plan while you wait."],
  evidence: ["Additional evidence requested", "Your reviewer needs more evidence", "See the human review feedback below for the evidence requested."],
  practice: ["More practice recommended", "Build on your learning before reassessment", "Continue your additional practice in the learning plan before attempting reassessment again."],
  learning: ["Learning in progress", "Continue your personalised learning plan", "Work through your assigned courses, then return for reassessment."],
  development_needed: ["Further development needed", "Build the skills for your next project", "Your capability levels guide the support you receive. Complete your assigned learning before taking the follow-up assessment."],
};

export function DevelopmentResult({ name, careerGoal }: ResultStudent) {
  const { progress, projectsUnlocked, readinessUnlocked } = useDemoProgress();
  if (!progress.assessmentComplete) return <Entrance className={panel}>
    <h2 className="mb-4 font-bold">Complete your skills assessment to see your results</h2>
    <ActionLink primary href="/student/assessment">Open skills assessment</ActionLink>
  </Entrance>;

  const { assessment } = progress;
  const stage = assessmentStage(progress);
  let summary = summaries[stage];
  if (stage === "ready" && !projectsUnlocked) summary = summaries.reassessment_complete;
  if (assessment.humanReviewStatus === "evidence_requested") summary = summaries.evidence;
  else if (stage !== "human_review" && assessment.reassessment.status === "more_practice") summary = summaries.practice;
  const [badge, headline, explanation] = summary;
  const { strengths, areas } = assessmentFindings(assessment);
  const available = reassessmentAvailable(progress);
  return <div className="space-y-6 text-dashboard-ink">
    <Entrance key={badge} className="rounded-2xl border border-dashboard-blue/20 bg-dashboard-soft p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span role="status" className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-dashboard-blue">{badge}</span>
        <p className="text-sm text-dashboard-muted"><strong>{name}</strong> · Career goal: {careerGoal || "Not set yet"}</p>
      </div>
      <h2 className="mt-4 text-xl font-bold">{headline}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-dashboard-muted">{explanation}</p>
    </Entrance>
    <div className="grid gap-6 xl:grid-cols-12">
      <Entrance order={1} className={panel + " xl:col-span-5"}>
        <h2 className="font-bold">Capability Summary</h2>
        <dl className="mt-3 divide-y divide-dashboard-line">
          {assessmentCapabilities.map(({ key, name }) => {
            const level = assessment.levels[key];
            return <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 py-3 last:pb-0">
              <dt className="text-sm font-semibold">{name}</dt>
                <dd className="col-start-1 row-start-2 mt-1 text-xs leading-5 text-dashboard-muted">{capabilityLevels[level]}</dd>
              <dd className={`col-start-2 row-span-2 row-start-1 rounded-full px-2.5 py-1 text-xs font-medium ${level === "not_evidenced" ? "bg-amber-50 text-amber-900" : level === "guidance" ? "bg-dashboard-soft text-dashboard-blue" : "bg-green-50 text-green-800"}`}>{levelLabels[level]}</dd>
            </div>;
          })}
        </dl>
      </Entrance>
      <Entrance order={2} className={panel + " xl:col-span-7"}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Demonstrated Strengths</h2>
          <span className="text-xs text-dashboard-muted">Assessment evidence</span></div>
        {strengths.length ? <ul className="mt-4 space-y-3">{strengths.map(item => <li key={item.name} className="flex gap-3 rounded-xl bg-section p-4">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-green-100 text-green-800"><Icon name="check" className="size-4" /></span>
          <div><h3 className="text-sm font-semibold">{item.name}</h3><p className="mt-1 text-sm leading-6 text-dashboard-muted">{item.evidence}</p></div>
        </li>)}</ul> : <p className="mt-3 text-sm text-dashboard-muted">No strengths are supported by the available assessment evidence yet.</p>}
      </Entrance>
    </div>
    <Entrance order={3}>
      <h2 className="mb-3 font-bold">Development Areas</h2>
      <div className="grid gap-4 md:grid-cols-2">{areas.map(item => <article key={item.key} className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{item.name}</h3>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-900">{capabilityLevels[assessment.levels[item.key]]}</span></div>
        <p className="my-3 text-sm leading-6 text-dashboard-muted">{item.gap}</p>
        <h4 className="mb-2 text-xs font-semibold">Recommended skills</h4>
        <ul className="flex flex-wrap gap-2">{item.recommended.map(skill => <li key={skill} className="rounded-lg bg-dashboard-soft px-2.5 py-1 text-xs text-dashboard-blue">{skill}</li>)}</ul>
      </article>)}</div>
      {!areas.length && <p className="text-sm text-dashboard-muted">No current development recommendations are recorded.</p>}
    </Entrance>
    <ResultLearning />
    <div className="grid gap-4 md:grid-cols-2">
      <Entrance order={5} className={panel}><h2 className="font-bold">Reassessment</h2>
        <p className="my-3 text-sm leading-6 text-dashboard-muted">{available ? "Your assigned courses are complete. You can take your follow-up assessment." : readinessUnlocked ? "Your development has been confirmed." : summary === summaries.practice ? summaries.practice[2] : "Review your follow-up assessment status and requirements."}</p>
        <ActionLink href={readinessUnlocked ? "/student/readiness" : "/student/reassessment"}>{readinessUnlocked ? "Continue to readiness" : available ? "Start reassessment" : "View reassessment status"}</ActionLink>
      </Entrance>
      <Entrance order={5} className={panel}><h2 className="font-bold">Project Opportunities</h2>
        <p className="my-3 text-sm leading-6 text-dashboard-muted">{projectsUnlocked ? "Your Project Marketplace access is available." : "Marketplace access is locked until your student session, learning and readiness checks are confirmed."}</p>
        <ActionLink href="/student/projects">View project access status</ActionLink>
      </Entrance>
    </div>
    <Entrance order={6} className={panel}>
      <h2 className="mb-4 font-bold">Human Review</h2><HumanReviewAction />
      <div className="mt-4 flex flex-wrap gap-3"><ActionLink href="/student/assessment/dispute">Request Assessment Decision Review</ActionLink>
        <ActionLink href="/admin/assessments/alex-morgan">View Admin Assessment Review Demo</ActionLink></div>
    </Entrance>
    <div className="flex flex-wrap items-center justify-between gap-4"><ActionLink href="/student/dashboard">Return to Dashboard</ActionLink><AssessmentPrototypeNote /></div>
  </div>;
}
