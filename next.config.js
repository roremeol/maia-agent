module.exports = {
  eslint: {
    dirs: ["src"],
  },
  outputFileTracingIncludes: {},
  images: {
    remotePatterns: [],
  },
  experimental: {
    //https://www.chakra-ui.com/docs/get-started/frameworks/next-app#optimize-bundle
    optimizePackageImports: ["@chakra-ui/react", "react-icons/io5"],
  },
  // Workaround: https://github.com/vercel/next.js/issues/51478#issuecomment-2095745187
  pageExtensions: ["public.js", "workaround.js"],
  rewrites() {
    return [];
  },
  headers() {
    // Security Headers based on: https://nextjs.org/docs/advanced-features/security-headers
    // TODO: implement "Content-Security-Policy" section
    const securityHeaders = [
      {
        key: "X-DNS-Prefetch-Control",
        value: "on",
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      {
        key: "X-XSS-Protection",
        value: "1; mode=block",
      },
      {
        key: "X-Frame-Options",
        value: "SAMEORIGIN",
      },
      {
        key: "Permissions-Policy",
        // The label workflow uses the device camera, while other sensitive APIs stay blocked.
        value: "camera=(self), microphone=(), geolocation=()",
      },
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "Referrer-Policy",
        value: "origin-when-cross-origin",
      },
    ];

    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },

      // ENABLES CORS
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Credentials", value: "true" },
          // { key: "Access-Control-Allow-Origin", value: "*" },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET,OPTIONS,PATCH,DELETE,POST,PUT",
          },
          {
            key: "Access-Control-Allow-Headers",
            value:
              "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version",
          },
        ],
      },
    ];
  },
};
