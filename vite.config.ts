import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import path from "path";

const isCapacitorBuild =
  process.env.npm_lifecycle_event === "build:capacitor" ||
  process.env.CAPACITOR_BUILD === "true";

export default defineConfig({
  base: isCapacitorBuild ? "./" : "/",
  optimizeDeps: {
    include: ["lucide-react", "react-icons", "framer-motion"],
  },
  plugins: [
    react(),
    // Native local files can start loading with the HTML. Keep the tiny
    // error-handling bootstrap in charge of evaluation and leave routes lazy.
    isCapacitorBuild && {
      name: "native-entry-preload",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(_html, { bundle }) {
          if (!bundle) return;
          const entry = Object.values(bundle).find(chunk =>
            chunk.type === "chunk" && chunk.facadeModuleId?.endsWith("/src/appEntry.tsx")
          );
          if (!entry) return;
          const files = new Set<string>();
          function visit(file: string) {
            const chunk = bundle?.[file];
            if (!chunk || chunk.type !== "chunk" || files.has(file) || chunk.isEntry) return;
            files.add(file);
            chunk.imports.forEach(visit);
          }
          visit(entry.fileName);
          const hints = Array.from(files, file => ({
            tag: "link",
            attrs: { rel: "modulepreload", href: "./" + file, crossorigin: "" },
            injectTo: "head" as const,
          }));
          // A failed WebKit module fetch can survive reload. Remap the
          // single local URL before module discovery so lazy routes and the
          // bootstrap all import the same fresh instance on an explicit retry.
          const entryPath = JSON.stringify("./" + entry.fileName);
          return [{
            tag: "script",
            injectTo: "head-prepend" as const,
            children: `(() => {
              const path = ${entryPath};
              const key = "soulcodex.retryEntry";
              try {
                const retry = sessionStorage.getItem(key) === path;
                sessionStorage.removeItem(key);
                if (retry && HTMLScriptElement.supports?.("importmap")) {
                  const map = document.createElement("script");
                  map.type = "importmap";
                  map.textContent = JSON.stringify({ imports: { [path]: path + "?retry=" + Date.now() } });
                  document.head.appendChild(map);
                }
              } catch { /* Continue with a normal load if storage is unavailable. */ }
              document.addEventListener("click", event => {
                if (document.documentElement.dataset.soulcodexModule !== "failed" ||
                    event.target?.id !== "soulcodex-boot-retry") return;
                try { sessionStorage.setItem(key, path); } catch { /* Normal reload. */ }
              }, true);
            })();`,
          }, ...hints];
        },
      },
    },
    ...(!isCapacitorBuild ? [runtimeErrorOverlay()] : []),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@soulcodex/core": path.resolve(import.meta.dirname, "packages", "core"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    target: "es2020",
    cssCodeSplit: false,
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/wouter/")
          ) {
            return "vendor-react";
          }
          if (
            id.includes("/framer-motion/") ||
            id.includes("/lucide-react/")
          ) {
            return "vendor-ui";
          }
          if (id.includes("/@tanstack/react-query/")) {
            return "vendor-data";
          }
          if (
            id.includes("/recharts/") ||
            id.includes("/victory-vendor/") ||
            id.includes("/d3-")
          ) {
            return "vendor-charts";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
