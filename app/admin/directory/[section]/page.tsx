import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { Directory } from "@/components/directory/directory";
import { requireStudentAdministrator } from "@/lib/admin/access";
import { SkillsManagement } from "@/components/directory/skills-management";

export default async function DirectoryPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  await requireStudentAdministrator();
  const { section } = await params;
  if (
    section !== "departments" &&
    section !== "roles" &&
    section !== "requests" && section !== "skills"
  )
    notFound();
  const titles = {
    departments: "Department management",
    roles: "Job role management",
    requests: "Job role requests",
    skills: "Skills Management",
  };
  return (
    <AdminShell
      activeItem="Role directory"
      title={titles[section]}
      subtitle="Manage the shared career directory and review requests from SMEs."
    >
      {section === "skills" ? <SkillsManagement/> : <Directory audience="admin" section={section} />}
    </AdminShell>
  );
}
