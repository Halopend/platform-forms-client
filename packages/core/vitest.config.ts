import { defineConfig } from "vitest/config";

export default defineConfig({
  // A submodule beside this package, not installed: resolve it as the app's tsconfig does.
  resolve: { alias: { "@gcforms/finance": new URL("../finance/src/index.ts", import.meta.url).pathname } },
  test: {
    globals: true,
    environment: "node",
    coverage: {
      reporter: ["text", "json", "html"],
    },
    include: ["src/**/*.test.{ts,tsx,js}", "**/*.test.{ts,tsx,js}"],
  },
});
