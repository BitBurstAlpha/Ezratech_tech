import type { Metadata } from "next";
import { readCompanyProfile } from "@/lib/sme/profile";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { SupervisorList } from "@/components/sme/supervisor-pages";
export const metadata: Metadata = { title: "Supervisors | EzraTech" };
export default async function SupervisorsPage() {
  const company = await readCompanyProfile();
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: (company.contactName || company.name).split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() };
  return <SMEDashboardShell activeItem="Supervisors" title="Supervisors" subtitle="Manage the people who supervise projects for your company." identity={identity}><SupervisorList /></SMEDashboardShell>;
}
