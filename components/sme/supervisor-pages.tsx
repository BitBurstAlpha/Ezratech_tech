"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RemoveSupervisorDialog } from "./supervisor-remove";

type Supervisor = { id: string; name: string; email: string; jobTitle: string; department: string; phone: string | null; active: boolean; projectCount: number };
const button = "inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-dashboard-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const input = "h-12 w-full rounded-lg border border-border bg-white px-3.5 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-light";
const initials = (name: string) => name.split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();

export function SupervisorList() {
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [search, setSearch] = useState("");
  const [toRemove, setToRemove] = useState<Supervisor | null>(null);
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
  const filtered = supervisors.filter(item => [item.name,item.email,item.department].some(value => value.toLowerCase().includes(search.trim().toLowerCase())));
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-muted">Company contacts</p><h2 className="mt-1 text-xl font-semibold tracking-tight text-ink">Supervisor directory</h2></div><Link href="/sme/supervisors/new" className={button}>+ Add Supervisor</Link></div>
    <section aria-label="Supervisor summary" className="rounded-xl border border-border bg-white p-6"><h3 className="text-base font-semibold">Total Supervisors</h3><p className="mt-3 text-3xl font-semibold tabular-nums">{loading ? "—" : supervisors.length}</p><p className="mt-2 text-sm text-muted">Supervisors managed by your company</p></section>
    <section className="overflow-hidden rounded-xl border border-border bg-white"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-5 sm:p-6"><div className="w-full max-w-md"><label htmlFor="supervisor-search" className="sr-only">Search supervisors by name, email or department</label><input id="supervisor-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, email or department..." className={input} /></div><p className="text-xs text-muted">Supervisors are company contacts only. No separate login is required.</p></div>
      {loading ? <p role="status" className="p-8 text-sm text-muted">Loading supervisors…</p> : error ? <div role="alert" className="p-8"><p className="text-sm text-red-700">{error}</p><button type="button" onClick={() => setReload(value => value + 1)} className="mt-3 text-sm font-semibold text-primary hover:underline">Try again</button></div> : supervisors.length === 0 ? <div className="p-10 text-center"><h3 className="text-lg font-semibold">No supervisors yet</h3><p className="mt-2 text-sm text-muted">Add a supervisor to start your company directory.</p><Link href="/sme/supervisors/new" className={`${button} mt-5`}>Add Supervisor</Link></div> : filtered.length === 0 ? <div className="p-10 text-center"><h3 className="text-lg font-semibold">No search results</h3><p className="mt-2 text-sm text-muted">Try another name, email or department.</p><button type="button" onClick={() => setSearch("")} className="mt-4 text-sm font-semibold text-primary hover:underline">Clear search</button></div> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-section text-xs font-semibold uppercase tracking-wide text-muted"><tr><th scope="col" className="px-6 py-4">Supervisor</th><th scope="col" className="px-6 py-4">Job title</th><th scope="col" className="px-6 py-4">Department</th><th scope="col" className="px-6 py-4">Phone</th><th scope="col" className="px-6 py-4">Status</th><th scope="col" className="px-6 py-4">Projects</th><th scope="col" className="px-6 py-4">Actions</th></tr></thead><tbody>{filtered.map(item => <tr key={item.id} className="border-t border-border"><td className="px-6 py-4"><div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-light text-xs font-semibold text-primary">{initials(item.name)}</span><div><p className="font-semibold text-ink">{item.name}</p><p className="mt-0.5 text-muted">{item.email}</p></div></div></td><td className="px-6 py-4 text-ink">{item.jobTitle}</td><td className="px-6 py-4 text-ink">{item.department}</td><td className="px-6 py-4 text-muted">{item.phone || "—"}</td><td className="px-6 py-4">{item.active ? "Active" : "Inactive"}</td><td className="px-6 py-4">{item.projectCount}</td><td className="px-6 py-4"><div className="flex gap-3"><Link href={`/sme/supervisors/${item.id}`} className="font-semibold text-primary hover:underline">View</Link>{item.active && <Link href={`/sme/projects/new?supervisor=${item.id}`} className="font-semibold text-primary hover:underline">Assign to Project</Link>}<Link href={`/sme/supervisors/${item.id}/edit`} className="font-semibold text-ink hover:underline">Edit</Link><button type="button" onClick={() => setToRemove(item)} className="font-semibold text-red-700 hover:underline">Remove</button></div></td></tr>)}</tbody></table></div>}
    </section>{toRemove && <RemoveSupervisorDialog supervisor={toRemove} onClose={() => setToRemove(null)} onRemoved={() => { setToRemove(null); setReload(value => value + 1); }} />}
  </div>;
}

export function AddSupervisorForm() {
  const router = useRouter();
  const busy = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    busy.current = true; setSubmitting(true); setError("");
    try {
      const response = await fetch("/api/sme/supervisors", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: data.get("name"), email: data.get("email"), jobTitle: data.get("jobTitle"), department: data.get("department"), phone: data.get("phone") || null }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Unable to save supervisor.");
      router.push("/sme/supervisors");
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save supervisor."); busy.current = false; setSubmitting(false); }
  }
  const field = (id: string, label: string, placeholder: string, type = "text", required = true) => <div><label htmlFor={id} className="mb-2 block text-sm font-semibold text-ink">{label}{required && <span className="ml-1 text-red-700" aria-hidden="true">*</span>}</label><input id={id} name={id} type={type} required={required} maxLength={id === "email" ? 254 : id === "phone" ? 30 : 200} placeholder={placeholder} className={input} /></div>;
  return <div className="mx-auto max-w-3xl space-y-5"><nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/sme/supervisors" className="hover:text-primary hover:underline">Supervisors</Link><span aria-hidden="true" className="mx-2">/</span><span aria-current="page">Add Supervisor</span></nav><section className="rounded-xl border border-border bg-white p-6 sm:p-8"><h2 className="text-lg font-semibold">Supervisor details</h2><p className="mt-2 rounded-lg border border-blue-light bg-blue-light p-4 text-sm leading-6 text-primary">Supervisors are managed directly by your SME administrator. No separate user account, password, or email invitation is created.</p><form onSubmit={submit} className="mt-7 space-y-5"><div>{field("name", "Full name", "e.g. Sophie Patel")}</div><div>{field("email", "Work email", "name@company.co.uk", "email")}</div><div className="grid gap-5 sm:grid-cols-2">{field("jobTitle", "Job title", "e.g. Principal QA Engineer")}{field("department", "Department", "e.g. Quality & Delivery")}</div><div>{field("phone", "Phone (optional)", "+44 161 496 0000", "tel", false)}</div>{error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}<div className="flex flex-wrap justify-end gap-3 border-t border-border pt-6"><Link href="/sme/supervisors" className="inline-flex items-center rounded-lg border border-border px-5 py-2.5 text-sm font-semibold hover:bg-section">Cancel</Link><button type="submit" disabled={submitting} className={`${button} disabled:cursor-wait disabled:opacity-60`}>{submitting ? "Saving…" : "Save Supervisor"}</button></div></form></section></div>;
}
