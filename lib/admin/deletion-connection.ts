import "server-only";
import { connectDatabase } from "@/lib/packages/connection.mjs";

let pool: ReturnType<typeof connectDatabase> | undefined;
export function deletionDatabase() {
  const url = process.env.ADMIN_DELETION_DATABASE_URL;
  if (!url) throw new Error("Administrator deletion database is not configured.");
  return pool ??= connectDatabase(url, process.env.DEMO_DATABASE_CA);
}
