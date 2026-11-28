import type { Metadata } from "next";
import { StudentOverview } from "@/components/student/dashboard/student-overview";
import styles from "./dashboard.module.css";

export const metadata: Metadata = { title: "Student Dashboard | EzraTech" };

export default function StudentDashboardPage() {
  return <div className={styles.dashboard}><StudentOverview /></div>;
}
