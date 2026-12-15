import type { Metadata } from "next";
import { session } from "@/lib/packages/session";
import { readCompanyProfile } from "@/lib/sme/profile";
import { CompanyProfile } from "@/components/sme/profile/company-profile";
import { RealCompanyProfile } from "@/components/sme/profile/real-company-profile";
export const metadata: Metadata = { title: "Company Profile | EzraTech" };
export default async function SMEProfilePage() {
  const actor = await session();
  return actor?.actor === "sme" ? <RealCompanyProfile initial={await readCompanyProfile()} /> : <CompanyProfile />;
}
