import Link from "next/link";
import Image from "next/image";
import { FormField } from "@/components/forms/form-field";
import { PackageForm } from "@/components/packages/forms";
import { Icon } from "@/components/landing/icon";

const benefitItems = [
  ["Structured project scoping", "Prepare clear project briefs for students."],
  ["Student candidates", "Review relevant skills and demonstrated experience."],
  ["Dedicated SME workspace", "Track project work and communicate in one place."],
] as const;

export function SMERegistration() {
  return <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
    <section className="space-y-6">
      <div><span className="inline-flex rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary">For SMEs</span>
        <h1 className="mt-4 text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">Connect your business with emerging talent</h1>
        <p className="mt-3 max-w-prose text-base leading-7 text-muted">Create your company account to prepare projects, review suitable candidates and collaborate with students.</p></div>
      <div className="relative h-64 overflow-hidden rounded-xl border border-border sm:h-72"><Image src="/images/sme-registration-team.jpg" alt="Team of business professionals" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-center" /></div>
      <ul className="space-y-4">{benefitItems.map(([title, description]) => <li key={title} className="flex gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-light text-primary"><Icon name="project" className="h-5 w-5" /></span><span><strong className="block text-sm font-semibold">{title}</strong><span className="text-sm leading-6 text-muted">{description}</span></span></li>)}</ul>
    </section>
    <section className="rounded-xl border border-border bg-white p-6 shadow-[0_3px_20px_rgba(51,52,56,0.04)] sm:p-8" aria-labelledby="sme-registration-title">
      <h2 id="sme-registration-title" className="text-2xl font-semibold tracking-tight">Create your SME account</h2>
      <p className="mb-6 mt-2 text-sm leading-6 text-muted">Use your business contact details to get started.</p>
      <PackageForm action="register-sme" label="Create Account" buttonClassName="w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
        <FormField id="sme-full-name" name="fullName" label="Contact person's full name" autoComplete="name" required maxLength={200} />
        <FormField id="sme-company" name="companyName" label="Company name" autoComplete="organization" required maxLength={200} />
        <FormField id="sme-email" name="email" label="Work email address" type="email" autoComplete="email" required maxLength={254} />
        <div className="grid gap-4 sm:grid-cols-2"><FormField id="sme-password" name="password" label="Password" type="password" autoComplete="new-password" required minLength={8} maxLength={256} /><FormField id="sme-confirm-password" name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" required minLength={8} maxLength={256} /></div>
        <p className="text-xs text-muted">Use at least 8 characters.</p>
        <label className="flex items-start gap-3 text-sm leading-6"><input name="terms" value="on" type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-primary" /><span>I accept the EzraTech terms and privacy notice.</span></label>
      </PackageForm>
      <p className="mt-5 text-center text-sm text-muted">Already registered? <Link href="/sme/sign-in" className="font-semibold text-primary hover:underline">Sign in</Link></p>
    </section>
  </div>;
}
