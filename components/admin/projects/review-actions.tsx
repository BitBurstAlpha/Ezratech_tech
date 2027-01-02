"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { beginProjectReviewAction, decideProjectAction } from "@/app/admin/project-approvals/actions";

type Decision = "approved" | "changes_requested" | "rejected";
const labels: Record<Decision,string> = { approved: "Approve & Publish", changes_requested: "Request Changes", rejected: "Reject Project" };
export function AdminProjectReviewActions({ projectId, revision, started }: { projectId: string; revision: number; started: boolean }) {
  const [decision, setDecision] = useState<Decision | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();
  const begin = () => startTransition(async () => {
    setError(""); const result = await beginProjectReviewAction(projectId, revision);
    if (!result.ok) setError(result.error ?? "Unable to start review."); else router.refresh();
  });
  const submit = () => {
    if (!decision || !feedback.trim()) { setError("Enter written feedback before confirming."); return; }
    startTransition(async () => {
      const result = await decideProjectAction(projectId, revision, decision, feedback);
      if (!result.ok) { setError(result.error ?? "Unable to record decision."); return; }
      setDecision(null); setFeedback(""); setError(""); router.refresh();
    });
  };
  return <section aria-label="Admin review actions" className="rounded-xl border border-border bg-white p-5"><h2 className="font-semibold">Review Actions · Revision {revision}</h2><p className="mt-2 text-sm text-muted">Only this submitted revision will be decided. A newer submission requires a fresh review.</p>{!started && <button type="button" disabled={busy} onClick={begin} className="mt-4 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary">Start Review</button>}<div className="mt-4 flex flex-wrap gap-3">{(Object.keys(labels) as Decision[]).map(item => <button key={item} type="button" disabled={busy} onClick={() => { setDecision(item); setFeedback(""); setError(""); }} className={`rounded-lg px-4 py-2 text-sm font-semibold ${item === "rejected" ? "border border-red-200 text-red-700" : "bg-primary text-white"}`}>{labels[item]}</button>)}</div>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    {decision && <div role="presentation" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"><div role="dialog" aria-modal="true" aria-labelledby="project-decision-title" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h3 id="project-decision-title" className="text-xl font-semibold">Confirm: {labels[decision]}</h3><p className="mt-2 text-sm text-muted">Revision {revision} · This decision and feedback will be preserved in the approval history.</p><label className="mt-5 block text-sm font-semibold">{decision === "rejected" ? "Rejection reason" : decision === "changes_requested" ? "Changes required" : "Approval notes"}<textarea autoFocus required maxLength={4000} rows={5} value={feedback} onChange={event => setFeedback(event.target.value)} className="mt-2 w-full rounded-lg border border-border p-3 text-sm" /></label>{error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}<div className="mt-5 flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => setDecision(null)} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Cancel</button><button type="button" disabled={busy || !feedback.trim()} onClick={submit} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">{busy ? "Saving..." : `Confirm ${labels[decision]}`}</button></div></div></div>}
  </section>;
}
