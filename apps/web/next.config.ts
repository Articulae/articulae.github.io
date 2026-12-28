import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// Next prints the machine's LAN URL on startup. Its dev WebSocket must
// accept that same hostname before the browser can hydrate the controls.
function developmentHosts() {
  const local = Object.values(networkInterfaces()).flatMap(items =>
    (items ?? []).filter(({family,address}) => family === 'IPv4' &&
      /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(address)
    ).map(item => item.address)
  )
  const extra = (process.env.ARTICULA_DEV_HOSTS ?? '').split(',').map(v=>v.trim()).filter(v=>/^[\w.-]+$/.test(v))
  return [...new Set([...local, ...extra])]
}
const config: NextConfig = {
  allowedDevOrigins: process.env.NODE_ENV==='development' ? developmentHosts() : [],
  transpilePackages: ["@articula/phonetics","@articula/speech"],
  serverExternalPackages: ["microsoft-cognitiveservices-speech-sdk"],
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 3 },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        {key:"Permissions-Policy",value:"camera=(), microphone=(self), geolocation=()"},
        {key:"Referrer-Policy",value:"no-referrer"},
        {key:"X-Content-Type-Options",value:"nosniff"},
        {key:"X-Frame-Options",value:"SAMEORIGIN"}
      ]
    }];
  }
};
export default config;
