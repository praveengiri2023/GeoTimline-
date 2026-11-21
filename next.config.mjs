/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // sql.js (SQLite as WebAssembly) is loaded from node_modules at runtime.
  serverExternalPackages: ['sql.js'],
  // Ship the database file and the WebAssembly binary with the API route (Vercel).
  outputFileTracingIncludes: {
    '/api/events': ['./db/geotimeline.db', './node_modules/sql.js/dist/sql-wasm.wasm'],
  },
};

export default nextConfig;
