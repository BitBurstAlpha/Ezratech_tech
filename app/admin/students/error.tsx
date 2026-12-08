"use client";
export default function StudentError({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-4 p-8">
      <h2 role="alert">Student records could not be loaded.</h2>
      <button className="text-primary underline" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
