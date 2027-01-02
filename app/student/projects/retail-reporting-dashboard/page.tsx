import { requireMarketplace } from "@/lib/learning/access";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { AccessGate } from "@/components/student/progress/access-gate";
import { NewOpportunity } from "@/components/student/projects/availability/new-opportunity";
import { notFound } from "next/navigation";
export default async function NewOpportunityPage() {
  if ((await requireMarketplace()).actor === "student") notFound();
 return <DashboardShell activePath="/student/projects" title="Retail Reporting Dashboard" subtitle="Review this newly approved demo project opportunity."><AccessGate kind="projects"><NewOpportunity /></AccessGate></DashboardShell>; }
