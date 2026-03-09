/// <reference types="vite/client" />

import type {
  QueueItemPayload,
  TranscriptionResult
} from "@utilidades/audio-transcriber/contracts";
import type { TranscriptionOptions } from "@utilidades/audio-transcriber/contracts";

declare global {
  interface Window {
    utilidades: {
      audioTranscriber: {
        selectFiles: () => Promise<{
          canceled: boolean;
          files: QueueItemPayload[];
          rejectedFiles: string[];
        }>;
        warmup: (quality: "fast" | "balanced" | "high") => Promise<{
          ok: boolean;
          errorMessage?: string;
        }>;
        exportText: (fileName: string, transcript: string) => Promise<{
          ok: boolean;
          canceled: boolean;
          filePath?: string;
          errorMessage?: string;
        }>;
        transcribeFile: (
          item: QueueItemPayload,
          options: TranscriptionOptions
        ) => Promise<TranscriptionResult>;
      };
    };
  }
}

export {};
