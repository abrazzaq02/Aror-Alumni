import type { NextConfig } from "next";

/**
 * Accept the variable names used by Supabase's dashboard and by the Vercel
 * Supabase integration, and expose them to the browser under one name.
 * (Only PUBLIC values are mapped here — never a secret / service_role key.)
 */
const pick = (...names: string[]) =>
  names.map((n) => process.env[n]?.trim().replace(/^["']|["']$/g, "")).find((v) => v) ?? "";

const supabaseUrl = pick("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL").replace(/\/+$/, "");
const supabaseAnonKey = pick(
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
);
let supabaseHost: URL | null = null;
try {
  supabaseHost = supabaseUrl ? new URL(supabaseUrl) : null;
} catch {
  // invalid URL: reported on the /setup page instead of failing the build
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey,
  },
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: supabaseHost.protocol.replace(":", "") as "http" | "https",
            hostname: supabaseHost.hostname,
            port: supabaseHost.port,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
