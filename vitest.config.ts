import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://hexa:hexa@localhost:5432/hexaverse_test",
      DIRECT_URL: process.env.TEST_DATABASE_URL ?? "postgresql://hexa:hexa@localhost:5432/hexaverse_test",
      APP_SECRET: "test-secret-0123456789-abcdefghijklmnop",
      DEMO_MODE: "true",
    },
  },
});
