import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { voidmix } from "@voidmix/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
  plugins: [voidmix(), react(), tailwindcss()],
});
