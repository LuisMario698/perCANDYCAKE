import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  // app/ es la raíz para poder importar la lógica compartida con el Worker (../src/lib).
  turbopack: { root: path.join(import.meta.dirname, "..") },
};

export default nextConfig;
