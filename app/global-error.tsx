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
          fontFamily: 'Georgia, serif',
          background: '#f5f1e8',
          color: '#1c1915',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, marginBottom: 12 }}>GeoTimeline could not load</h1>
          <p style={{ fontSize: 14, color: '#4d463c', fontFamily: 'system-ui, sans-serif', marginBottom: 20 }}>
            Something went wrong while starting the page. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              font: 'inherit',
              fontSize: 14,
              padding: '10px 20px', fontFamily: 'system-ui, sans-serif', fontWeight: 600,
              borderRadius: 6,
              border: '1px solid #1c1915',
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
