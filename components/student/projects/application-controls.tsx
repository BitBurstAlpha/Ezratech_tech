"use client";
import { useActionState } from "react";
import { applyAction, withdrawAction, type ApplicationActionState } from "@/app/student/applications/actions";

const empty: ApplicationActionState = { ok: false, message: "" };
export function ApplyProjectButton({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(applyAction.bind(null,projectId),empty);
  return <form action={action} className="space-y-3"><button type="submit" disabled={pending || state.ok} className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Submitting…" : state.ok ? "Application Submitted" : "Apply for this Project"}</button>
    {state.message && <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}</form>;
}
export function WithdrawApplicationButton({ applicationId }: { applicationId: string }) {
  const [state, action, pending] = useActionState(withdrawAction.bind(null,applicationId),empty);
  return <form action={action} className="space-y-2"><button type="submit" disabled={pending || state.ok} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50">{pending ? "Withdrawing…" : "Withdraw Application"}</button>
    {state.message && <p role="status" className={`text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}</form>;
}
