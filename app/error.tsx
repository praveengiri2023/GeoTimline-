'use client';

import { useEffect } from 'react';

/** Error boundary for the page: a plain message and a retry, never internal details. */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Shown in the browser console only; the digest links it to the server log.
    console.error('[GeoTimeline] page error', error.digest ?? '');
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-slate-300">
          The map could not be shown. Please try again. If it keeps happening, reload the page.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-slate-500 px-4 py-2 text-sm font-medium hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
