import "server-only";
import { connectDatabase } from "@/lib/packages/connection.mjs";
let pool: ReturnType<typeof connectDatabase> | undefined;
export function courseAuthoringDatabase() {
  const url = process.env.COURSE_ADMIN_DATABASE_URL;
  if (!url) throw new Error("Course authoring database is not configured.");
  const connection = new URL(url);
  const local = ["localhost", "127.0.0.1"].includes(connection.hostname);
  const pooler = /^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(connection.hostname);
  const validRole = local
    ? connection.username === "ezra_course_admin"
    : pooler && /^ezra_course_admin\.[a-z0-9]{20}$/.test(connection.username);
  if (!validRole) throw new Error("Course authoring database is not configured.");
  return pool ??= connectDatabase(url, process.env.DEMO_DATABASE_CA);
}
