import path from "node:path";

import { AUDIO_EXTENSIONS } from "@utilidades/shared";

const acceptedExtensions = new Set<string>(AUDIO_EXTENSIONS);

export function getAudioExtension(filePath: string) {
  return path.extname(filePath).toLowerCase();
}

export function isAcceptedAudioFile(filePath: string) {
  return acceptedExtensions.has(getAudioExtension(filePath));
}

export function getDisplayName(filePath: string) {
  return path.basename(filePath);
}
