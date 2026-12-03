import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { actors, localStudentAvailable, session } from "@/lib/packages/session";
import { safeCourseReturn } from "@/lib/learning/course-session";
import { PackageForm } from "@/components/packages/forms";

export default async function Page({ searchParams }: PageProps<"/student/sign-in">) {
  const destination = safeCourseReturn((await searchParams).returnTo);
  const current = await session();
  if (current?.role === "student") redirect(destination);
  const local = !current && localStudentAvailable((await headers()).get("host"));
  return <main className="mx-auto my-12 max-w-md space-y-5 rounded-2xl border border-dashboard-line bg-white p-6">
    <h1 className="text-2xl font-bold">Student sign-in</h1>
    <p className="text-sm text-dashboard-muted">Sign in with your student demo identity to continue your course.</p>
    {local && <PackageForm action="local-student" label="Continue as Alex Morgan (local test)" destination={destination} />}
    <PackageForm action="session" label="Sign in and continue" destination={destination}>
      <input type="hidden" name="mode" value="resume" />
      <label>Student identity<select name="actor" className="mt-1 block w-full rounded-lg border p-2">
        {Object.entries(actors).filter(([,actor]) => actor.role === "student").map(([id, actor]) => <option key={id} value={id}>{actor.name}</option>)}
      </select></label>
      <label>Presenter key<input type="password" name="key" required className="mt-1 block w-full rounded-lg border p-2" /></label>
    </PackageForm>
  </main>;
}
