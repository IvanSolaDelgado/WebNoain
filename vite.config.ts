import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite"; // <--- 1. IMPORTAMOS ESTO

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  return {
    server: {
      port: 3000,
      host: "0.0.0.0",
    },
    // 2. AÑADIMOS tailwindcss() AQUÍ EN LOS PLUGINS
    plugins: [react(), tailwindcss()],
    define: {
      "process.env.VERCEL_ENV": JSON.stringify(env.VERCEL_ENV || "development"),
      "process.env.API_KEY": JSON.stringify(env.GEMINI_API_KEY),
      "process.env.GEMINI_API_KEY": JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
  };
});
