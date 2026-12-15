/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
await import("./src/env.js");

/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/megillah/topics",
        destination: "/megillah/sections",
        permanent: true,
      },
      {
        source: "/megillah/topics/:path*",
        destination: "/megillah/sections",
        permanent: true,
      },
      {
        source: "/megillah/contributors/hakimian-ella",
        destination: "/megillah/contributors/aziz-ella",
        permanent: true,
      },
      {
        source: "/megillah/contributors/kashi-pamela",
        destination: "/megillah/contributors/kashanian-pamela",
        permanent: true,
      },
      {
        source: "/megillah/contributors/nassimiha-gabriella",
        destination: "/megillah/contributors/ismaili-gabriella",
        permanent: true,
      },
      {
        source: "/megillah/contributors/ismailinow-gabriella",
        destination: "/megillah/contributors/ismaili-gabriella",
        permanent: true,
      },
      {
        source: "/megillah/contributors/karmely-karen",
        destination: "/megillah/contributors/koren-karen",
        permanent: true,
      },
      {
        source: "/megillah/contributors/hakimian-kayla",
        destination: "/megillah/contributors/gorjian-kayla",
        permanent: true,
      },
      {
        source: "/megillah/contributors/carmi-anna",
        destination: "/megillah/contributors/carmili-anna",
        permanent: true,
      },
      {
        source: "/megillah/contributors/dilmanian-xarlotte",
        destination: "/megillah/contributors/kamali-xarlotte",
        permanent: true,
      },
      {
        source: "/megillah/contributors/etessami-caroline",
        destination: "/megillah/contributors/namdar-caroline",
        permanent: true,
      },
      {
        source: "/megillah/contributors/ijadi-sofia",
        destination: "/megillah/contributors/hadjibay-sofia",
        permanent: true,
      },
      {
        source: "/megillah/contributors/levian-lawrence",
        destination: "/megillah/contributors/levian-larry",
        permanent: true,
      },
      {
        source: "/megillah/contributors/hakimi-odelia",
        destination: "/megillah/contributors/namdar-odelia",
        permanent: true,
      },
      {
        source: "/megillah/contributors/zabihi-blanxe",
        destination: "/megillah/contributors/nassim-blanxe",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/news",
        destination: "https://kanissanews.com",
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Wedding banners and megillah covers are the only optimized images, and
    // none of them render wider than a single grid column.
    deviceSizes: [320, 480, 640, 828, 1080, 1200],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        port: "",
        pathname: "**",
      },
    ],
  },
};

export default config;
