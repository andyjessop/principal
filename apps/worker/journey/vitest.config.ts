import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { include: ["journey/*.test.ts"], testTimeout: 90000 },
});
