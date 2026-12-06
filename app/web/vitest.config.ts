import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@shared": path.resolve(import.meta.dirname, "../src/lib"), "@": import.meta.dirname },
  },
  test: { include: ["test/**/*.test.ts"], environment: "node" },
});
