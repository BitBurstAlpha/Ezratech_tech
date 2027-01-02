"use server";
import { revalidatePath } from "next/cache";
import { ProjectAccessError, reviewProject, startProjectReview } from "@/lib/projects/store";

type Result = { ok: boolean; error?: string };
function failure(error: unknown): Result {
  if (error instanceof ProjectAccessError) return { ok: false, error: error.message };
  if (error && typeof error === "object" && "code" in error && error.code === "23514")
    return { ok: false, error: "This submission changed or has already been decided. Refresh the page before reviewing." };
  return { ok: false, error: "Unable to record the decision. Refresh and try again." };
}
export async function beginProjectReviewAction(projectId: string, revision: number): Promise<Result> {
  try {
    await startProjectReview(projectId, revision);
    revalidatePath("/admin/project-approvals"); revalidatePath(`/admin/project-approvals/${projectId}`);
    return { ok: true };
  } catch (error) { return failure(error); }
}
export async function decideProjectAction(projectId: string, revision: number,
  decision: "approved" | "changes_requested" | "rejected", feedback: string): Promise<Result> {
  if (!Number.isInteger(revision) || revision < 1 || !["approved","changes_requested","rejected"].includes(decision) ||
    !feedback.trim() || feedback.length > 4000) return { ok: false, error: "Enter a review decision and written feedback." };
  try {
    await reviewProject(projectId, revision, decision, feedback.trim());
    revalidatePath("/admin/project-approvals"); revalidatePath(`/admin/project-approvals/${projectId}`);
    revalidatePath("/admin/dashboard"); revalidatePath("/admin/smes");
    return { ok: true };
  } catch (error) { return failure(error); }
}
