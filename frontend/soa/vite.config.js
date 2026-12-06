import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/soap/matiere": {
        target: "http://localhost:3004",
        changeOrigin: true,
      },
      // Service notes
      "/soap/notes": {
        target: "http://localhost:3005",
        changeOrigin: true,
      },
      // Service étudiants
      "/soap/etudiants": {
        target: "http://localhost:3001",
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
