import "server-only";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { ProjectAccessError } from "./store";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type RegisteredWorkspace = {
  id: string; application_id: string; project_id: string; student_id: string; company_id: string;
  supervisor_id: string; project_snapshot: {
    title: string; description?: string; category?: string; objectives: string[]; deliverables: string[];
    required_skills?: string[]; duration_weeks?: number; starts_on: string | null; ends_on: string | null;
    approved_revision: number | null; supervisor_id: string; supervisor_name: string | null;
    snapshot_source: "approved_project_at_start" | "legacy_initiation_backfill";
  }; status: "active" | "paused" | "closed"; activated_at: string;
};

async function workspaceActor(kind: "student" | "sme") {
  const actor = await session();
  if (actor?.role !== kind || actor.actor !== kind)
    throw new ProjectAccessError(`Registered ${kind} sign-in required.`);
  return { setting: kind === "student" ? "ezra.project_student" : "app.sme_account_id", id: actor.space };
}

export async function getRegisteredWorkspace(workspaceId: string, kind: "student" | "sme"): Promise<RegisteredWorkspace> {
  if (!uuid.test(workspaceId)) throw new ProjectAccessError("Workspace unavailable.");
  const actor = await workspaceActor(kind);
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config(${actor.setting},${actor.id},true),set_config('ezra.directory_actor',${kind},true)`;
    const [row] = await tx`select * from ezra_profiles.read_project_workspace(${workspaceId}::uuid,${kind})`;
    if (!row) throw new ProjectAccessError("Workspace unavailable.");
    return row as unknown as RegisteredWorkspace;
  });
}

export async function listRegisteredWorkspaces(kind: "student" | "sme"): Promise<RegisteredWorkspace[]> {
  const actor = await workspaceActor(kind);
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config(${actor.setting},${actor.id},true),set_config('ezra.directory_actor',${kind},true)`;
    return await tx`select * from ezra_profiles.list_project_workspaces(${kind})` as unknown as RegisteredWorkspace[];
  });
}
