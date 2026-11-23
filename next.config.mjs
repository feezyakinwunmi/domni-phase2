/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
  // Belt and braces: even if a private URL leaks, tell crawlers never to index it.
  async headers() {
    // Personal pages: never stored by a CDN, proxy or the browser's back button,
    // so one person's dashboard can't be served to someone else.
    const personal = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
      { key: "Vary", value: "Cookie" },
    ];
    return [
      "/admin",
      "/admin/:path*",
      "/dashboard",
      "/dashboard/:path*",
      "/organizer/:path*",
      "/api/:path*",
      "/tickets/success",
      "/partner/:path*",
      "/login",
      "/signup",
      "/reset-password",
    ].map((source) => ({ source, headers: personal }));
  },
};

export default nextConfig;
