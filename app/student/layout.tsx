import type { ReactNode } from "react";
import { session } from "@/lib/packages/session";
import { readProfile } from "@/lib/student-profile/store";
import { StudentIdentityProvider } from "@/components/student/dashboard/student-identity";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const identity = await session();
  const student = identity?.role === "student" ? identity : null;
  const saved = student ? await readProfile(student.user).catch(() => null) : null;
  const sections = saved?.profile.sections;
  return <StudentIdentityProvider
    student={student && { actor: student.actor, name: student.name }}
    saved={sections && {
      name: sections.Overview[0]["Full name"],
      careerGoal: sections["Career Goals"][0]["Target role"] ?? "",
      skills: sections.Skills.map(row => row["Skill name"]),
    }}
  >{children}</StudentIdentityProvider>;
}
