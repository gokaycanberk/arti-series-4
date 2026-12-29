import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Google'da (Dockerfile) site tek başına çalışan küçük bir paket olarak kurulur
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  // Yalnızca geliştirmede: rozet sol alttaki ses düğmesini örtmesin
  devIndicators: { position: "top-right" },
  // Pakete gömülünce REST üzerinden sayı yazamıyor
  serverExternalPackages: ["@google-cloud/firestore", "google-auth-library"],
};

export default nextConfig;
