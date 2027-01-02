"use server";
import { revalidatePath } from "next/cache";
import { ProjectAccessError, saveProjectDraft, submitProject } from "@/lib/projects/store";
import type { ProjectInput } from "@/lib/projects/model";

type Result = { id?: string; error?: string };
function failure(cause: unknown): Result {
  if (cause instanceof ProjectAccessError) return { error: cause.message };
  return { error: "Unable to save this project. Check the details and try again." };
}
export async function saveSMEProjectAction(projectId: string | null, payload: ProjectInput): Promise<Result> {
  try {
    const id = await saveProjectDraft(projectId, payload);
    revalidatePath("/sme/projects"); revalidatePath(`/sme/projects/${id}`);
    return { id };
  } catch (cause) { return failure(cause); }
}
export async function submitSMEProjectAction(projectId: string | null, payload: ProjectInput): Promise<Result> {
  try {
    const id = await submitProject(projectId, payload);
    revalidatePath("/sme/projects"); revalidatePath(`/sme/projects/${id}`);
    return { id };
  } catch (cause) { return failure(cause); }
}
