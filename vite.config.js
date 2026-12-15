import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  base: mode === "frappe" ? "/assets/esafe_reports/viewer/" : "/",
  build:
    mode === "frappe"
      ? {
          outDir: "esafe_reports/public/viewer",
          manifest: true,
          emptyOutDir: true,
        }
      : {},
}));
