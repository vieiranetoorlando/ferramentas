import fs from "node:fs/promises";
import path from "node:path";

import { app, BrowserWindow, dialog, ipcMain } from "electron";

import type {
  QueueItemPayload,
  TranscriptionRequest,
  TranscriptionResult
} from "@utilidades/audio-transcriber/contracts";
import { getDisplayName, isAcceptedAudioFile } from "@utilidades/audio-transcriber/node/files";

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 980,
    minWidth: 1100,
    minHeight: 760,
    backgroundColor: "#efe9de",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env["ELECTRON_RENDERER_URL"]) {
    void window.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    void window.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(() => {
  ipcMain.handle("audio-transcriber:select-files", async (): Promise<{
    canceled: boolean;
    files: QueueItemPayload[];
    rejectedFiles: string[];
  }> => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile", "multiSelections"],
      filters: [
        {
          name: "Audios",
          extensions: ["ogg", "opus", "mp3", "wav", "m4a"]
        }
      ]
    });

    if (result.canceled) {
      return {
        canceled: true,
        files: [],
        rejectedFiles: []
      };
    }

    const accepted = result.filePaths.filter(isAcceptedAudioFile);
    const rejectedFiles = result.filePaths.filter(
      (filePath: string) => !isAcceptedAudioFile(filePath)
    );

    return {
      canceled: false,
      rejectedFiles,
      files: accepted.map((filePath: string) => ({
        id: `${path.basename(filePath)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        filePath,
        fileName: getDisplayName(filePath)
      }))
    };
  });

  ipcMain.handle(
    "audio-transcriber:transcribe-file",
    async (_event: unknown, request: TranscriptionRequest): Promise<TranscriptionResult> => {
      try {
        if (!isAcceptedAudioFile(request.item.filePath)) {
          return {
            ok: false,
            errorMessage: "Formato nao suportado para transcricao."
          };
        }

        const { transcribeAudioFile } = await import("@utilidades/audio-transcriber/node/transcribe");
        const transcript = await transcribeAudioFile(request.item.filePath, request.options);

        return {
          ok: true,
          transcript
        };
      } catch (error) {
        return {
          ok: false,
          errorMessage:
            error instanceof Error && error.message
              ? error.message
              : "Falha ao processar o audio."
        };
      }
    }
  );

  ipcMain.handle(
    "audio-transcriber:warmup",
    async (_event: unknown, request: { quality: "fast" | "balanced" | "high" }) => {
      try {
        const { warmupTranscriptionBackend } = await import("@utilidades/audio-transcriber/node/transcribe");
        await warmupTranscriptionBackend({ quality: request.quality });
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          errorMessage:
            error instanceof Error && error.message
              ? error.message
              : "Falha ao preparar o motor de transcricao."
        };
      }
    }
  );

  ipcMain.handle(
    "audio-transcriber:export-text",
    async (_event: unknown, request: { fileName: string; transcript: string }) => {
      try {
        const defaultPath = path.join(
          app.getPath("documents"),
          `${path.parse(request.fileName).name}.txt`
        );

        const result = await dialog.showSaveDialog({
          defaultPath,
          filters: [{ name: "Texto", extensions: ["txt"] }]
        });

        if (result.canceled || !result.filePath) {
          return { ok: false, canceled: true };
        }

        await fs.writeFile(result.filePath, request.transcript, "utf-8");

        return { ok: true, canceled: false, filePath: result.filePath };
      } catch (error) {
        return {
          ok: false,
          canceled: false,
          errorMessage:
            error instanceof Error && error.message
              ? error.message
              : "Falha ao exportar a transcricao."
        };
      }
    }
  );

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
