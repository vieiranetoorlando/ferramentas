import { contextBridge, ipcRenderer } from "electron";

import type {
  QueueItemPayload,
  TranscriptionResult
} from "@utilidades/audio-transcriber/contracts";
import type { TranscriptionOptions } from "@utilidades/audio-transcriber/contracts";

type FileSelectionResponse = {
  canceled: boolean;
  files: QueueItemPayload[];
  rejectedFiles: string[];
};

const api = {
  audioTranscriber: {
    selectFiles: () =>
      ipcRenderer.invoke("audio-transcriber:select-files") as Promise<FileSelectionResponse>,
    warmup: (quality: "fast" | "balanced" | "high") =>
      ipcRenderer.invoke("audio-transcriber:warmup", { quality }) as Promise<{
        ok: boolean;
        errorMessage?: string;
      }>,
    exportText: (fileName: string, transcript: string) =>
      ipcRenderer.invoke("audio-transcriber:export-text", { fileName, transcript }) as Promise<{
        ok: boolean;
        canceled: boolean;
        filePath?: string;
        errorMessage?: string;
      }>,
    transcribeFile: (item: QueueItemPayload, options: TranscriptionOptions) =>
      ipcRenderer.invoke("audio-transcriber:transcribe-file", { item, options }) as Promise<TranscriptionResult>
  }
};

contextBridge.exposeInMainWorld("utilidades", api);
