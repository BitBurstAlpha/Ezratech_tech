import "server-only";
import { headers } from "next/headers";
import { session } from "@/lib/packages/session";
import { readLearning } from "@/lib/learning/store";
import { practiceCourses } from "./store";

export function developmentGeneration(host: string | null) {
  if (process.env.NODE_ENV === "development" && !process.env.NETLIFY && !process.env.CONTEXT &&
    process.env.EZRA_COURSE_RESET !== "false" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "")) {
    return process.env.EZRA_COURSE_DEV_SESSION;
  }
}

export async function practiceGeneration() {
  return developmentGeneration((await headers()).get("host")) ?? "persistent";
}

export async function ownCertificate(courseId: string) {
  const student = await session();
  if (student?.role !== "student" || !(await readLearning(student.user)).assessmentComplete) return null;
  return (await practiceCourses(await practiceGeneration(), student.user))[courseId]?.certificate ?? null;
}
