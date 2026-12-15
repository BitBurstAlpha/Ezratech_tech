import "server-only";
import { database } from "@/lib/packages/store";
import { companySizes, industries } from "@/components/sme/sme-data";
import { session } from "@/lib/packages/session";

export class OnboardingInputError extends Error {}
export class OnboardingAccessError extends Error {}
export type CompanyOnboarding = {
  name: string; industry: string; companySize: string; website: string; description: string;
  contactName: string; contactEmail: string; contactPhone: string; country: string; city: string; businessAddress: string;
  step: number; status: "draft" | "complete";
};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9()\-.\s]{7,30}$/;
function clean(value: unknown, max: number) {
  if (typeof value !== "string") throw new OnboardingInputError("Check the entered information.");
  const text = value.trim();
  if (text.length > max) throw new OnboardingInputError("One or more fields are too long.");
  return text;
}
export function validateCompanyStep(step: number, payload: unknown, complete = true) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new OnboardingInputError("Check the entered information.");
  const value = payload as Record<string, unknown>;
  if (step === 0) {
    const name = clean(value.name, 200), industry = clean(value.industry, 100), companySize = clean(value.companySize, 100);
    const website = clean(value.website, 500), description = clean(value.description, 5000);
    if (!name || (complete && (!industry || !companySize || !description))) throw new OnboardingInputError("Complete all required company fields.");
    if (industry && !industries.includes(industry)) throw new OnboardingInputError("Choose a valid industry.");
    if (companySize && !companySizes.includes(companySize)) throw new OnboardingInputError("Choose a valid company size.");
    if (website) {
      try { if (!/^https?:\/\/[^\s]+$/i.test(website) || !["http:","https:"].includes(new URL(website).protocol)) throw new Error(); }
      catch { throw new OnboardingInputError("Enter a valid website URL beginning with https:// or http://."); }
    }
    return { name, industry, companySize, website, description };
  }
  if (step === 1) {
    const contactName = clean(value.contactName, 200), contactEmail = clean(value.contactEmail, 254).toLowerCase();
    const contactPhone = clean(value.contactPhone, 30), country = clean(value.country, 100), city = clean(value.city, 100), businessAddress = clean(value.businessAddress, 500);
    if (complete && (!contactName || !contactEmail || !contactPhone || !country || !city || !businessAddress)) throw new OnboardingInputError("Complete all required contact fields.");
    if (contactEmail && !emailPattern.test(contactEmail)) throw new OnboardingInputError("Enter a valid business email.");
    if (contactPhone && !phonePattern.test(contactPhone)) throw new OnboardingInputError("Enter a valid phone number.");
    return { contactName, contactEmail, contactPhone, country, city, businessAddress };
  }
  if (step === 2) return {};
  throw new OnboardingInputError("Choose a valid onboarding step.");
}
function map(row: Record<string, unknown>): CompanyOnboarding {
  return {
    name: String(row.name ?? ""), industry: String(row.industry ?? ""), companySize: String(row.company_size ?? ""),
    website: String(row.website ?? ""), description: String(row.description ?? ""),
    contactName: String(row.contact_name ?? ""), contactEmail: String(row.contact_email ?? ""), contactPhone: String(row.contact_phone ?? ""),
    country: String(row.country ?? ""), city: String(row.city ?? ""), businessAddress: String(row.business_address ?? ""),
    step: Number(row.onboarding_step), status: row.onboarding_status === "complete" ? "complete" : "draft",
  };
}
async function owner() {
  const actor = await session();
  if (actor?.role !== "sme" || actor.actor !== "sme") throw new OnboardingAccessError("SME sign-in required.");
  return actor.space;
}
export async function readCompanyOnboarding() {
  const accountId = await owner();
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [row] = await tx`select * from ezra_profiles.companies where owner_account_id=${accountId}`;
    if (!row) throw new OnboardingAccessError("Company profile unavailable.");
    return map(row);
  });
}
export async function saveCompanyOnboarding(step: number, payload: unknown, mode: "save" | "continue" | "navigate" | "complete") {
  const accountId = await owner();
  if (!Number.isInteger(step) || step < 0 || step > 3) throw new OnboardingInputError("Choose a valid onboarding step.");
  return database().begin(async tx => {
    await tx`select set_config('app.sme_account_id',${accountId},true)`;
    const [row] = await tx`select * from ezra_profiles.companies where owner_account_id=${accountId} for update`;
    if (!row) throw new OnboardingAccessError("Company profile unavailable.");
    if (mode === "navigate") {
      const [updated] = await tx`update ezra_profiles.companies set onboarding_step=${step} where owner_account_id=${accountId} returning *`;
      return map(updated);
    }
    if (mode === "complete") {
      const company = map(row);
      validateCompanyStep(0, company);
      validateCompanyStep(1, company);
      const [updated] = await tx`update ezra_profiles.companies set onboarding_step=3,onboarding_status='complete',onboarding_completed_at=now() where owner_account_id=${accountId} returning *`;
      return map(updated);
    }
    if (step === 3) throw new OnboardingInputError("Review your details before completing onboarding.");
    const fields = validateCompanyStep(step, payload, mode === "continue");
    const next = mode === "continue" ? Math.min(step + 1,3) : step;
    if (step === 0) {
      const value = fields as ReturnType<typeof validateCompanyStep> & { name: string; industry: string; companySize: string; website: string; description: string };
      const [updated] = await tx`update ezra_profiles.companies set name=${value.name},industry=${value.industry},company_size=${value.companySize},website=${value.website},description=${value.description},onboarding_step=${next},onboarding_status='draft',onboarding_completed_at=null where owner_account_id=${accountId} returning *`;
      return map(updated);
    }
    if (step === 1) {
      const value = fields as { contactName: string; contactEmail: string; contactPhone: string; country: string; city: string; businessAddress: string };
      const [updated] = await tx`update ezra_profiles.companies set contact_name=${value.contactName},contact_email=${value.contactEmail},contact_phone=${value.contactPhone},country=${value.country},city=${value.city},business_address=${value.businessAddress},onboarding_step=${next},onboarding_status='draft',onboarding_completed_at=null where owner_account_id=${accountId} returning *`;
      return map(updated);
    }
    const [updated] = await tx`update ezra_profiles.companies set onboarding_step=${next} where owner_account_id=${accountId} returning *`;
    return map(updated);
  });
}
