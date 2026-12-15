"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SMEDashboardShell } from "../dashboard-shell";
import { SMECard } from "../dashboard-ui";
import { smePrimary, smeSecondary } from "../sme-shell";
import { companySizes, industries } from "../sme-data";
import { FormField } from "@/components/forms/form-field";
import { SelectField, TextareaField } from "@/components/student/onboarding/controls";
import { companyProfileCompletion } from "@/lib/sme/profile-completion";
import type { CompanyOnboarding } from "@/lib/sme/onboarding";

const fields = ["name","industry","companySize","website","description","contactName","contactEmail","contactPhone","country","city","businessAddress"] as const;
type Field = typeof fields[number];
function initials(name: string) { return name.split(/\s+/).slice(0,2).map(word => word[0]).filter(Boolean).join("").toUpperCase() || "ET"; }

export function RealCompanyProfile({ initial }: { initial: CompanyOnboarding }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const completion = companyProfileCompletion(saved);
  const identity = { contact: saved.contactName || "SME contact", company: saved.name, initials: initials(saved.contactName) };
  const set = (key: Field, value: string) => { setDraft(current => ({ ...current, [key]: value })); setError(""); setMessage(""); };
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/sme/profile", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(Object.fromEntries(fields.map(key => [key,draft[key]]))) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Unable to save the company profile.");
      setSaved(result.company as CompanyOnboarding); setDraft(result.company as CompanyOnboarding); setEditing(false);
      setMessage("Company profile saved."); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save the company profile."); }
    finally { setBusy(false); }
  }
  return <SMEDashboardShell activeItem="Company Profile" title="Company Profile" subtitle="Manage your private company details and contact information." identity={identity}>
    {message && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <article className="overflow-hidden rounded-xl border border-border bg-white shadow-[0_2px_8px_rgba(51,52,56,0.025)]">
      <div role="img" aria-label="Neutral company cover fallback" className="h-48 bg-gradient-to-br from-blue-light via-white to-section sm:h-64" />
      <div className="px-5 pb-6 sm:px-6"><div className="-mt-12 mb-4 flex flex-wrap items-end justify-between gap-4 sm:-mt-14"><div className="flex items-end gap-4"><div role="img" aria-label={`${saved.name} initials logo fallback`} className="grid h-24 w-24 shrink-0 place-items-center rounded-xl border-4 border-white bg-blue-light text-2xl font-bold text-primary shadow-sm sm:h-28 sm:w-28">{initials(saved.name)}</div><div className="pb-1 pt-12 sm:pt-14"><h2 className="text-2xl font-semibold tracking-tight">{saved.name}</h2><p className="mt-1 text-sm text-muted">{[saved.industry,saved.city,saved.country].filter(Boolean).join(" · ") || "Company details pending"}</p></div></div><button type="button" disabled={busy} onClick={() => { setDraft(saved); setEditing(true); setError(""); }} className={smePrimary}>Edit Profile</button></div></div>
    </article>
    <div className="grid items-start gap-6 lg:grid-cols-12"><div className="space-y-6 lg:col-span-8">
      <SMECard title="About the Company"><p className="whitespace-pre-wrap text-sm leading-7 text-muted">{saved.description || "Add a company description to introduce your business."}</p></SMECard>
      <SMECard title="Company Details"><dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-xs text-muted">Industry</dt><dd className="mt-1 text-sm">{saved.industry || "Not provided"}</dd></div><div><dt className="text-xs text-muted">Company size</dt><dd className="mt-1 text-sm">{saved.companySize || "Not provided"}</dd></div><div><dt className="text-xs text-muted">Website</dt><dd className="mt-1 text-sm">{saved.website ? <a href={saved.website} target="_blank" rel="noopener noreferrer" className="break-all text-primary hover:underline">{saved.website}</a> : "Not provided"}</dd></div><div><dt className="text-xs text-muted">Location</dt><dd className="mt-1 text-sm">{[saved.city,saved.country].filter(Boolean).join(", ") || "Not provided"}</dd></div></dl></SMECard>
      <SMECard title="Company Projects"><p className="text-sm leading-6 text-muted">No persisted company projects are available for this account yet.</p></SMECard>
    </div><div className="space-y-6 lg:col-span-4">
      <SMECard title="Business Contact"><p className="mb-4 text-xs leading-5 text-muted">Private to this company account. These details are not shown in a public profile.</p><dl className="space-y-4"><div><dt className="text-xs text-muted">Primary contact</dt><dd className="mt-1 break-words text-sm">{saved.contactName || "Not provided"}</dd></div><div><dt className="text-xs text-muted">Business email</dt><dd className="mt-1 break-all text-sm">{saved.contactEmail || "Not provided"}</dd></div><div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1 text-sm">{saved.contactPhone || "Not provided"}</dd></div><div><dt className="text-xs text-muted">Business address</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{saved.businessAddress || "Not provided"}</dd></div></dl></SMECard>
      <SMECard title="Profile Completion"><p className={`text-sm font-semibold ${completion.complete ? "text-green-700" : "text-amber-800"}`}>{completion.complete ? "Profile details complete" : "Profile details incomplete"}</p><p className="mt-2 text-sm text-muted">{completion.completed} of {completion.total} required details provided.</p><p className="mt-3 text-xs leading-6 text-muted">Onboarding: {saved.status === "complete" ? "Completed" : `In progress · Step ${saved.step + 1} of 4`}. Profile details and onboarding are tracked separately.</p></SMECard>
      <SMECard title="Company Branding"><p className="text-sm leading-6 text-muted">Initials and a neutral cover are shown while private image uploads are deferred.</p></SMECard>
    </div></div>
    {editing && <form onSubmit={save} noValidate className="rounded-xl border border-border bg-white p-6 shadow-sm sm:p-8"><h2 className="mb-6 text-xl font-semibold">Edit company profile</h2><div className="space-y-5"><FormField id="profile-name" label="Company name" value={draft.name} onChange={event => set("name",event.target.value)} required maxLength={200} /><div className="grid gap-5 sm:grid-cols-2"><SelectField id="profile-industry" label="Industry" options={industries} value={draft.industry} onChange={event => set("industry",event.target.value)} required /><SelectField id="profile-size" label="Company size" options={companySizes} value={draft.companySize} onChange={event => set("companySize",event.target.value)} required /></div><FormField id="profile-website" label="Website (optional)" type="url" value={draft.website} onChange={event => set("website",event.target.value)} maxLength={500} /><TextareaField id="profile-description" label="Company description" rows={5} value={draft.description} onChange={event => set("description",event.target.value)} required maxLength={5000} /><FormField id="profile-contact" label="Primary contact name" value={draft.contactName} onChange={event => set("contactName",event.target.value)} required maxLength={200} /><FormField id="profile-email" label="Business email" type="email" value={draft.contactEmail} onChange={event => set("contactEmail",event.target.value)} required maxLength={254} /><FormField id="profile-phone" label="Phone number" type="tel" value={draft.contactPhone} onChange={event => set("contactPhone",event.target.value)} required maxLength={30} /><div className="grid gap-5 sm:grid-cols-2"><FormField id="profile-country" label="Country" value={draft.country} onChange={event => set("country",event.target.value)} required maxLength={100} /><FormField id="profile-city" label="City" value={draft.city} onChange={event => set("city",event.target.value)} required maxLength={100} /></div><FormField id="profile-address" label="Business address" value={draft.businessAddress} onChange={event => set("businessAddress",event.target.value)} required maxLength={500} /></div><div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-6"><button type="submit" disabled={busy} className={smePrimary}>{busy ? "Saving…" : "Save Changes"}</button><button type="button" disabled={busy} onClick={() => { setEditing(false); setDraft(saved); setError(""); }} className={smeSecondary}>Cancel</button></div></form>}
  </SMEDashboardShell>;
}
