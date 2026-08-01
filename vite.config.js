import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// IMPORTANT: `base` must exactly match your GitHub repo name,
// since GitHub Pages serves project sites at
// https://<username>.github.io/<repo-name>/
// If you name your repo something other than "showapp", update the line below to match.
export default defineConfig({
  plugins: [react()],
  base: "/showapp/",
});
