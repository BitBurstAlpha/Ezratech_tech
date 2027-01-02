export default function Loading() {
  return <div role="status" className="mx-auto max-w-6xl space-y-5 p-6"><div className="h-10 w-64 animate-pulse rounded bg-section" /><div className="h-24 animate-pulse rounded-xl bg-section" /><div className="grid gap-5 lg:grid-cols-2"><div className="h-64 animate-pulse rounded-xl bg-section" /><div className="h-64 animate-pulse rounded-xl bg-section" /></div><span className="sr-only">Loading projects…</span></div>;
}
