"use server";
import { session } from "@/lib/packages/session";
import { database } from "@/lib/packages/store";
import { issue, type Profile } from "@/lib/student-profile/model";
import { revalidatePath } from "next/cache";
import { syncStudentSkills } from "@/lib/directory/skill-store";
export async function saveProfile(
  profile: Profile,
  version: number,
  expectedUser: string,
) {
  const who = await session();
  if (who?.role !== "student" || who.user !== expectedUser)
    return {
      error: "Your student session has changed. Reload before editing.",
    };
  const error = issue(profile);
  if (error) return { error };
  try {
    const rows = await database().begin(async sql => {
    await sql`select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user',${who.user},true)`;
    const payload = sql.json(profile);
    const saved =
      version === 0
        ? await sql`insert into ezra_profiles.student_profiles(user_id,profile) values (${who.user},${payload}::jsonb) on conflict do nothing returning version`
        : await sql`update ezra_profiles.student_profiles set profile=${payload}::jsonb,version=version+1 where user_id=${who.user} and version=${version} returning version`;
    if (saved.length) await syncStudentSkills(sql, who.user, profile.sections.Skills.map(row => row["Skill name"]));
    return saved;
    });
    if (!rows.length)
      return {
        error:
          "Another edit was saved first. Reload to see the latest profile.",
      };
    revalidatePath("/student", "layout");
    return { version: Number(rows[0].version) };
  } catch {
    return {
      error:
        "Could not save your profile. Your edits are still here. Please try again.",
    };
  }
}

export async function saveOnboardingSummary(summary: {name: string; careerGoal: string; skills: string[]}, expectedUser: string) {
  const who = await session();
  if (who?.actor !== "student" || who.user !== expectedUser) throw Error("Student session changed.");
  await database().begin(async tx => {
    await tx`select set_config('ezra.directory_actor','student',true),set_config('ezra.directory_user',${who.user},true)`;
    const [row] = await tx<{profile: Profile}[]>`select profile from ezra_profiles.student_profiles where user_id=${who.user} for update`;
    const profile = row.profile;
    profile.sections.Overview[0]["Full name"] = summary.name;
    profile.sections["Career Goals"][0]["Target role"] = summary.careerGoal;
    profile.sections.Skills = summary.skills.map(name => profile.sections.Skills.find(skill => skill["Skill name"] === name) ?? {"Skill name":name});
    if (!summary.name.trim() || issue(profile)) throw Error("Invalid profile.");
    await tx`update ezra_profiles.student_profiles set profile=${tx.json(profile)}, version=version+1 where user_id=${who.user}`;
    await tx`update ezra_profiles.student_accounts set onboarded=true where id=${who.space}`;
    await syncStudentSkills(tx,who.user,summary.skills);
  });
  revalidatePath("/student", "layout");
}
