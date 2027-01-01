import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    clearMocks: true,
    include: ["src/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
    exclude: ["e2e-tests/**", "node_modules/**", "dist/**", "build/**"],
    setupFiles: ["./src/test/setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
