import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { actors, localStudentAvailable, session } from "@/lib/packages/session";
import { safeCourseReturn } from "@/lib/learning/course-session";
import { PackageForm } from "@/components/packages/forms";

export default async function Page({ searchParams }: PageProps<"/student/sign-in">) {
  const destination = safeCourseReturn((await searchParams).returnTo);
  const current = await session();
  if (current?.role === "student") redirect(destination);
  const assessment = destination === "/student/assessment";
  const offlineAssessment = assessment && !process.env.DATABASE_URL;
  const local = !offlineAssessment && !current && localStudentAvailable((await headers()).get("host"));
  return <main className="mx-auto my-12 max-w-md space-y-5 rounded-2xl border border-dashboard-line bg-white p-6">
    <h1 className="text-2xl font-bold">Student sign-in</h1>
    <p className="text-sm text-dashboard-muted">{assessment ? "Sign in to save your Skills Assessment to your student account." : "Sign in to continue your student journey."}</p>
    <PackageForm action="login-student" label="Sign in" destination={destination}>
      <label>Email address<input name="email" required autoComplete="username" type="email" className="mt-1 block w-full rounded-lg border p-2" /></label>
      <label>Password<input name="password" required autoComplete="current-password" type="password" className="mt-1 block w-full rounded-lg border p-2" /></label>
    </PackageForm>
    <Link href="/student/register" className="text-sm font-semibold text-primary">Create a student account</Link>
    <details className="space-y-4"><summary className="cursor-pointer text-sm font-semibold">Demo student sign-in</summary>
    {local && <PackageForm action="local-student" label="Continue as Alex Morgan (local test)" destination={destination} />}
    <PackageForm action="session" label="Sign in and continue" destination={destination}>
      <input type="hidden" name="mode" value={offlineAssessment ? "learning-fixture" : "resume"} />
      <label>Student identity<select name="actor" className="mt-1 block w-full rounded-lg border p-2">
        {Object.entries(actors).filter(([,actor]) => actor.role === "student").map(([id, actor]) => <option key={id} value={id}>{actor.name}</option>)}
      </select></label>
      <label>Presenter key<input type="password" name="key" required className="mt-1 block w-full rounded-lg border p-2" /></label>
    </PackageForm>
    </details>
  </main>;
}
