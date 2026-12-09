import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import { Directory } from "@/components/directory/directory";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import styles from "../dashboard/dashboard.module.css";

export default async function CareerRoles() {
  if ((await session())?.role !== "student") redirect("/student/sign-in");
  return (
    <div className={styles.dashboard}>
      <DashboardShell
        title="Career preference"
        activePath="/student/profile"
        subtitle="Select the role you want to work towards."
      >
        <Directory audience="student" />
      </DashboardShell>
    </div>
  );
}
