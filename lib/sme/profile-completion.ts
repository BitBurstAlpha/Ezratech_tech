import type { CompanyOnboarding } from "./onboarding";

export const requiredCompanyFields = [
  "name", "industry", "companySize", "description", "contactName",
  "contactEmail", "contactPhone", "country", "city", "businessAddress",
] as const;

export function companyProfileCompletion(company: CompanyOnboarding) {
  const missing = requiredCompanyFields.filter(key => !company[key].trim());
  return { complete: missing.length === 0, completed: requiredCompanyFields.length - missing.length, total: requiredCompanyFields.length, missing };
}
