import { defineConfig } from "vite";

export default defineConfig({
  base: "/mimi-picture-book/",
  publicDir: "public",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
  },
});
