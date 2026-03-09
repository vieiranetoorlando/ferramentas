import type { TranscriptionOptions } from "../../contracts";
import { normalizeAudioToWav } from "./audio-normalizer";
import { transcribeNormalizedAudio, warmupTranscriptionBackend } from "./engine";

function toFriendlyErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    const lowerMessage = error.message.toLowerCase();

    if (
      lowerMessage.includes("fetch") ||
      lowerMessage.includes("network") ||
      lowerMessage.includes("download")
    ) {
      return "Nao foi possivel baixar o modelo de transcricao. Conecte a internet na primeira execucao e tente novamente.";
    }

    return error.message;
  }

  return "Nao foi possivel transcrever este arquivo.";
}

export async function transcribeAudioFile(filePath: string, options: TranscriptionOptions) {
  const normalized = await normalizeAudioToWav(filePath);

  try {
    const transcript = await transcribeNormalizedAudio(normalized.outputPath, options);
    return transcript;
  } catch (error) {
    throw new Error(toFriendlyErrorMessage(error));
  } finally {
    await normalized.cleanup();
  }
}

export { warmupTranscriptionBackend };
