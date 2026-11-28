import { Catalogue } from "@/components/packages/catalogue";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
export default async function Page() {
  return <DashboardShell activePath="/student/packages" title="Learning & Participation Packages" subtitle="Choose access for your personalised learning plan."><Catalogue role="student"/></DashboardShell>;
}
