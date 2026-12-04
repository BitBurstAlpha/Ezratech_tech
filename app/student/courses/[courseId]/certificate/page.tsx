import { notFound } from "next/navigation";
import Link from "next/link";
import { ownCertificate } from "@/lib/certificates/session";
import { DashboardShell } from "@/components/student/dashboard/dashboard-shell";
import { DashboardLink } from "@/components/student/dashboard/dashboard-card";
import styles from "../../../dashboard/dashboard.module.css";

export default async function CertificatePage({ params }: PageProps<"/student/courses/[courseId]/certificate">) {
  const { courseId } = await params;
  const certificate = await ownCertificate(courseId);
  if (!certificate) notFound();
  const course = "/student/courses/" + courseId;
  const pdf = course + "/certificate/pdf";
  return <div className={styles.dashboard}><DashboardShell activePath="/student/learning-plan"
    title="Certificate of Completion" subtitle={certificate.title}>
    <section className="space-y-4 rounded-xl border border-dashboard-line bg-white p-4 sm:p-6">
      <nav aria-label="Certificate actions" className="flex flex-wrap items-center gap-4 text-sm font-semibold">
        <a className="rounded-xl bg-primary px-4 py-3 text-white" href={pdf + "?download=1"}>Download PDF</a>
        <DashboardLink href={course}>Back to Course</DashboardLink>
        <Link className="text-primary" href="/student/learning-plan">Back to Learning Plan</Link>
      </nav>
      <object data={pdf + "#toolbar=0&view=Fit"} type="application/pdf" aria-label={"Certificate for " + certificate.name + " — " + certificate.title}
        className="aspect-[297/210] w-full rounded-lg border border-dashboard-line">
        <a href={pdf} className="text-primary underline">Open landscape certificate preview</a>
      </object>
    </section>
  </DashboardShell></div>;
}
