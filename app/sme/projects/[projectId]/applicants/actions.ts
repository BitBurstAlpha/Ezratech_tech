"use server";
import { revalidatePath } from "next/cache";
import { decideApplication } from "@/lib/projects/store";
import type { ApplicationActionState } from "@/app/student/applications/actions";

export async function reviewApplicantAction(projectId: string, applicationId: string,
  _state: ApplicationActionState, form: FormData): Promise<ApplicationActionState> {
  void _state;
  const choice = String(form.get("decision") ?? "");
  const details = String(form.get("details") ?? "").trim();
  if (!["under_review","selected","rejected"].includes(choice)) return { ok: false, message: "Choose a valid decision." };
  if (choice === "rejected" && !details) return { ok: false, message: "Add feedback before rejecting." };
  try {
    await decideApplication(applicationId,choice as "under_review" | "selected" | "rejected",details);
    revalidatePath(`/sme/projects/${projectId}/applicants`); revalidatePath(`/sme/projects/${projectId}`);
    revalidatePath("/sme/projects");
    return { ok: true, message: "Application updated." };
  } catch (cause) {
    const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
    return { ok: false, message: code === "23514" ? "The decision is no longer available or project capacity has been reached. Refresh and try again." : "Unable to update this application." };
  }
}
