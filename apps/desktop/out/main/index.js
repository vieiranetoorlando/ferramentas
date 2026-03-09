"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const electron = require("electron");
const AUDIO_EXTENSIONS = [".ogg", ".opus", ".mp3", ".wav", ".m4a"];
const acceptedExtensions = new Set(AUDIO_EXTENSIONS);
function getAudioExtension(filePath) {
  return path.extname(filePath).toLowerCase();
}
function isAcceptedAudioFile(filePath) {
  return acceptedExtensions.has(getAudioExtension(filePath));
}
function getDisplayName(filePath) {
  return path.basename(filePath);
}
function createWindow() {
  const window = new electron.BrowserWindow({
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
electron.app.whenReady().then(() => {
  electron.ipcMain.handle("audio-transcriber:select-files", async () => {
    const result = await electron.dialog.showOpenDialog({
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
      (filePath) => !isAcceptedAudioFile(filePath)
    );
    return {
      canceled: false,
      rejectedFiles,
      files: accepted.map((filePath) => ({
        id: `${path.basename(filePath)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        filePath,
        fileName: getDisplayName(filePath)
      }))
    };
  });
  electron.ipcMain.handle(
    "audio-transcriber:transcribe-file",
    async (_event, request) => {
      try {
        if (!isAcceptedAudioFile(request.item.filePath)) {
          return {
            ok: false,
            errorMessage: "Formato nao suportado para transcricao."
          };
        }
        const { transcribeAudioFile } = await Promise.resolve().then(() => require("./service-DmhZ9Q5-.js"));
        const transcript = await transcribeAudioFile(request.item.filePath, request.options);
        return {
          ok: true,
          transcript
        };
      } catch (error) {
        return {
          ok: false,
          errorMessage: error instanceof Error && error.message ? error.message : "Falha ao processar o audio."
        };
      }
    }
  );
  electron.ipcMain.handle(
    "audio-transcriber:warmup",
    async (_event, request) => {
      try {
        const { warmupTranscriptionBackend } = await Promise.resolve().then(() => require("./service-DmhZ9Q5-.js"));
        await warmupTranscriptionBackend({ quality: request.quality });
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          errorMessage: error instanceof Error && error.message ? error.message : "Falha ao preparar o motor de transcricao."
        };
      }
    }
  );
  electron.ipcMain.handle(
    "audio-transcriber:export-text",
    async (_event, request) => {
      try {
        const defaultPath = path.join(
          electron.app.getPath("documents"),
          `${path.parse(request.fileName).name}.txt`
        );
        const result = await electron.dialog.showSaveDialog({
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
          errorMessage: error instanceof Error && error.message ? error.message : "Falha ao exportar a transcricao."
        };
      }
    }
  );
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
