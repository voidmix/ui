import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { voidmix } from "@voidmix/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [voidmix(), react(), tailwindcss()],
});
