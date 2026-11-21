import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="text-sm text-slate-300">There is no page at this address.</p>
        <Link
          href="/"
          className="inline-block rounded-md border border-slate-500 px-4 py-2 text-sm font-medium hover:bg-slate-800"
        >
          Back to the map
        </Link>
      </div>
    </main>
  );
}
