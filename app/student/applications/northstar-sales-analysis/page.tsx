import { requireMarketplace } from "@/lib/learning/access";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { AccessGate } from "@/components/student/progress/access-gate";
import { ApplicationStatus } from "@/components/student/applications/application-status";
import { notFound } from "next/navigation";
export const metadata: Metadata = { title: "Application Status | EzraTech", description: "Follow the simulated SME review of your interest in the Northstar project." };
export default async function NorthstarApplicationPage() {
  if ((await requireMarketplace()).actor === "student") notFound();
  return <DashboardShell activePath="/student/projects" title="Application Status" subtitle="Follow your application through SME review and mutual confirmation."><AccessGate kind="projects"><ApplicationStatus /></AccessGate></DashboardShell>;
}
