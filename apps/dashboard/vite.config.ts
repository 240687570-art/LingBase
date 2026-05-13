import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@lingbase/sdk-js": path.resolve(__dirname, "../../packages/sdk-js/src/index.ts"),
      "@lingbase/shared": path.resolve(__dirname, "../../packages/shared/src/index.ts")
    }
  },
  server: {
    port: 4301,
    host: "0.0.0.0"
  }
});
