import "dotenv/config";
import { resolve } from "node:path";
import { defineConfig, normalizePath } from "vite";
import { escapePath } from "tinyglobby";
import react from "@vitejs/plugin-react";

// Read the same SQLITE_PATH as the backend, including .env and relative paths.
export function dashboardConfig(databasePath: string) {
  const database = escapePath(normalizePath(resolve(databasePath)));
  return defineConfig({
    root: "dashboard",
    build: { outDir: "../dist", emptyOutDir: true },
    plugins: [react()],
    // Vite's public directory bypasses its filesystem deny list.
    publicDir: false,
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      cors: false,
      fs: {
        allow: [resolve("dashboard"), resolve("node_modules")],
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem,key,p12,pfx,cer,der}",
          ".npmrc",
          ".yarnrc.yml",
          "**/.git/**",
          "*.sqlite*",
          "*.sqlite3*",
          "*.db",
          "*.db-*",
          database,
          `${database}-wal`,
          `${database}-shm`,
          `${database}-journal`,
        ],
      },
      proxy: {
        "^/api(?:/|$)": {
          target: "http://127.0.0.1:3000",
          changeOrigin: false,
        },
      },
    },
  });
}
export default dashboardConfig(
  process.env.SQLITE_PATH ?? "sneaker-search.sqlite",
);
