'use client';

import dynamic from 'next/dynamic';
import type { LeafletMapInnerProps } from './LeafletMapInner';

function MapLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full items-center justify-center bg-paper-sunk"
    >
      <p className="font-serif text-lg italic text-ink-muted">Loading the map…</p>
    </div>
  );
}

/**
 * Leaflet touches `window` at import time, so it must never run on the server.
 * ssr: false is only permitted inside a Client Component, hence "use client".
 */
const LeafletMapInner = dynamic(() => import('./LeafletMapInner'), {
  ssr: false,
  loading: () => <MapLoadingSkeleton />,
});

export type WorldMapProps = LeafletMapInnerProps;

export default function WorldMap(props: WorldMapProps) {
  return (
    <div className="h-full w-full">
      <LeafletMapInner {...props} />
    </div>
  );
}
