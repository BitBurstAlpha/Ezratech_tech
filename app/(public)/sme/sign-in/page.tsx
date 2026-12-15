import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormField } from "@/components/forms/form-field";
import { PackageForm } from "@/components/packages/forms";
import { SMEShell } from "@/components/sme/sme-shell";
import { session } from "@/lib/packages/session";
export const metadata: Metadata = { title: "SME sign in | EzraTech" };
export default async function SMESignInPage() {
  if ((await session())?.actor === "sme") redirect("/sme/dashboard");
  return <SMEShell><main className="min-h-screen bg-section px-5 py-12"><section className="mx-auto max-w-md rounded-xl border border-border bg-white p-6 shadow-[0_3px_20px_rgba(51,52,56,0.04)] sm:p-8"><h1 className="text-2xl font-semibold">Sign in to your SME account</h1><p className="mb-6 mt-2 text-sm text-muted">Access your company onboarding and dashboard.</p><PackageForm action="login-sme" label="Sign in" buttonClassName="w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"><FormField id="email" name="email" label="Work email" type="email" autoComplete="username" required /><FormField id="password" name="password" label="Password" type="password" autoComplete="current-password" required /></PackageForm><p className="mt-5 text-center text-sm text-muted">New to EzraTech? <Link href="/sme/register" className="font-semibold text-primary hover:underline">Create an account</Link></p></section></main></SMEShell>;
}
