import type { NextConfig } from "next";

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Görseller olduğu gibi verilir; resim işleme adresi dışarıya kapalı
  images: { unoptimized: true },
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  // Google'da (Dockerfile) site tek başına çalışan küçük bir paket olarak kurulur
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  // Yalnızca geliştirmede: rozet sol alttaki ses düğmesini örtmesin
  devIndicators: { position: "top-right" },
  // Pakete gömülünce REST üzerinden sayı yazamıyor
  serverExternalPackages: ["@google-cloud/firestore", "google-auth-library"],
};

export default nextConfig;
