'use client';

/**
 * Last-resort boundary: replaces the root layout when the layout itself fails,
 * so it carries its own <html> and <body> and only inline styles.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#0f172a',
          color: '#f1f5f9',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 20, marginBottom: 12 }}>GeoTimeline could not load</h1>
          <p style={{ fontSize: 14, color: '#cbd5e1', marginBottom: 20 }}>
            Something went wrong while starting the page. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              font: 'inherit',
              fontSize: 14,
              padding: '8px 16px',
              borderRadius: 6,
              border: '1px solid #64748b',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
