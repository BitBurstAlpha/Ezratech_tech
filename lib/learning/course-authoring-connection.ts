import "server-only";
import { connectDatabase } from "@/lib/packages/connection.mjs";
let pool: ReturnType<typeof connectDatabase> | undefined;
export function courseAuthoringDatabase() {
 const url=process.env.COURSE_ADMIN_DATABASE_URL;
 if (!url || new URL(url).username!=="ezra_course_admin") throw Error("Course authoring database is not configured.");
 return pool ??=connectDatabase(url,process.env.DEMO_DATABASE_CA);
}
