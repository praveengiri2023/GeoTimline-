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
    <main className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="font-serif text-3xl font-semibold">Something went wrong</h1>
        <p className="text-base leading-7 text-ink-muted">
          The map could not be shown. Please try again. If it keeps happening, reload the page.
        </p>
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-md border border-ink px-5 text-sm font-semibold hover:bg-ink hover:text-paper-raised"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
