import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server access via the IP literal (e.g. http://127.0.0.1:3000) is
  // treated as a cross-origin request by Next.js and blocked by default,
  // which breaks the HMR websocket and hydration in the browser.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
