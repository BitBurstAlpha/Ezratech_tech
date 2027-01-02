import type { ApprovedInitiationDocument } from "@/lib/projects/initiation";

export function InitiationAgreement({ title, document, action, completed, started }: {
  title: string; document?: ApprovedInitiationDocument; action: (formData: FormData) => Promise<void>;
  completed: boolean; started: boolean;
}) {
  return <article className="rounded-lg border border-border p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{document?.title ?? title}</h3>
      <span className={`text-xs font-semibold ${completed ? "text-green-700" : "text-amber-800"}`}>{completed ? "Confirmed" : "Required"}</span>
    </div>
    {document ? <>
      <p className="mt-2 text-xs text-muted">Approved version {document.version} · {new Date(document.approved_at).toLocaleDateString("en-GB")}</p>
      <div className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-section p-4 text-sm leading-7" aria-label={`${document.title} terms`}>{document.content}</div>
      {completed ? <p className="mt-4 text-sm text-green-700">Acknowledged {new Date(document.accepted_at!).toLocaleString("en-GB")} for version {document.version}.</p>
        : started ? <p className="mt-4 text-sm text-muted">This project has already started.</p>
        : <form action={action} className="mt-4 space-y-3"><label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" name="acknowledged" required className="mt-1 h-4 w-4 shrink-0 accent-primary" />I have reviewed and acknowledge this version of {document.title}.</label><button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Confirm agreement</button></form>}
    </> : <p role="status" className="mt-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Approved document not supplied. Agreement acceptance and project start are unavailable until approved terms are published.</p>}
  </article>;
}
