import { fileURLToPath } from 'node:url';

// Third-party hosts the browser talks to. Keep this list exact: never widen it to "*".
const TILE_HOSTS = ['https://server.arcgisonline.com', 'https://tile.openstreetmap.org'];
const WIKIPEDIA_API = 'https://en.wikipedia.org';
// Wikipedia thumbnails are served from thumb.wikimedia.org; older responses use upload.
// Keep in sync with lib/safeUrls.ts.
const WIKIMEDIA_IMAGES = 'https://thumb.wikimedia.org https://upload.wikimedia.org';

const isDev = process.env.NODE_ENV !== 'production';

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js inlines small bootstrap scripts; nonces would need dynamic rendering
  // for every page. React Refresh needs 'unsafe-eval' in development only.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  // Leaflet and Framer Motion set inline styles.
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${WIKIMEDIA_IMAGES} ${TILE_HOSTS.join(' ')}`,
  `connect-src 'self' ${WIKIPEDIA_API} ${TILE_HOSTS.join(' ')}${isDev ? ' ws: wss:' : ''}`,
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  ...(isDev
    ? []
    : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the project root so a package-lock.json in a parent folder is never picked up.
  outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
  poweredByHeader: false,
  // sql.js (SQLite as WebAssembly) is loaded from node_modules at runtime.
  serverExternalPackages: ['sql.js'],
  // Ship the database file and the WebAssembly binary with the API route (Vercel).
  outputFileTracingIncludes: {
    '/api/events': ['./db/geotimeline.db', './node_modules/sql.js/dist/sql-wasm.wasm'],
  },
  // Security headers live here (not in vercel.json) so they apply on any host.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
