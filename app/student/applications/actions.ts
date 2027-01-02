"use server";
import { revalidatePath } from "next/cache";
import { ProjectAccessError, applyToProject, withdrawApplication } from "@/lib/projects/store";

export type ApplicationActionState = { ok: boolean; message: string };
const initialError = (cause: unknown) => {
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  if (code === "23505") return "You already have an active application for this project.";
  if (code === "23514") return "This project is no longer accepting applications.";
  if (code === "42501") return "Complete your mandatory courses and sign in before applying.";
  return cause instanceof ProjectAccessError ? cause.message : "Unable to update your application. Please try again.";
};
export async function applyAction(projectId: string, _state: ApplicationActionState, _form: FormData): Promise<ApplicationActionState> {
  void _state; void _form;
  try {
    await applyToProject(projectId);
    revalidatePath("/student/applications"); revalidatePath(`/student/projects/${projectId}`); revalidatePath("/student/projects");
    return { ok: true, message: "Application submitted. Track its status in My Applications." };
  } catch (cause) { return { ok: false, message: initialError(cause) }; }
}
export async function withdrawAction(applicationId: string, _state: ApplicationActionState, _form: FormData): Promise<ApplicationActionState> {
  void _state; void _form;
  try {
    await withdrawApplication(applicationId);
    revalidatePath("/student/applications");
    return { ok: true, message: "Application withdrawn." };
  } catch (cause) { return { ok: false, message: initialError(cause) }; }
}
