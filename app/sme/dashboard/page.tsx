import type { Metadata } from "next";
import { session } from "@/lib/packages/session";
import { readSMEDashboard } from "@/lib/sme/dashboard";
import { SMEDashboard } from "@/components/sme/sme-dashboard";
import { RealSMEDashboard } from "@/components/sme/real-sme-dashboard";
export const metadata: Metadata = { title: "SME Dashboard | EzraTech" };
export default async function SMEDashboardPage() {
  const actor = await session();
  return actor?.actor === "sme" ? <RealSMEDashboard data={await readSMEDashboard()} /> : <SMEDashboard />;
}
