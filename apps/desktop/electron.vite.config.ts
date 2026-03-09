import { resolve } from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const rootDir = resolve(__dirname, "../..");

export default defineConfig({
  main: {
    plugins: [
      externalizeDepsPlugin({
        exclude: ["@utilidades/shared", "@utilidades/audio-transcriber"]
      })
    ],
    resolve: {
      alias: {
        "@utilidades/shared": resolve(rootDir, "packages/shared/src/index.ts"),
        "@utilidades/audio-transcriber/contracts": resolve(
          rootDir,
          "tools/audio-transcriber/src/contracts.ts"
        ),
        "@utilidades/audio-transcriber/node/files": resolve(
          rootDir,
          "tools/audio-transcriber/src/node/files.ts"
        ),
        "@utilidades/audio-transcriber/node/transcribe": resolve(
          rootDir,
          "tools/audio-transcriber/src/node/transcription/service.ts"
        )
      }
    }
  },
  preload: {
    plugins: [
      externalizeDepsPlugin({
        exclude: ["@utilidades/shared", "@utilidades/audio-transcriber"]
      })
    ],
    resolve: {
      alias: {
        "@utilidades/shared": resolve(rootDir, "packages/shared/src/index.ts"),
        "@utilidades/audio-transcriber/contracts": resolve(
          rootDir,
          "tools/audio-transcriber/src/contracts.ts"
        )
      }
    }
  },
  renderer: {
    plugins: [react()],
    resolve: {
      alias: {
        "@utilidades/shared": resolve(rootDir, "packages/shared/src/index.ts"),
        "@utilidades/audio-transcriber/contracts": resolve(
          rootDir,
          "tools/audio-transcriber/src/contracts.ts"
        ),
        "@utilidades/audio-transcriber/renderer": resolve(
          rootDir,
          "tools/audio-transcriber/src/renderer/index.ts"
        )
      }
    }
  }
});
