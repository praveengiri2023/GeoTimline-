import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="font-serif text-3xl font-semibold">Page not found</h1>
        <p className="text-base leading-7 text-ink-muted">There is no page at this address.</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-md border border-ink px-5 text-sm font-semibold hover:bg-ink hover:text-paper-raised"
        >
          Back to the map
        </Link>
      </div>
    </main>
  );
}
