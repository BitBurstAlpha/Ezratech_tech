import Link from "next/link";

export default function MissingCourse() {
  return <main className="mx-auto max-w-xl space-y-4 px-5 py-16">
    <h1 className="text-2xl font-bold">Course not found</h1>
    <p>Select a course from your Learning Plan to preview checkout.</p>
    <Link className="font-semibold text-dashboard-blue underline" href="/student/learning-plan">Back to Learning Plan</Link>
  </main>;
}
