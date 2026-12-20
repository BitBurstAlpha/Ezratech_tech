"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteStudent({
  id,
  name,
  email,
  summary,
  fullDemoDeletion,
  initialOpen,
}: {
  id: string;
  name: string;
  email: string;
  summary: string;
  fullDemoDeletion: boolean;
  initialOpen: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (initialOpen) dialog.current?.showModal();
  }, [initialOpen]);
  async function submit() {
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/admin/students/" + id, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation, operation: "permanent-delete" }),
      });
      if (!res.ok) {
        setError((await res.json()).message);
        return;
      }
      dialog.current?.close();
      router.replace("/admin/students?updated=1");
      router.refresh();
    } catch {
      setError(
        "Could not confirm the result. Refresh the account to check its status.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <button
        className="rounded border border-red-700 px-3 py-2 text-red-700"
        onClick={() => dialog.current?.showModal()}
      >
        Delete Account
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        onCancel={(e) => {
          if (pending) e.preventDefault();
        }}
        onClose={() => {
          setConfirmation("");
          setError("");
        }}
        className="fixed inset-0 m-auto w-[min(30rem,94vw)] space-y-4 rounded-xl p-6 shadow-lg backdrop:bg-black/50"
      >
        <h2 id="delete-title" className="text-xl font-semibold">
          Delete student account?
        </h2>
        <p className="break-words">
          {name} · {email}
        </p>
        <p>
          {fullDemoDeletion
            ? "This permanently deletes this student's account and all linked demo records, including the profile, assessment, learning plan, course progress, attempts, orders, purchases, entitlements, practice receipts and certificates. This cannot be undone."
            : "This permanently deletes the account, profile, assessment, learning plan, assignments and progress. This cannot be undone. Project interest, payment or practice records block deletion."}
        </p>
        <p className="text-sm text-muted">{summary}</p>
        <label className="grid gap-1">
          Type DELETE to confirm
          <input
            autoComplete="off"
            className="rounded border p-2"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-4">
          <button
            autoFocus
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            disabled={confirmation !== "DELETE" || pending}
            className="rounded bg-red-700 p-2 text-white disabled:opacity-50"
            onClick={submit}
          >
            {pending ? "Deleting…" : "Permanently delete account"}
          </button>
        </div>
      </dialog>
    </>
  );
}
