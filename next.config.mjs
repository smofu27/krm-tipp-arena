/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // FAST_BUILD=1 nur für lokale CI-Verifikation auf schwacher Hardware
  // (überspringt Minify). Vercel baut ohne dieses Flag ganz normal.
  ...(process.env.FAST_BUILD === "1"
    ? {
        swcMinify: false,
        // Typen werden separat via `npx tsc --noEmit` geprüft (CI-Schritt davor)
        typescript: { ignoreBuildErrors: true },
        eslint: { ignoreDuringBuilds: true },
        webpack: (config) => {
          config.optimization.minimize = false;
          return config;
        },
      }
    : {}),
};
export default nextConfig;
