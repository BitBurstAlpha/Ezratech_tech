import type { Metadata } from "next";
import { readCompanyProfile } from "@/lib/sme/profile";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { AddSupervisorForm } from "@/components/sme/supervisor-pages";
export const metadata: Metadata = { title: "Add Supervisor | EzraTech" };
export default async function AddSupervisorPage() {
  const company = await readCompanyProfile();
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: (company.contactName || company.name).split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() };
  return <SMEDashboardShell activeItem="Supervisors" title="Add Supervisor" subtitle="Add a company contact to your supervisor directory." identity={identity}><AddSupervisorForm /></SMEDashboardShell>;
}
