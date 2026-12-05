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
      // Service notes (AJOUTÉ : sans cette règle, /soap/notes partait vers le port 3002)
      "/soap/notes": {
        target: "http://localhost:3005",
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
