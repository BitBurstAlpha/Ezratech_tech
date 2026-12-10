import { headers } from "next/headers";
import { practiceCourses } from "@/lib/certificates/store";
import { developmentGeneration } from "@/lib/certificates/session";
import { PracticeProvider } from "@/components/student/learning-plan/demo-course-progress";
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
  const generation = developmentGeneration((await headers()).get("host"));
  const courses = student ? await practiceCourses(generation ?? "persistent", student.user) : {};
  return <StudentIdentityProvider
    student={student && { actor: student.actor, name: student.name, user: student.user }}
    saved={sections && {
      name: sections.Overview[0]["Full name"],
      careerGoal: sections["Career Goals"][0]["Target role"] ?? "",
      skills: sections.Skills.map(row => row["Skill name"]),
    }}
  ><PracticeProvider value={courses}>{generation ? <CourseSessionReset generation={generation}>{children}</CourseSessionReset> : children}</PracticeProvider></StudentIdentityProvider>;
}
