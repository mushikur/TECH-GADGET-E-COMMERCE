import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const directory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, directory, "");

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(directory, "src"),
      },
    },
    optimizeDeps: {
      include: ["react-hook-form", "zod"],
    },
    server: {
      port: Number(environment.VITE_PORT ?? 5173),
    },
    preview: {
      port: Number(environment.VITE_PREVIEW_PORT ?? 4173),
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "react-vendor",
                test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              },
              {
                name: "data-vendor",
                test: /node_modules[\\/](@tanstack|axios)[\\/]/,
              },
              {
                name: "motion-vendor",
                test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
              },
              {
                name: "ui-vendor",
                test: /node_modules[\\/](@radix-ui|lucide-react|class-variance-authority|clsx|tailwind-merge)[\\/]/,
              },
            ],
          },
        },
      },
    },
  };
});

