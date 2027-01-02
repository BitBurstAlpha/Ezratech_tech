"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { confirmInitiation, startInitiation, ProjectStartUnavailableError } from "@/lib/projects/initiation";
import { ProjectAccessError } from "@/lib/projects/store";

const pathFor = (projectId: string, applicationId: string) => `/sme/projects/${projectId}/applicants/${applicationId}/initiation`;
export async function confirmSMECheck(projectId: string, applicationId: string, key: string, formData: FormData) {
  const path = pathFor(projectId, applicationId);
  try { await confirmInitiation(applicationId, "sme", key, formData.get("acknowledged") === "on"); }
  catch (error) {
    const missing = error && typeof error === "object" && "code" in error && "message" in error &&
      error.code === "23514" && error.message === "Approved agreement terms unavailable";
    const acknowledgement = error instanceof ProjectAccessError && error.message.startsWith("Review and explicitly acknowledge");
    redirect(`${path}?error=${missing ? "terms" : acknowledgement ? "acknowledgement" : "confirmation"}`);
  }
  revalidatePath(path);
  redirect(path);
}
export async function startSelectedProject(projectId: string, applicationId: string) {
  const path = pathFor(projectId, applicationId);
  try { await startInitiation(applicationId); }
  catch (error) {
    const unavailable = error instanceof ProjectStartUnavailableError;
    redirect(`${path}?error=${unavailable ? "project-unavailable" : "start"}`);
  }
  revalidatePath(path);
  redirect(path);
}
