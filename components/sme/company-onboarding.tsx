"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/forms/form-field";
import { SelectField, TextareaField } from "@/components/student/onboarding/controls";
import { companySizes, industries } from "./sme-data";
import { smePrimary, smeSecondary } from "./sme-shell";
import type { CompanyOnboarding } from "@/lib/sme/onboarding";

const steps = ["Company Details", "Contact Info", "Branding", "Review"];
const empty = { name:"",industry:"",companySize:"",website:"",description:"",contactName:"",contactEmail:"",contactPhone:"",country:"",city:"",businessAddress:"" };
type Fields = typeof empty;

export function CompanyOnboarding({ initial }: { initial: CompanyOnboarding }) {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(() => Object.fromEntries(Object.keys(empty).map(key => [key, initial[key as keyof Fields] ?? ""])) as Fields);
  const [step, setStep] = useState(initial.step);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const set = (key: keyof Fields, value: string) => { setFields(current => ({ ...current, [key]: value })); setMessage(""); setError(""); };
  async function submit(mode: "save" | "continue" | "navigate" | "complete", target = step) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/sme/onboarding", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({step:target,mode,fields}) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Unable to save onboarding.");
      const company = result.company as CompanyOnboarding;
      setFields(Object.fromEntries(Object.keys(empty).map(key => [key, company[key as keyof Fields] ?? ""])) as Fields);
      setStep(company.step);
      if (mode === "complete") { router.push("/sme/dashboard"); router.refresh(); return; }
      setMessage(mode === "save" ? "Progress saved. You can return later." : "Progress saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save onboarding."); }
    finally { setBusy(false); }
  }
  function onSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void submit(step === 3 ? "complete" : "continue"); }
  return <div className="mx-auto max-w-4xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-[28px] font-semibold tracking-tight sm:text-[32px]">Set up your company profile</h1><p className="mt-1 text-sm text-muted">Complete four steps to prepare your company profile.</p></div><span className="rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">Step {step + 1} of 4</span></div>
    <nav aria-label="Onboarding progress" className="grid grid-cols-2 gap-3 sm:grid-cols-4">{steps.map((label,index) => <button key={label} type="button" disabled={busy || index > step} onClick={() => void submit("navigate",index)} aria-current={index === step ? "step" : undefined} className={`flex items-center gap-3 rounded-lg border p-3 text-left text-xs font-medium ${index === step ? "border-primary bg-blue-light text-primary" : "border-border bg-white text-muted"} disabled:cursor-default`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${index === step ? "bg-primary text-white" : "border border-border bg-section"}`}>{index + 1}</span>{label}</button>)}</nav>
    {message && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{message}</p>}
    {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</p>}
    <section className="rounded-xl border border-border bg-white p-6 shadow-[0_3px_20px_rgba(51,52,56,0.04)] sm:p-8"><h2 className="mb-6 text-2xl font-semibold tracking-tight">Step {step + 1}: {steps[step]}</h2><form onSubmit={onSubmit} noValidate className="space-y-6">
      {step === 0 && <div className="space-y-5"><FormField id="company-name" label="Company name" value={fields.name} onChange={event => set("name",event.target.value)} required maxLength={200} /><div className="grid gap-5 sm:grid-cols-2"><SelectField id="industry" label="Industry" options={industries} value={fields.industry} onChange={event => set("industry",event.target.value)} required /><SelectField id="size" label="Company size" options={companySizes} value={fields.companySize} onChange={event => set("companySize",event.target.value)} required /></div><FormField id="website" label="Company website (optional)" type="url" placeholder="https://example.com" value={fields.website} onChange={event => set("website",event.target.value)} maxLength={500} /><TextareaField id="description" label="Company description" rows={5} value={fields.description} onChange={event => set("description",event.target.value)} required maxLength={5000} /></div>}
      {step === 1 && <div className="space-y-5"><FormField id="contact-name" label="Primary contact name" value={fields.contactName} onChange={event => set("contactName",event.target.value)} required maxLength={200} /><FormField id="contact-email" label="Business email" type="email" value={fields.contactEmail} onChange={event => set("contactEmail",event.target.value)} required maxLength={254} /><FormField id="contact-phone" label="Phone number" type="tel" value={fields.contactPhone} onChange={event => set("contactPhone",event.target.value)} required maxLength={30} /><div className="grid gap-5 sm:grid-cols-2"><FormField id="country" label="Country" value={fields.country} onChange={event => set("country",event.target.value)} required maxLength={100} /><FormField id="city" label="City" value={fields.city} onChange={event => set("city",event.target.value)} required maxLength={100} /></div><FormField id="business-address" label="Business address" value={fields.businessAddress} onChange={event => set("businessAddress",event.target.value)} required maxLength={500} /></div>}
      {step === 2 && <div className="space-y-5"><p className="text-sm leading-7 text-muted">Company image uploads will be available in a later step. Your profile can use the previews below for now.</p><div className="grid gap-5 sm:grid-cols-2"><div className="rounded-lg border border-border p-5"><p className="mb-4 text-sm font-semibold">Company logo</p><div className="grid h-20 w-20 place-items-center rounded-lg bg-blue-light text-2xl font-bold text-primary" aria-label="Company initials fallback">{fields.name.split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() || "ET"}</div><p className="mt-3 text-xs text-muted">Initials are shown until a logo is uploaded.</p></div><div className="rounded-lg border border-border p-5"><p className="mb-4 text-sm font-semibold">Cover image</p><div className="h-28 rounded-lg bg-gradient-to-br from-blue-light via-white to-section" aria-label="Neutral company cover fallback" /><p className="mt-3 text-xs text-muted">A neutral cover is shown until an image is uploaded.</p></div></div><div className="rounded-lg border border-border bg-section p-4"><h3 className="text-sm font-semibold">Company overview preview</h3><p className="mt-2 text-sm">{fields.name}</p><p className="mt-1 text-xs text-muted">{fields.industry} · {fields.city || "Location pending"}</p></div></div>}
      {step === 3 && <div className="space-y-5">{[0,1,2].map(index => <section key={index} className="rounded-lg border border-border p-5"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{steps[index]}</h3><button type="button" disabled={busy} onClick={() => void submit("navigate",index)} className="text-sm font-semibold text-primary">Edit</button></div>{index === 0 ? <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-muted">Company</dt><dd>{fields.name}</dd></div><div><dt className="text-muted">Industry</dt><dd>{fields.industry}</dd></div><div><dt className="text-muted">Size</dt><dd>{fields.companySize}</dd></div><div><dt className="text-muted">Website</dt><dd>{fields.website || "Not provided"}</dd></div><div className="sm:col-span-2"><dt className="text-muted">Description</dt><dd className="whitespace-pre-wrap">{fields.description}</dd></div></dl> : index === 1 ? <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-muted">Contact</dt><dd>{fields.contactName}</dd></div><div><dt className="text-muted">Email</dt><dd>{fields.contactEmail}</dd></div><div><dt className="text-muted">Phone</dt><dd>{fields.contactPhone}</dd></div><div><dt className="text-muted">Location</dt><dd>{fields.city}, {fields.country}</dd></div><div className="sm:col-span-2"><dt className="text-muted">Address</dt><dd>{fields.businessAddress}</dd></div></dl> : <p className="text-sm text-muted">Initials logo and neutral cover until image uploads are available.</p>}</section>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6"><button type="button" disabled={busy || step === 0} onClick={() => void submit("navigate",step - 1)} className={smeSecondary}>Back</button><div className="flex flex-wrap gap-3"><button type="button" disabled={busy || step === 3} onClick={() => void submit("save")} className={smeSecondary}>{busy ? "Saving…" : "Save Progress"}</button><button type="submit" disabled={busy} className={smePrimary}>{busy ? "Saving…" : step === 3 ? "Complete Onboarding" : "Continue"}</button></div></div>
    </form></section>
  </div>;
}
