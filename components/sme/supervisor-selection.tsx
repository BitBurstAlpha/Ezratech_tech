"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Supervisor = { id: string; name: string; email: string; jobTitle: string; department: string };
/** Future project forms own the selected ID and must validate it again on submit. */
export function SupervisorSelection({ value, onChange, id = "primary-supervisor" }: { value: string; onChange: (id: string) => void; id?: string }) {
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/sme/supervisors", { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || "Unable to load supervisors.");
        setSupervisors(body.supervisors);
      } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load supervisors."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [reload]);
  const selected = supervisors.find(item => item.id === value);
  return <div className="space-y-3"><label htmlFor={id} className="block text-sm font-semibold text-ink">Primary Supervisor <span aria-hidden="true" className="text-red-700">*</span></label>{loading ? <p role="status" className="rounded-lg border border-border bg-section p-4 text-sm text-muted">Loading supervisors…</p> : error ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{error}</p><button type="button" onClick={() => setReload(current => current + 1)} className="mt-2 font-semibold underline">Try again</button></div> : supervisors.length === 0 ? <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed border-border bg-section p-5"><div><p className="text-sm font-semibold">No company supervisors available</p><p className="mt-1 text-sm text-muted">Add a supervisor before assigning one to a project.</p></div><Link href="/sme/supervisors/new" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-dashboard-blue">Add Supervisor</Link></div> : <><select id={id} name="supervisorId" required value={value} onChange={event => onChange(event.target.value)} className="h-12 w-full rounded-lg border border-border bg-white px-3.5 text-base text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-light"><option value="">Select a supervisor</option>{supervisors.map(item => <option key={item.id} value={item.id}>{item.name} — {item.jobTitle} ({item.department})</option>)}</select>{selected && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-section p-4"><div><p className="text-sm font-semibold">{selected.name}</p><p className="mt-1 break-all text-xs text-muted">{selected.email}</p></div><Link href="/sme/supervisors" className="text-sm font-semibold text-primary hover:underline">Manage supervisors</Link></div>}</>}</div>;
}
