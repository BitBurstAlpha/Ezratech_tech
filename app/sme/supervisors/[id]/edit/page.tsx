import type { Metadata } from "next";
import { readCompanyProfile } from "@/lib/sme/profile";
import { SMEDashboardShell } from "@/components/sme/dashboard-shell";
import { EditSupervisorForm } from "@/components/sme/supervisor-record";
export const metadata: Metadata = { title: "Edit Supervisor | EzraTech" };
export default async function EditSupervisorPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, company] = await Promise.all([params,readCompanyProfile()]);
  const identity = { contact: company.contactName || "SME contact", company: company.name, initials: (company.contactName || company.name).split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase() };
  return <SMEDashboardShell activeItem="Supervisors" title="Edit Supervisor" subtitle="Update this supervisor’s contact and role information." identity={identity}><EditSupervisorForm id={id} /></SMEDashboardShell>;
}
