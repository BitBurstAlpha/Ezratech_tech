"use client";
import { useEffect, useRef, useState } from "react";

type Supervisor = { id: string; name: string; email: string; jobTitle: string };
export function RemoveSupervisorDialog({ supervisor, onClose, onRemoved }: { supervisor: Supervisor; onClose: () => void; onRemoved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  async function remove() {
    if (busy.current) return;
    busy.current = true; setRemoving(true); setError(""); setConflict(false);
    try {
      const response = await fetch(`/api/sme/supervisors/${encodeURIComponent(supervisor.id)}`, { method: "DELETE" });
      if (response.status === 204) { onRemoved(); return; }
      const body = await response.json();
      if (response.status === 409) { setConflict(true); setError("This supervisor is referenced by a project. Reassign the project before removing this supervisor."); }
      else if (response.status === 403) setError(body.message || "You do not have permission to remove this supervisor.");
      else setError(body.message || "Unable to remove supervisor.");
    } catch { setError("Unable to remove supervisor. Check your connection and try again."); }
    finally { busy.current = false; setRemoving(false); }
  }
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); if (!removing) onClose(); }} aria-labelledby="remove-supervisor-title" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-border bg-white p-6 text-ink shadow-xl backdrop:bg-black/40 sm:p-7"><div className="flex items-start gap-4"><span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${conflict ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>!</span><div><h2 id="remove-supervisor-title" className="text-xl font-semibold">{conflict ? `Cannot remove ${supervisor.name} yet` : `Remove ${supervisor.name}?`}</h2><p className="mt-2 text-sm leading-6 text-muted">Removing <strong>{supervisor.name}</strong> ({supervisor.jobTitle}) will remove them from your company&apos;s supervisor list. This action cannot be undone.</p></div></div><div className="mt-5 rounded-lg border border-border bg-section p-4"><p className="text-sm font-medium break-all">{supervisor.email}</p></div>{error && <p role="alert" className={`mt-5 rounded-lg border p-4 text-sm ${conflict ? "border-amber-300 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-800"}`}>{error}</p>}<div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-border pt-5"><button type="button" disabled={removing} onClick={onClose} className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold hover:bg-section disabled:opacity-60">{conflict ? "Close" : "Cancel"}</button>{!conflict && <button type="button" disabled={removing} onClick={() => void remove()} className="rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60">{removing ? "Removing…" : "Confirm Remove"}</button>}</div></dialog>;
}
