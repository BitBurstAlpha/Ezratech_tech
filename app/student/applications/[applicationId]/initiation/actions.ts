"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { confirmInitiation } from "@/lib/projects/initiation";
import { ProjectAccessError } from "@/lib/projects/store";

export async function confirmStudentCheck(applicationId: string, key: string, formData: FormData) {
  const path = `/student/applications/${applicationId}/initiation`;
  try { await confirmInitiation(applicationId, "student", key, formData.get("acknowledged") === "on"); }
  catch (error) {
    const missing = error && typeof error === "object" && "code" in error && "message" in error &&
      error.code === "23514" && error.message === "Approved agreement terms unavailable";
    const acknowledgement = error instanceof ProjectAccessError && error.message.startsWith("Review and explicitly acknowledge");
    redirect(`${path}?error=${missing ? "terms" : acknowledgement ? "acknowledgement" : "confirmation"}`);
  }
  revalidatePath(path);
  redirect(path);
}
