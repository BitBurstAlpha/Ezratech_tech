"use client";

import Link from "next/link";
import { useState, type ReactNode, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/landing/icon";
import type { RegisteredWorkspace } from "@/lib/projects/workspaces";

const sections = [
  { id: "overview", name: "Overview", icon: "dashboard" },
  { id: "tasks", name: "Tasks", icon: "check" },
  { id: "messages", name: "Messages", icon: "messages" },
  { id: "deliverables", name: "Deliverables", icon: "project" },
  { id: "activity", name: "Activity", icon: "clock" },
] as const satisfies ReadonlyArray<{ id: string; name: string; icon: IconName }>;
type Section = (typeof sections)[number]["id"];
type Role = "student" | "sme";

const cardClass = "rounded-2xl border border-[#c1c6d4]/60 bg-white p-5 shadow-[0_2px_12px_rgba(25,28,33,0.03)] sm:p-6";
const sample = <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">Sample demo content · not saved</span>;
function date(value: string | Date | null | undefined) {
  if (!value) return "To be agreed";
  const parsed = value instanceof Date ? value : new Date(value.length === 10 ? value + "T12:00:00Z" : value);
  return Number.isNaN(parsed.getTime()) ? "To be agreed" : parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className={cardClass}><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{action}</div>{children}</section>;
}
function Metric({ icon, name, value, tone = "blue" }: { icon: IconName; name: string; value: string; tone?: "blue" | "amber" | "green" | "slate" }) {
  const tones = { blue: "bg-[#edf5fc] text-[#004e99]", amber: "bg-amber-100 text-amber-800", green: "bg-green-100 text-green-700", slate: "bg-[#ecedf6] text-[#414752]" };
  return <div className="flex items-center gap-4 rounded-xl border border-[#c1c6d4]/60 bg-white p-4"><span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-lg " + tones[tone]}><Icon name={icon} className="h-5 w-5" /></span><div className="min-w-0"><p className="text-xs text-[#414752]">{name}</p><p className="break-words text-base font-semibold leading-tight">{value}</p></div></div>;
}

export function RegisteredWorkspacePreview({ workspace, studentName, companyName, role }: {
  workspace: RegisteredWorkspace; studentName: string; companyName: string; role: Role;
}) {
  const [active, setActive] = useState<Section>("overview");
  const project = workspace.project_snapshot;
  const supervisor = project.supervisor_name || "To be confirmed";
  const tasks = project.objectives?.length ? project.objectives : ["Review the approved project brief"];
  const deliverables = project.deliverables || [];
  const demoCompleted = tasks.length > 1 ? 1 : 0;
  const demoProgress = Math.round(demoCompleted / tasks.length * 100);
  const listHref = role === "student" ? "/student/workspace" : "/sme/workspace";
  function switchWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % sections.length
      : event.key === "ArrowLeft" ? (index + sections.length - 1) % sections.length
      : event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    setActive(sections[next].id);
    document.getElementById("workspace-tab-" + sections[next].id)?.focus();
  }
  const taskList = (limit = tasks.length) => <ol className="space-y-3">{tasks.slice(0, limit).map((task, index) =>
    <li key={index} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c1c6d4]/50 bg-[#f9f9ff] px-4 py-3">
      <div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className={"flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs " + (index < demoCompleted ? "border-green-600 bg-green-600 text-white" : "border-[#8b919e]")}>{index < demoCompleted ? "✓" : ""}</span><div><p className="text-sm font-medium">{task}</p><p className="text-xs text-[#414752]">Illustrative task from approved objective {index + 1}</p></div></div>
      <span className={"rounded-full px-2.5 py-1 text-xs " + (index < demoCompleted ? "bg-green-100 text-green-800" : "bg-[#ecedf6] text-[#414752]")}>{index < demoCompleted ? "Sample complete" : "Sample planned"}</span>
    </li>)}</ol>;
  const messagePreview = <div className="space-y-3"><div className="max-w-xl rounded-xl bg-[#f2f3fb] p-4"><p className="mb-1 text-xs font-semibold text-[#414752]">{supervisor} · Sample supervisor message</p><p className="text-sm leading-6">Welcome to the project. Let’s agree on the first task together.</p></div><div className="ml-auto max-w-xl rounded-xl bg-[#edf5fc] p-4"><p className="mb-1 text-xs font-semibold text-[#004e99]">{studentName} · Sample Student reply</p><p className="text-sm leading-6 text-[#004e99]">Thank you. I’ll review the approved project brief.</p></div></div>;
  const details = [
    ["Student", studentName], ["Supervisor", supervisor], ["Partner SME", companyName],
    ["Expected start", date(project.starts_on)], ["Expected end", date(project.ends_on)],
    ["Workspace started", date(workspace.activated_at)], ["Status", workspace.status === "active" ? "Active" : workspace.status],
  ];

  return <div className="space-y-6 text-[#191c21]">
    <div className="flex flex-wrap items-center justify-between gap-3"><Link href={listHref} className="text-sm font-semibold text-[#004e99] hover:underline">← All Workspaces</Link><span className="inline-flex items-center gap-2 rounded-full bg-green-100 px-3 py-1.5 text-xs font-semibold text-green-800"><span className="h-2 w-2 rounded-full bg-green-600" />{workspace.status === "active" ? "Active Workspace" : workspace.status + " Workspace"}</span></div>
    <p className="text-sm text-[#414752]">{role === "student" ? "Active SME project · Supervised by " + supervisor : "SME project for " + studentName + " · Supervised by " + supervisor}</p>
    <nav role="tablist" aria-label="Workspace sections" className="flex flex-wrap gap-2 border-b border-[#c1c6d4]/60 pb-3">{sections.map((section, index) =>
      <button key={section.id} id={"workspace-tab-" + section.id} type="button" role="tab" aria-selected={active === section.id} aria-controls={"workspace-panel-" + section.id} tabIndex={active === section.id ? 0 : -1} onClick={() => setActive(section.id)} onKeyDown={event => switchWithKeyboard(event, index)} className={"inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors " + (active === section.id ? "bg-[#edf5fc] text-[#004e99]" : "text-[#414752] hover:bg-[#f2f3fb]")}><Icon name={section.icon} className="h-4 w-4" />{section.name}</button>)}</nav>
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">Client demo preview: Tasks, messages, deliverable statuses and example activity are sample content. They are not saved as project activity.</p>

    <div id="workspace-panel-overview" role="tabpanel" aria-labelledby="workspace-tab-overview" hidden={active !== "overview"} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric icon="check" name="Sample tasks completed" value={demoCompleted + " of " + tasks.length} /><Metric icon="project" name="Approved deliverables" value={String(deliverables.length)} tone="amber" /><Metric icon="clock" name="Expected duration" value={project.duration_weeks ? project.duration_weeks + " weeks" : "To be agreed"} tone="green" /><Metric icon="workspace" name="Partner SME" value={companyName} tone="slate" /></div>
      <div className="grid items-start gap-6 lg:grid-cols-12"><div className="space-y-6 lg:col-span-8">
        <Card title="Project Overview" action={<span className="rounded-md bg-[#edf5fc] px-3 py-1 text-xs font-semibold text-[#004e99]">{project.category || "Approved project"}{project.approved_revision ? " · Revision " + project.approved_revision : ""}</span>}>
          <p className="whitespace-pre-wrap text-sm leading-7 text-[#414752]">{project.description || "The approved project scope is available in the project details."}</p>
          <div className="mt-5 rounded-xl bg-[#f2f3fb] p-4"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold">Sample task progress</span><span className="font-medium text-[#004e99]">{demoProgress}% · not saved</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#dce0ea]"><div className="h-full rounded-full bg-[#004e99]" style={{ width: demoProgress + "%" }} /></div></div>
          <div className="mt-5 border-t border-[#c1c6d4]/50 pt-5"><h3 className="text-sm font-semibold">Approved Objectives</h3><ul className="mt-3 space-y-3">{tasks.map((objective, index) => <li key={index} className="flex gap-3 text-sm leading-6"><span className="font-semibold text-[#004e99]">{String(index + 1).padStart(2, "0")}</span><span>{objective}</span></li>)}</ul></div>
        </Card>
        <Card title="Current Tasks" action={<button type="button" onClick={() => setActive("tasks")} className="text-sm font-semibold text-[#004e99] hover:underline">View All →</button>}><div className="mb-4 flex flex-wrap items-center gap-2">{sample}<span className="text-xs text-[#414752]">Based on approved objectives.</span></div>{taskList(3)}</Card>
      </div><div className="space-y-6 lg:col-span-4">
        <Card title="Workspace Details"><dl className="space-y-3 text-sm">{details.map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-2 border-b border-[#c1c6d4]/40 pb-2 last:border-0"><dt className="text-[#414752]">{name}</dt><dd className="font-medium">{value}</dd></div>)}</dl></Card>
        <Card title="Recent Messages" action={<button type="button" onClick={() => setActive("messages")} className="text-xs font-semibold text-[#004e99] hover:underline">Open Thread</button>}><div className="mb-4">{sample}</div>{messagePreview}</Card>
        <Card title="Recent Activity" action={<button type="button" onClick={() => setActive("activity")} className="text-xs font-semibold text-[#004e99] hover:underline">View All</button>}><p className="border-l-2 border-green-600 pl-3 text-sm font-medium">Project Workspace started</p><p className="mt-1 pl-3 text-xs text-[#414752]">Recorded {date(workspace.activated_at)}</p></Card>
      </div></div>
    </div>

    <div id="workspace-panel-tasks" role="tabpanel" aria-labelledby="workspace-tab-tasks" hidden={active !== "tasks"}><Card title="Project Tasks" action={sample}><p className="mb-5 text-sm text-[#414752]">{role === "student" ? "Illustrative milestones based on your approved project objectives." : "Illustrative task plan for " + studentName + "."} Task changes are unavailable in this preview.</p><div className="mb-4 flex flex-wrap justify-between gap-2 rounded-xl bg-[#edf5fc] p-4 text-sm font-semibold text-[#004e99]"><span>Sample task progress</span><span>{demoCompleted} of {tasks.length} complete · not saved</span></div>{taskList()}</Card></div>
    <div id="workspace-panel-messages" role="tabpanel" aria-labelledby="workspace-tab-messages" hidden={active !== "messages"}><Card title={role === "student" ? "Supervisor Thread" : "Student & Supervisor Thread"} action={sample}><p className="mb-5 text-sm text-[#414752]">Example conversation with {supervisor} and {studentName}. No messages have been sent or stored.</p>{messagePreview}<div className="mt-6 flex flex-col gap-3 border-t border-[#c1c6d4]/50 pt-5 sm:flex-row"><input disabled aria-label="Message composer unavailable in demo" placeholder="Messaging is unavailable in this demo preview" className="min-w-0 flex-1 rounded-lg border border-[#c1c6d4] bg-[#f9f9ff] px-4 py-2.5 text-sm" /><button disabled type="button" className="rounded-lg bg-[#004e99] px-5 py-2.5 text-sm font-semibold text-white opacity-50">Send · demo only</button></div></Card></div>
    <div id="workspace-panel-deliverables" role="tabpanel" aria-labelledby="workspace-tab-deliverables" hidden={active !== "deliverables"}><Card title="Project Deliverables" action={sample}><p className="mb-5 text-sm text-[#414752]">Names come from the approved project snapshot. Statuses are illustrative; uploads are unavailable.</p><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{deliverables.length ? deliverables.map((item, index) => <article key={index} className="flex flex-col justify-between gap-5 rounded-xl border border-[#c1c6d4]/60 p-5"><div><div className="mb-4 flex items-center justify-between"><Icon name="project" className="h-6 w-6 text-[#004e99]" /><span className="rounded-full bg-[#ecedf6] px-2.5 py-1 text-xs text-[#414752]">Sample planned</span></div><h3 className="font-semibold">{item}</h3><p className="mt-2 text-xs text-[#414752]">Approved deliverable {index + 1}</p></div><button disabled type="button" className="rounded-lg border border-[#c1c6d4] px-3 py-2 text-sm font-semibold opacity-60">Upload unavailable in demo</button></article>) : <p className="text-sm text-[#414752]">No deliverables in the approved project snapshot.</p>}</div></Card></div>
    <div id="workspace-panel-activity" role="tabpanel" aria-labelledby="workspace-tab-activity" hidden={active !== "activity"}><Card title="Workspace Activity Log"><div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c1c6d4]/50 p-4"><div><p className="font-semibold">Project Workspace started</p><p className="mt-1 text-xs text-[#414752]">Recorded project-start event</p></div><span className="text-xs text-[#414752]">{date(workspace.activated_at)}</span></div><div className="rounded-xl border border-dashed border-[#c1c6d4] p-4"><p className="font-medium">Task and message activity preview</p><p className="mt-1 text-xs text-[#414752]">Sample demo content · no further activity has been saved here.</p></div></div></Card></div>
  </div>;
}
