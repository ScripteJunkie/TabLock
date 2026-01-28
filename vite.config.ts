import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import fs from "fs";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: "copy-manifest",
      generateBundle() {
        const manifestPath = resolve(__dirname, "manifest.json");
        const manifest = fs.readFileSync(manifestPath, "utf-8");
        this.emitFile({
          type: "asset",
          fileName: "manifest.json",
          source: manifest,
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "src/pages/popup/popup.html"),
        options: resolve(__dirname, "src/pages/options/options.html"),
        blocked: resolve(__dirname, "src/pages/blocked/blocked.html"),
        background: resolve(__dirname, "src/background/index.ts"),
        "snooze-bar": resolve(__dirname, "src/content/snooze-bar.ts"),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          // Keep background and content scripts as separate files at root
          if (
            chunkInfo.name === "background" ||
            chunkInfo.name === "snooze-bar"
          ) {
            return "[name].js";
          }
          return "[name].js";
        },
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name || "";
          // Keep CSS files at root
          if (info.endsWith(".css")) {
            return "[name][extname]";
          }
          // Keep HTML files at root
          if (info.endsWith(".html")) {
            return "[name][extname]";
          }
          return "assets/[name][extname]";
        },
      },
    },
    // Minify and drop console/debugger only in production
    minify: mode === "production" ? "esbuild" : false,
    esbuild:
      mode === "production" ? { drop: ["console", "debugger"] } : undefined,
    // Generate source maps in non-production
    sourcemap: mode !== "production",
    // Clear the output directory
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
}));
