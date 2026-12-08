import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { listStudents } from "@/lib/admin/students";

export default async function Students({
  searchParams,
}: PageProps<"/admin/students">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 254) : "";
  const status = typeof params.status === "string" ? params.status : "";
  const { ready, summary, rows, page, pages } = await listStudents(
    q,
    status,
    Number(params.page),
  );
  const pageLink = (n: number) =>
    "?" + new URLSearchParams({ q, status, page: String(n) });
  return (
    <AdminShell
      activeItem="Student Management"
      title="Student Management"
      subtitle="Search registered students and manage account access."
    >
      {!ready && <p role="status" className="rounded-lg bg-blue-light p-3">Apply the permanent student deletion migration to enable Delete Account.</p>}
      {params.updated === "1" && (
        <p role="status" className="rounded-lg bg-blue-light p-3">
          Student account permanently deleted.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total students", summary.total],
          ["Active students", summary.active],
          ["Incomplete profiles", summary.incomplete],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-white p-5"
          >
            <p className="text-sm text-muted">{label}</p>
            <strong className="text-3xl">{value}</strong>
          </div>
        ))}
      </div>
      <section className="space-y-5 rounded-xl border border-border bg-white p-5">
        <form className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Name or email
            <input
              className="rounded border border-border p-2"
              name="q"
              defaultValue={q}
              maxLength={254}
              type="search"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Status
            <select
              className="rounded border border-border p-2"
              name="status"
              defaultValue={status}
            >
              <option value="">All students</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="incomplete">Incomplete profile</option>
            </select>
          </label>
          <button className="rounded bg-primary px-4 py-2 text-white">
            Search
          </button>
        </form>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {[
                    "Full name",
                    "Email",
                    "Student ID",
                    "Registered (UTC)",
                    "Profile",
                    "Skills Assessment",
                    "Learning Plan",
                    "Account",
                    "Actions",
                  ].map((h) => (
                    <th className="p-2" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr className="border-t border-border" key={s.id}>
                    {[
                      s.name || "Unavailable",
                      s.email,
                      s.id,
                      s.registered_at?.toISOString().slice(0, 10) ??
                        "Unrecorded",
                      s.onboarded ? "Complete" : "Incomplete",
                      s.assessment_complete === null
                        ? "No record"
                        : s.assessment_complete
                          ? "Complete"
                          : "Incomplete",
                      s.readiness_complete === null
                        ? "No plan"
                        : s.readiness_complete
                          ? "Ready"
                          : "In progress",
                      s.active ? "Active" : "Inactive",
                    ].map((v, i) => (
                      <td key={i} className="p-2">
                        {v}
                      </td>
                    ))}
                    <td className="space-y-2 whitespace-nowrap p-2">
                      <Link
                        className="block text-primary underline"
                        href={"/admin/students/" + s.id}
                      >
                        View Profile
                      </Link>
                      {!ready && (
                        <div><button type="button" disabled className="cursor-not-allowed rounded border border-border px-2 py-1 text-muted">Delete Account</button><p className="mt-1 text-xs text-muted">Migration pending</p></div>
                      )}
                      {ready && (
                        <Link
                          className="block text-red-700 underline"
                          href={"/admin/students/" + s.id + "?delete=1"}
                        >
                          Delete Account
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No students match this search.</p>
        )}
        <nav aria-label="Student pages" className="flex gap-4 text-sm">
          {page > 1 && <Link href={pageLink(page - 1)}>Previous</Link>}Page{" "}
          {page} of {pages}
          {page < pages && <Link href={pageLink(page + 1)}>Next</Link>}
        </nav>
      </section>
    </AdminShell>
  );
}
