import type { Metadata } from "next";
import { SMEShell } from "@/components/sme/sme-shell";
import { SMERegistration } from "@/components/sme/sme-registration";
export const metadata: Metadata = { title: "Create your SME account | EzraTech" };
export default function SMERegistrationPage() { return <SMEShell><main className="min-h-screen bg-section px-5 py-10 sm:px-8 lg:py-12"><div className="mx-auto max-w-6xl"><SMERegistration /></div></main></SMEShell>; }
