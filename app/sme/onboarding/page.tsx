import type { Metadata } from "next";
import { SMEShell } from "@/components/sme/sme-shell";
import { SMEOnboarding } from "@/components/sme/sme-onboarding";
import { CompanyOnboarding } from "@/components/sme/company-onboarding";
import { readCompanyOnboarding } from "@/lib/sme/onboarding";
import { session } from "@/lib/packages/session";
export const metadata: Metadata = { title: "SME Onboarding | EzraTech" };
export default async function SMEOnboardingPage() {
  const actor = await session();
  const content = actor?.actor === "sme" ? <CompanyOnboarding initial={await readCompanyOnboarding()} /> : <SMEOnboarding />;
  return <SMEShell><main className="min-h-screen bg-section px-5 py-10 sm:py-12">{content}</main></SMEShell>;
}
