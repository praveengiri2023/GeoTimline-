'use client';

import dynamic from 'next/dynamic';
import type { LeafletMapInnerProps } from './LeafletMapInner';

function MapLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full w-full flex-col items-center justify-center gap-6 bg-[#0b0f19]"
    >
      <div className="geo-radar">
        <div className="geo-radar-sweep" />
        <div className="geo-radar-ping" />
        <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_3px_rgba(34,211,238,0.8)]" />
      </div>
      <p className="animate-pulse text-sm font-medium tracking-widest text-cyan-300/80">
        Initializing Satellite Map Layer...
      </p>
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
