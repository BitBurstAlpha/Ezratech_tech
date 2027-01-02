"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div role="alert" className="mx-auto max-w-3xl p-8"><h1 className="text-xl font-semibold">Projects could not be loaded</h1><p className="mt-2 text-sm text-muted">Please try again in a moment.</p><button type="button" onClick={reset} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Try again</button></div>;
}
