import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { DeleteStudent } from "@/components/admin/delete-student";
import { studentDetails } from "@/lib/admin/students";
import { fullDemoDeletionEnabled } from "@/lib/admin/demo-deletion";
import { studentPracticeSummary } from "@/lib/certificates/store";
import { tabs, fields } from "@/lib/student-profile/model";

export default async function Student({
  params,
  searchParams,
}: PageProps<"/admin/students/[id]">) {
  const { id } = await params;
  const result = await studentDetails(id);
  if (!result) notFound();
  const { student: s, profile, courses, plan, payments } = result;
  const practice = await studentPracticeSummary(s.id + "/student");
  const summary =
    [
      profile ? "1 profile" : "0 profiles",
      plan ? "1 assessment and learning plan" : "0 learning plans",
      courses.length + " assigned courses",
      courses.filter((c) => c.status).length + " progress records",
      plan?.interest_submitted ? "project interest submitted" : "no recorded project interest",
      payments.orders + " orders",
      payments.purchases + " purchases",
      payments.entitlements + " entitlements",
      practice.receipts + " practice receipts",
      practice.certificates.length + " certificates",
    ].join(", ") + ".";
  const card = "space-y-3 rounded-xl border border-border bg-white p-5";
  return (
    <AdminShell
      activeItem="Student Management"
      title={s.name || "Student profile"}
      subtitle={s.email}
    >
      <Link href="/admin/students" className="text-primary underline">
        Back to Student Management
      </Link>
      <section className={card}>
        <h2 className="font-semibold">Registration</h2>
        <p className="break-all">Student ID · {s.id}</p>
        <p>
          Registered ·{" "}
          {s.registered_at?.toISOString().slice(0, 10) ?? "Date unrecorded"}
        </p>
        <p>Account · {s.active ? "Active" : "Inactive"}</p>
        <p>Profile · {s.onboarded ? "Complete" : "Incomplete"}</p>
      </section>
      {profile && (
        <section className={card}>
          <h2 className="font-semibold">Profile information</h2>
          {tabs.map((tab) => {
            const values =
              profile.sections[tab]?.flatMap((row) =>
                fields[tab].filter((k) => row[k]).map((k) => [k, row[k]]),
              ) ?? [];
            return (
              values.length > 0 && (
                <div key={tab}>
                  <h3 className="font-medium">{tab}</h3>
                  <dl>
                    {values.map(([k, v], i) => (
                      <div className="break-words text-sm" key={i}>
                        <dt className="inline text-muted">{k} · </dt>
                        <dd className="inline">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )
            );
          })}
        </section>
      )}
      <section className={card}>
        <h2 className="font-semibold">Assessment and learning</h2>
        {plan ? (
          <>
            <p>
              Skills Assessment ·{" "}
              {s.assessment_complete ? "Complete" : "Incomplete"}
            </p>
            {plan.review && (
              <p>Human review · {plan.review.replaceAll("_", " ")}</p>
            )}
            {plan.reassessment && (
              <p>Reassessment · {plan.reassessment.replaceAll("_", " ")}</p>
            )}
            <p>
              Learning Plan · {s.readiness_complete ? "Ready" : "In progress"}
            </p>
            <p>
              Project interest ·{" "}
              {plan.interest_submitted ? "Submitted" : "Not submitted"}
            </p>
          </>
        ) : (
          <p>No learning plan recorded.</p>
        )}
        <h3 className="font-medium">Assigned courses</h3>
        {courses.length ? (
          courses.map((c) => (
            <p key={c.id}>
              {c.title} · {c.status ?? "Not started"}
            </p>
          ))
        ) : (
          <p>No courses assigned.</p>
        )}
      </section>
      <section className={card}>
        <h2 className="font-semibold">Earned certificates</h2>
        {practice.certificates.length ? (
          practice.certificates.map((c) => (
            <p key={c.reference}>
              {c.title} · {c.reference} · {c.issuedAt.slice(0, 10)}
            </p>
          ))
        ) : (
          <p>No certificates recorded on this server.</p>
        )}
      </section>
      {!result.ready && (
        <div><button type="button" disabled className="cursor-not-allowed rounded border border-border px-2 py-1 text-muted">Delete Account</button><p className="mt-1 text-xs text-muted">Migration pending</p></div>
      )}
      {result.ready && (
        <DeleteStudent
          id={s.id}
          name={s.name || "Name unavailable"}
          email={s.email}
          summary={summary}
          fullDemoDeletion={fullDemoDeletionEnabled()}
          initialOpen={(await searchParams).delete === "1"}
        />
      )}
    </AdminShell>
  );
}
