export type TranscriptionStatus = "waiting" | "processing" | "done" | "error";

export type AudioItem = {
  id: string;
  filePath: string;
  fileName: string;
  extension: string;
  status: TranscriptionStatus;
  processingLabel?: string;
  transcript: string;
  errorMessage?: string;
};

export type QueueItemPayload = {
  id: string;
  filePath: string;
  fileName: string;
};

export type TranscriptionQuality = "fast" | "balanced" | "high";

export type TranscriptionOptions = {
  quality: TranscriptionQuality;
};

export type TranscriptionRequest = {
  item: QueueItemPayload;
  options: TranscriptionOptions;
};

export type TranscriptionResult =
  | {
      ok: true;
      transcript: string;
    }
  | {
      ok: false;
      errorMessage: string;
    };
