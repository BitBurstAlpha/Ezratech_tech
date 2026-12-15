import { NextResponse } from "next/server";
import { readCompanyProfile, updateCompanyProfile } from "@/lib/sme/profile";
import { OnboardingAccessError, OnboardingInputError } from "@/lib/sme/onboarding";
import { companyProfileCompletion } from "@/lib/sme/profile-completion";
const error = (message: string, status: number) => NextResponse.json({ message }, { status });
export async function GET() {
  try { const company = await readCompanyProfile(); return NextResponse.json({ company, completion: companyProfileCompletion(company) }); }
  catch (cause) { if (cause instanceof OnboardingAccessError) return error(cause.message,403); return error("Company profile is temporarily unavailable.",503); }
}
export async function POST(request: Request) {
  if (!process.env.DEMO_APP_ORIGIN || request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN) return error("Open the configured site to continue.",403);
  try {
    const company = await updateCompanyProfile(await request.json());
    return NextResponse.json({ company, completion: companyProfileCompletion(company) });
  } catch (cause) {
    if (cause instanceof OnboardingInputError || cause instanceof SyntaxError) return error(cause instanceof SyntaxError ? "Check the submitted information." : cause.message,400);
    if (cause instanceof OnboardingAccessError) return error(cause.message,403);
    return error("Company profile is temporarily unavailable.",503);
  }
}
