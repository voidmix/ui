import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defaultClientConditions } from "vite";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { conditions: ["source", ...defaultClientConditions] },
  plugins: [react(), tailwindcss()],
});
