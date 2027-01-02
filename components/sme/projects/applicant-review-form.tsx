"use client";
import { useActionState } from "react";
import { reviewApplicantAction } from "@/app/sme/projects/[projectId]/applicants/actions";
import type { ApplicationActionState } from "@/app/student/applications/actions";

export function ApplicantReviewForm({ projectId, applicationId, status }: { projectId: string; applicationId: string; status: string }) {
  const [state,action,pending] = useActionState(reviewApplicantAction.bind(null,projectId,applicationId),{ok:false,message:""} as ApplicationActionState);
  if (!["applied","under_review"].includes(status)) return null;
  return <form action={action} className="mt-4 space-y-3 border-t border-border pt-4">
    <label className="block text-xs font-semibold">Feedback or notes<textarea name="details" maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-border p-3 text-sm" placeholder="Required when rejecting an applicant" /></label>
    <div className="flex flex-wrap gap-2">
      {status === "applied" && <button type="submit" name="decision" value="under_review" disabled={pending || state.ok} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50">Mark Under Review</button>}
      <button type="submit" name="decision" value="selected" disabled={pending || state.ok} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Select Student</button>
      <button type="submit" name="decision" value="rejected" disabled={pending || state.ok} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Reject</button>
    </div>
    {state.message && <p role="status" className={`text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
  </form>;
}
