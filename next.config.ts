import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pakete gömülünce REST üzerinden sayı yazamıyor
  serverExternalPackages: ["@google-cloud/firestore", "google-auth-library"],
};

export default nextConfig;
