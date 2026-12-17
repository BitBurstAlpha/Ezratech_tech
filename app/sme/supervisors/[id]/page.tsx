import type { Metadata } from "next";
import { readCompanyProfile } from "@/lib/sme/profile";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { SupervisorDetails } from "@/components/sme/supervisor-record";
export const metadata: Metadata = { title: "Supervisor Details | EzraTech" };
export default async function SupervisorDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, company] = await Promise.all([params,readCompanyProfile()]);
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: (company.contactName || company.name).split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() };
  return <SMEDashboardShell activeItem="Supervisors" title="Supervisor Details" subtitle="Review this supervisor’s contact and role information." identity={identity}><SupervisorDetails id={id} companyName={company.name} /></SMEDashboardShell>;
}
