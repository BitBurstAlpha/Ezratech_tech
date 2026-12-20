"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { removeCourse } from "@/app/admin/courses/actions";

export function DeleteCourseButton({id,title}:{id:string;title:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const submitting=useRef(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const router=useRouter();

  async function submit() {
    if (submitting.current) return;
    submitting.current=true;
    setPending(true);
    setError("");
    try {
      const form=new FormData();
      form.set("id",id);
      const result=await removeCourse(form);
      if (!result.ok) { setError(result.error); return; }
      dialog.current?.close();
      router.replace("/admin/courses?success="+encodeURIComponent(`Course “${title}” deleted.`));
      router.refresh();
    } catch {
      setError("Could not confirm the result. Refresh the catalogue and try again.");
    } finally {
      submitting.current=false;
      setPending(false);
    }
  }

  return <>
    <button type="button" className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50" onClick={()=>{setError("");dialog.current?.showModal();}}>Delete</button>
    <dialog ref={dialog} aria-labelledby={`delete-course-title-${id}`} onCancel={event=>{if(pending)event.preventDefault();}} className="fixed inset-0 m-auto w-[min(30rem,94vw)] rounded-xl border border-border bg-white p-6 shadow-lg backdrop:bg-black/50">
      <h2 id={`delete-course-title-${id}`} className="text-xl font-semibold">Delete Course?</h2>
      <p className="mt-3 break-words text-sm text-muted">Are you sure you want to permanently delete {title}? This action cannot be undone.</p>
      {error&&<p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" disabled={pending} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50" onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="button" disabled={pending} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={submit}>{pending?"Deleting…":"Delete Course"}</button>
      </div>
    </dialog>
  </>;
}
