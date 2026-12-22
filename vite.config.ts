import { devtools } from "@tanstack/devtools-vite"
import { defineConfig, lazyPlugins } from "vite-plus"

import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import { varlockVitePlugin } from "@varlock/vite-integration"

import tailwindcss from "@tailwindcss/vite"
import viteReact from "@vitejs/plugin-react"
import { nitro } from "nitro/vite"

import { SECURITY_HEADERS } from "./src/lib/security-headers"

const config = defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    semi: false,
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(() => [
    varlockVitePlugin(),
    devtools(),
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      routeRules: { "/**": { headers: SECURITY_HEADERS } },
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ]),
  server: {
    port: 3330,
    strictPort: true,
  },
})

export default config
