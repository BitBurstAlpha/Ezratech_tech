import "server-only";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { ProjectAccessError } from "./store";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class ProjectStartUnavailableError extends Error {}
export const studentChecks = [
  ["studentConfirmed", "Student confirmation"], ["availabilityConfirmed", "Availability"],
  ["eligibilityAcknowledged", "Eligibility information"], ["projectAgreementReviewed", "Project agreement"],
  ["ndaReviewed", "Confidentiality review"], ["portfolioPermissionReviewed", "Portfolio permission"],
  ["expectationsConfirmed", "Project expectations"],
] as const;
export const smeChecks = [
  ["scope", "Project scope"], ["supervisor", "Assigned supervisor"],
  ["supervisionTime", "Supervision time"], ["dataAccess", "Approved project data"],
  ["communication", "Communication plan"], ["agreement", "Agreement and confidentiality"],
] as const;
export const agreementDocuments = {
  projectAgreementReviewed: { documentKey: "student_project_participation", title: "Project Participation Agreement" },
  ndaReviewed: { documentKey: "student_confidentiality", title: "Student Confidentiality / NDA" },
  portfolioPermissionReviewed: { documentKey: "student_portfolio_permission", title: "Portfolio and Work Evidence Permission" },
  agreement: { documentKey: "sme_project_agreement_confidentiality", title: "SME Project Agreement and Confidentiality Terms" },
} as const;
export type AgreementKey = keyof typeof agreementDocuments;
export function isAgreementKey(key: string): key is AgreementKey { return Object.hasOwn(agreementDocuments, key); }
export type ApprovedInitiationDocument = {
  document_key: string; version: string; title: string; content: string;
  approved_at: string; accepted_at: string | null;
};
export type Initiation = {
  application_id: string; project_id: string; student_id: string;
  project_snapshot: { title: string; company: string; supervisor: string | null; objectives: string[]; deliverables: string[]; starts_on: string | null; ends_on: string | null };
  student_checks: Record<string, boolean>; sme_checks: Record<string, boolean>;
  status: "pending" | "started"; created_at: string; started_at: string | null;
  history: { event: string; actor: string; details: { key?: string }; at: string }[];
  documents: ApprovedInitiationDocument[];
};

async function actorContext(kind: "student" | "sme") {
  const actor = await session();
  if (actor?.role !== kind || actor.actor !== kind) throw new ProjectAccessError(`${kind} sign-in required.`);
  return { key: kind === "student" ? "ezra.project_student" : "app.sme_account_id", id: actor.space };
}

export async function readInitiation(applicationId: string, kind: "student" | "sme"): Promise<Initiation | null> {
  if (!uuid.test(applicationId)) return null;
  const actor = await actorContext(kind);
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config(${actor.key},${actor.id},true),set_config('ezra.directory_actor',${kind},true)`;
    const [row] = await tx`select * from ezra_profiles.read_project_initiation(${applicationId}::uuid,${kind})`;
    if (!row) return null;
    const documents = await tx`select * from ezra_profiles.read_project_initiation_terms(${applicationId}::uuid,${kind})`;
    return { ...(row as unknown as Omit<Initiation, "documents">), documents: documents as unknown as ApprovedInitiationDocument[] };
  });
}

export async function confirmInitiation(applicationId: string, kind: "student" | "sme", key: string, acknowledged = false) {
  if (!uuid.test(applicationId) || !(kind === "student" ? studentChecks : smeChecks).some(([value]) => value === key))
    throw new ProjectAccessError("Invalid initiation check.");
  if (isAgreementKey(key) && !acknowledged) throw new ProjectAccessError("Review and explicitly acknowledge the approved terms before confirming.");
  const actor = await actorContext(kind);
  await database().begin(async tx => {
    await tx`select set_config(${actor.key},${actor.id},true),set_config('ezra.directory_actor',${kind},true)`;
    await tx`select ezra_profiles.confirm_project_initiation(${applicationId}::uuid,${kind},${key})`;
  });
}

export async function startInitiation(applicationId: string) {
  if (!uuid.test(applicationId)) throw new ProjectAccessError("Invalid application.");
  const actor = await actorContext("sme");
  try {
    await database().begin(async tx => {
      await tx`select set_config(${actor.key},${actor.id},true)`;
      await tx`select ezra_profiles.start_project_initiation(${applicationId}::uuid)`;
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && "message" in error &&
      error.code === "23514" && error.message === "Project is unavailable for start")
      throw new ProjectStartUnavailableError("This project is unavailable for start.");
    throw error;
  }
}

/** Future registered Workspace routes must call this with the selected application ID. */
export async function registeredWorkspaceStarted(applicationId: string): Promise<boolean> {
  if (!uuid.test(applicationId)) return false;
  const actor = await actorContext("student");
  return database().begin("isolation level repeatable read read only", async tx => {
    await tx`select set_config(${actor.key},${actor.id},true),set_config('ezra.directory_actor','student',true)`;
    const [row] = await tx`select ezra_profiles.student_started_project_access(${applicationId}::uuid) as allowed`;
    return row?.allowed === true;
  });
}
