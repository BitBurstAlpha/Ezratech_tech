import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/landing/brand";
import { Icon } from "@/components/landing/icon";
import { RegistrationForm } from "@/components/student/registration-form";

export const metadata: Metadata = {
  title: "Create your student account | EzraTech",
  description: "Start building your EzraTech skills profile and prepare for real project opportunities.",
};

const benefits = [
  { icon: "✓", title: "Practical skills assessment", description: "Demonstrate your coding, UX, or data capability to receive a personalised learning plan." },
  { icon: "▣", title: "Real-world SME placements", description: "Get matched to scoped 4-to-8 week industry projects with UK digital companies." },
  { icon: "★", title: "Portfolio & mentor feedback", description: "Work directly with company leads in the EzraTech workspace and earn verified references." },
];

export default function StudentRegistrationPage() {
  return <div className="flex min-h-screen flex-col bg-section text-ink">
    <header className="border-b border-border bg-white px-5 py-4 sm:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <Brand />
        <nav aria-label="Registration navigation" className="flex items-center gap-3 sm:gap-5">
          <Link href="/get-started" className="hidden items-center gap-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:inline-flex"><Icon name="arrow" className="h-4 w-4 rotate-180" />Back to role selection</Link>
          <Link href="/student/sign-in" className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-blue-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Log in</Link>
        </nav>
      </div>
    </header>
    <main className="w-full flex-1 px-5 py-8 sm:px-8 lg:py-12">
      <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <section aria-labelledby="registration-intro" className="flex flex-col gap-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-light px-3 py-1 text-xs font-semibold text-primary"><Icon name="student" className="h-4 w-4" />STUDENT REGISTRATION<span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" /></span>
            <h1 id="registration-intro" className="max-w-xl text-balance text-[28px] font-semibold leading-tight tracking-tight text-dashboard-ink sm:text-[32px]">Build Learn and Start your career with UK SME Projects</h1>
            <p className="max-w-prose text-base leading-6 text-dashboard-muted">Start building your skills profile and prepare for real project opportunities with vetted small and medium-sized businesses.</p>
          </div>
          <figure className="relative h-64 overflow-hidden rounded-xl border border-border bg-white shadow-sm sm:h-72">
            <Image src="/images/students-registration.jpg" alt="University students and a teacher collaborating around a digital tablet" fill sizes="(min-width: 1024px) 544px, (min-width: 640px) 90vw, 100vw" className="object-cover object-center" priority />
          </figure>
          <ul className="space-y-4 pt-1">
            {benefits.map((benefit) => <li key={benefit.title} className="flex items-start gap-3">
              <span aria-hidden="true" className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-light text-xl font-semibold text-primary">{benefit.icon}</span>
              <div><h2 className="text-base font-semibold text-dashboard-ink">{benefit.title}</h2><p className="mt-0.5 text-sm leading-6 text-muted">{benefit.description}</p></div>
            </li>)}
          </ul>
        </section>
        <section aria-labelledby="registration-title" className="rounded-xl border border-border bg-white p-6 shadow-[0_3px_20px_rgba(51,52,56,0.04)] sm:p-8">
          <div className="mb-6 border-b border-border pb-4">
            <h2 id="registration-title" className="text-2xl font-semibold tracking-tight text-dashboard-ink">Create your student account</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Join EzraTech to unlock skills assessments and SME projects.</p>
          </div>
          <RegistrationForm />
          <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/student/sign-in" className="font-semibold text-primary hover:underline">Log in</Link></p>
        </section>
      </div>
    </main>
    <footer className="border-t border-border bg-white px-5 py-5 text-xs text-muted sm:px-8"><div className="mx-auto max-w-6xl">© 2026 EzraTech Ltd · Registered in England & Wales</div></footer>
  </div>;
}
