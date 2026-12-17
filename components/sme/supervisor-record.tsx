"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RemoveSupervisorDialog } from "./supervisor-remove";

type Supervisor = { id: string; name: string; email: string; jobTitle: string; department: string; phone: string | null };
type Fields = Pick<Supervisor, "name" | "email" | "jobTitle" | "department" | "phone">;
const button = "inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-dashboard-blue disabled:cursor-wait disabled:opacity-60";
const secondary = "inline-flex items-center justify-center rounded-lg border border-border bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:bg-section";
const input = "h-12 w-full rounded-lg border border-border bg-white px-3.5 text-base text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-light";
const initials = (name: string) => name.split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase();

function useSupervisor(id: string) {
  const [supervisor, setSupervisor] = useState<Supervisor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError(""); setNotFound(false);
      try {
        const response = await fetch(`/api/sme/supervisors/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (response.status === 404) { setNotFound(true); return; }
        if (!response.ok) throw new Error(body.message || "Unable to load supervisor.");
        setSupervisor(body.supervisor);
      } catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load supervisor."); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [id,reload]);
  return { supervisor, setSupervisor, loading, error, notFound, retry: () => setReload(value => value + 1) };
}
function RecordState({ loading, error, notFound, retry }: { loading: boolean; error: string; notFound: boolean; retry: () => void }) {
  if (loading) return <p role="status" className="rounded-xl border border-border bg-white p-8 text-sm text-muted">Loading supervisor…</p>;
  if (notFound) return <div className="rounded-xl border border-border bg-white p-8"><h2 className="text-lg font-semibold">Supervisor not found</h2><p className="mt-2 text-sm text-muted">This record is unavailable for your company.</p><Link href="/sme/supervisors" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">Back to Supervisors</Link></div>;
  return <div role="alert" className="rounded-xl border border-red-200 bg-white p-8"><p className="text-sm text-red-800">{error || "Unable to load supervisor."}</p><button type="button" onClick={retry} className="mt-4 text-sm font-semibold text-primary hover:underline">Try again</button></div>;
}
const breadcrumb = (name: string, id: string, edit = false) => <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/sme/supervisors" className="hover:text-primary hover:underline">Supervisors</Link><span aria-hidden="true" className="mx-2">/</span>{edit ? <><Link href={`/sme/supervisors/${id}`} className="hover:text-primary hover:underline">{name}</Link><span aria-hidden="true" className="mx-2">/</span><span aria-current="page">Edit</span></> : <span aria-current="page">Supervisor Details</span>}</nav>;

export function SupervisorDetails({ id, companyName }: { id: string; companyName: string }) {
  const router = useRouter();
  const [toRemove, setToRemove] = useState(false);
  const { supervisor, loading, error, notFound, retry } = useSupervisor(id);
  if (!supervisor || loading || error || notFound) return <RecordState loading={loading} error={error} notFound={notFound} retry={retry} />;
  return <div className="space-y-6">{breadcrumb(supervisor.name,id)}<Link href="/sme/supervisors" className={secondary}>← Back to Supervisors</Link><article className="rounded-xl border border-border bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-center gap-4"><span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-border bg-blue-light text-xl font-semibold text-primary">{initials(supervisor.name)}</span><div><h2 className="text-2xl font-semibold tracking-tight">{supervisor.name}</h2><p className="mt-1 text-base text-muted">{supervisor.jobTitle} · {supervisor.department}</p></div></div><div className="flex flex-wrap gap-3"><Link href={`/sme/supervisors/${id}/edit`} className={button}>Edit Supervisor</Link><button type="button" onClick={() => setToRemove(true)} className="rounded-lg border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">Remove Supervisor</button></div></div><dl className="mt-6 grid gap-5 border-t border-border pt-5 sm:grid-cols-3">{[["Work email",supervisor.email],["Phone number",supervisor.phone || "Not provided"],["Company",companyName]].map(([label,value]) => <div key={label}><dt className="text-xs font-semibold text-muted">{label}</dt><dd className="mt-1 break-words text-sm text-ink">{value}</dd></div>)}</dl></article><article className="rounded-xl border border-border bg-white p-6"><h3 className="text-base font-semibold">Assigned Projects</h3><p className="mt-1 text-sm text-muted">Projects where this supervisor is designated as primary supervisor.</p><div className="mt-5 rounded-lg border border-dashed border-border bg-section p-8 text-center"><h4 className="font-semibold">Project assignments coming soon</h4><p className="mx-auto mt-2 max-w-md text-sm text-muted">Project assignments will appear here when project supervision is available.</p></div></article>{toRemove && <RemoveSupervisorDialog supervisor={supervisor} onClose={() => setToRemove(false)} onRemoved={() => router.push("/sme/supervisors")} />}</div>;
}

export function EditSupervisorForm({ id }: { id: string }) {
  const { supervisor, setSupervisor, loading, error, notFound, retry } = useSupervisor(id);
  if (!supervisor || loading || error || notFound) return <RecordState loading={loading} error={error} notFound={notFound} retry={retry} />;
  return <EditableSupervisor key={supervisor.id} id={id} supervisor={supervisor} onSaved={setSupervisor} />;
}
function EditableSupervisor({ id, supervisor, onSaved }: { id: string; supervisor: Supervisor; onSaved: (value: Supervisor) => void }) {
  const [fields, setFields] = useState<Fields>({ name: supervisor.name, email: supervisor.email, jobTitle: supervisor.jobTitle, department: supervisor.department, phone: supervisor.phone });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    if (!event.currentTarget.reportValidity()) return;
    busy.current = true; setSubmitting(true); setError(""); setSaved(false);
    try {
      const response = await fetch(`/api/sme/supervisors/${encodeURIComponent(id)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(fields) });
      const body = await response.json();
      if (response.status === 404) { setError("Supervisor not found. It may have been removed."); return; }
      if (!response.ok) throw new Error(body.message || "Unable to save changes.");
      onSaved(body.supervisor); setSaved(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save changes."); }
    finally { busy.current = false; setSubmitting(false); }
  }
  const field = (key: keyof Fields, label: string, type = "text", required = true) => <div><label htmlFor={key} className="mb-2 block text-sm font-semibold">{label}{required && <span aria-hidden="true" className="ml-1 text-red-700">*</span>}</label><input id={key} name={key} type={type} required={required} maxLength={key === "email" ? 254 : key === "phone" ? 30 : 200} value={fields[key] || ""} onChange={event => { setFields(current => ({...current,[key]:event.target.value})); setSaved(false); }} className={input} /></div>;
  return <div className="mx-auto max-w-3xl space-y-6">{breadcrumb(supervisor.name,id,true)}<article className="rounded-xl border border-border bg-white p-6 sm:p-8"><div className="flex items-center gap-3 border-b border-border pb-5"><span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full border border-border bg-blue-light text-sm font-semibold text-primary">{initials(supervisor.name)}</span><div><h2 className="font-semibold">{supervisor.name}</h2><p className="text-sm text-muted">Update supervisor contact and role information.</p></div></div>{saved && <p role="status" className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">Changes saved for {supervisor.name}. <Link href={`/sme/supervisors/${id}`} className="font-semibold underline">View details</Link></p>}{error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}<form onSubmit={submit} className="mt-6 space-y-5">{field("name","Full name")}{field("email","Work email","email")}<div className="grid gap-5 sm:grid-cols-2">{field("jobTitle","Job title")}{field("department","Department")}</div>{field("phone","Phone number (optional)","tel",false)}<div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5"><Link href={`/sme/supervisors/${id}`} className={secondary}>Cancel</Link><button type="submit" disabled={submitting} className={button}>{submitting ? "Saving…" : "Save Changes"}</button></div></form></article></div>;
}
