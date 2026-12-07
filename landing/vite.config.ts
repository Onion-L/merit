// The site's build: TanStack Start on Vite, styled with Tailwind. The port is fixed on purpose: a dev server that
// quietly moves to another port is a dev server that is not the one being looked at.
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 4321, strictPort: true },
  plugins: [tailwindcss(), tanstackStart(), viteReact()],
});
