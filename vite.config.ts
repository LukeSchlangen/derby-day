import { DevToolsVite } from "@effect/ui-devtools/node"
import { defineConfig } from "vite"

export default defineConfig(({ command }) => ({
  plugins: command === "serve" ? [DevToolsVite.plugin()] : [],
  build: {
    outDir: "build",
    assetsDir: "static",
    sourcemap: false,
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "firebase", test: /node_modules[\\/](?:@)?firebase/ },
            { name: "effect", test: /node_modules[\\/]effect/ }
          ]
        }
      }
    }
  }
}))
