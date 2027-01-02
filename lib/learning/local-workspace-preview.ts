import "server-only";

type PreviewIdentity = { role: string; actor: string } | null;

export function localWorkspacePreview(identity: PreviewIdentity): boolean {
  if (process.env.NODE_ENV !== "development" || process.env.EZRA_LOCAL_WORKSPACE_PREVIEW !== "true" || process.env.NETLIFY) return false;
  if (identity?.role !== "student" || identity.actor !== "alex" || process.env.DEMO_LOCAL_STUDENT !== "true") return false;
  try {
    const db = new URL(process.env.DATABASE_URL ?? "");
    const origin = new URL(process.env.DEMO_APP_ORIGIN ?? "");
    return db.protocol === "postgres:" && db.hostname === "127.0.0.1" && db.port === "55445" &&
      db.pathname === "/ezra_r5_test" && !db.password &&
      origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname);
  } catch { return false; }
}
