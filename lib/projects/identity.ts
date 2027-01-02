import "server-only";
import { readCompanyProfile } from "@/lib/sme/profile";

export async function projectIdentity() {
  const company = await readCompanyProfile();
  const contact = company.contactName || "SME contact";
  return { contact, company: company.name, initials: contact.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() };
}
