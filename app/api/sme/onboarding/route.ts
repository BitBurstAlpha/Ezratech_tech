import { NextResponse } from "next/server";
import { readCompanyOnboarding, saveCompanyOnboarding, OnboardingAccessError, OnboardingInputError } from "@/lib/sme/onboarding";
const error = (message: string, status: number) => NextResponse.json({ message }, { status });
export async function GET() {
  try { return NextResponse.json({ company: await readCompanyOnboarding() }); }
  catch (cause) {
    if (cause instanceof OnboardingAccessError) return error(cause.message,403);
    return error("Company onboarding is temporarily unavailable.",503);
  }
}
export async function POST(request: Request) {
  if (!process.env.DEMO_APP_ORIGIN || request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN) return error("Open the configured site to continue.",403);
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new OnboardingInputError("Check the submitted information.");
    const value = body as Record<string,unknown>;
    if (!Number.isInteger(value.step) || !["save","continue","navigate","complete"].includes(String(value.mode))) throw new OnboardingInputError("Choose a valid onboarding action.");
    const company = await saveCompanyOnboarding(value.step as number, value.fields, value.mode as "save" | "continue" | "navigate" | "complete");
    return NextResponse.json({ company });
  } catch (cause) {
    if (cause instanceof OnboardingInputError) return error(cause.message,400);
    if (cause instanceof OnboardingAccessError) return error(cause.message,403);
    if (cause instanceof SyntaxError) return error("Check the submitted information.",400);
    return error("Company onboarding is temporarily unavailable.",503);
  }
}
