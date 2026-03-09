"use strict";
const electron = require("electron");
const api = {
  audioTranscriber: {
    selectFiles: () => electron.ipcRenderer.invoke("audio-transcriber:select-files"),
    warmup: (quality) => electron.ipcRenderer.invoke("audio-transcriber:warmup", { quality }),
    exportText: (fileName, transcript) => electron.ipcRenderer.invoke("audio-transcriber:export-text", { fileName, transcript }),
    transcribeFile: (item, options) => electron.ipcRenderer.invoke("audio-transcriber:transcribe-file", { item, options })
  }
};
electron.contextBridge.exposeInMainWorld("utilidades", api);
