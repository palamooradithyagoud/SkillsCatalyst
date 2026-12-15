import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

function getApiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.origin;
    }
  } catch {
    return "";
  }
  return "";
}

const apiOrigin = getApiOrigin();
const connectSrcList = [
  "'self'",
  ...(apiOrigin ? [apiOrigin] : []),
  ...(!isProd ? ["http://localhost:*", "http://127.0.0.1:*"] : []),
  "https://*.supabase.co",
  "wss://*.supabase.co",
  "https://api.skillscatalyst.in",
  "https://*.skillscatalyst.in",
  "https://*.up.railway.app",
  "https://accounts.google.com",
  "https://*.mux.com",
  "https://*.litix.io",
].join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${!isProd ? " 'unsafe-eval'" : ""} https://www.gstatic.com https://accounts.google.com https://*.mux.com https://www.youtube.com https://www.youtube-nocookie.com https://s.ytimg.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https://stream.mux.com https://*.mux.com",
  `connect-src ${connectSrcList}`,
  "frame-src 'self' https://accounts.google.com https://www.youtube.com https://www.youtube-nocookie.com https://mercury-uat.phonepe.com https://*.phonepe.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://mercury-uat.phonepe.com https://*.phonepe.com https://accounts.google.com",
].join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  output: "standalone",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@radix-ui/react-label",
      "@radix-ui/react-slot",
      "@radix-ui/react-switch",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [
      {
        pathname: "/**",
      },
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "i9.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "yt3.ggpht.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "*.supabase.in",
      },
      {
        protocol: "https",
        hostname: "skillscatalyst.in",
      },
      {
        protocol: "https",
        hostname: "*.skillscatalyst.in",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/courses",
        destination: "/roadmaps",
        permanent: false,
      },
      {
        source: "/courses/:path*",
        destination: "/roadmaps",
        permanent: false,
      },
      {
        source: "/privacy",
        destination: "/privacy-policy",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/terms-conditions",
        permanent: true,
      },
      {
        source: "/cookies",
        destination: "/cookie-policy",
        permanent: true,
      },
      {
        source: "/resume-review",
        destination: "/career/resume-review",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
