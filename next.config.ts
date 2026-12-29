import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Yalnızca geliştirmede: rozet sol alttaki ses düğmesini örtmesin
  devIndicators: { position: "top-right" },
  // Pakete gömülünce REST üzerinden sayı yazamıyor
  serverExternalPackages: ["@google-cloud/firestore", "google-auth-library"],
};

export default nextConfig;
