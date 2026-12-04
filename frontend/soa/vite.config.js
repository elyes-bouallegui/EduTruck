import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Service matière (doit rester AVANT "/soap")
      "/soap/matiere": {
        target: "http://localhost:3004",
        changeOrigin: true,
      },
      // Service d'authentification
      "/soap": {
        target: "http://localhost:3002",
        changeOrigin: true,
      },
    },
  },
});
