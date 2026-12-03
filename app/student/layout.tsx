import { headers } from "next/headers";
import { CourseSessionReset } from "@/components/student/learning-plan/course-session-reset";
import type { ReactNode } from "react";
import { session } from "@/lib/packages/session";
import { readProfile } from "@/lib/student-profile/store";
import { StudentIdentityProvider } from "@/components/student/dashboard/student-identity";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const identity = await session();
  const student = identity?.role === "student" ? identity : null;
  const saved = student ? await readProfile(student.user).catch(() => null) : null;
  const sections = saved?.profile.sections;
  const local = process.env.NODE_ENV === "development" && !process.env.NETLIFY && !process.env.CONTEXT &&
    process.env.EZRA_COURSE_RESET !== "false" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test((await headers()).get("host") ?? "");
  const generation = local && process.env.EZRA_COURSE_DEV_SESSION;
  return <StudentIdentityProvider
    student={student && { actor: student.actor, name: student.name }}
    saved={sections && {
      name: sections.Overview[0]["Full name"],
      careerGoal: sections["Career Goals"][0]["Target role"] ?? "",
      skills: sections.Skills.map(row => row["Skill name"]),
    }}
  >{generation ? <CourseSessionReset generation={generation}>{children}</CourseSessionReset> : children}</StudentIdentityProvider>;
}
