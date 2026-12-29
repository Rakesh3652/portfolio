import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Forward API calls to the local FastAPI server, or to API_TARGET (e.g. the live site) when set.
    proxy: {
      "/api": { target: process.env.API_TARGET ?? "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
});