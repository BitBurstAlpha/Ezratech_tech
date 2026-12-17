import "server-only";
import { database } from "@/lib/packages/store";
import { session } from "@/lib/packages/session";
import { OnboardingAccessError, OnboardingInputError, readCompanyOnboarding, validateCompanyStep, type CompanyOnboarding } from "./onboarding";

export async function readCompanyProfile() {
  return readCompanyOnboarding();
}

export async function updateCompanyProfile(payload: unknown): Promise<CompanyOnboarding> {
  const actor = await session();
  if (actor?.role !== "sme" || actor.actor !== "sme") throw new OnboardingAccessError("SME sign-in required.");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new OnboardingInputError("Check the submitted information.");
  const company = validateCompanyStep(0, payload) as { name: string; industry: string; companySize: string; website: string; description: string };
  const contact = validateCompanyStep(1, payload) as { contactName: string; contactEmail: string; contactPhone: string; country: string; city: string; businessAddress: string };
  const accountId = actor.space;
  await database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [existing] = await tx`select id from ezra_profiles.companies where owner_account_id=${accountId} for update`;
    if (!existing) throw new OnboardingAccessError("Company profile unavailable.");
    await tx`update ezra_profiles.companies set
      name=${company.name},industry=${company.industry},company_size=${company.companySize},website=${company.website},description=${company.description},
      contact_name=${contact.contactName},contact_email=${contact.contactEmail},contact_phone=${contact.contactPhone},country=${contact.country},city=${contact.city},business_address=${contact.businessAddress}
      where owner_account_id=${accountId}`;
  });
  return readCompanyOnboarding();
}
