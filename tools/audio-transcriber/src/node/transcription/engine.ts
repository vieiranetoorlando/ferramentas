import type { TranscriptionOptions } from "../../contracts";
import { applyDomainCorrections } from "./domain-corrections";
import { transcribeWithPythonWorker, warmupPythonWorker } from "./python-worker";

function removeAdjacentWordRepetitions(words: string[]) {
  const cleaned: string[] = [];

  for (const word of words) {
    cleaned.push(word);

    const maxWindow = Math.min(12, Math.floor(cleaned.length / 2));

    for (let size = maxWindow; size >= 3; size -= 1) {
      const left = cleaned.slice(cleaned.length - size * 2, cleaned.length - size);
      const right = cleaned.slice(cleaned.length - size);

      if (left.length === size && left.join(" ") === right.join(" ")) {
        cleaned.splice(cleaned.length - size, size);
        break;
      }
    }
  }

  return cleaned;
}

function normalizeSpacing(text: string) {
  return text
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,.!?;:])(?=\S)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanupTranscript(text: string) {
  const normalizedText = normalizeSpacing(text);
  const words = normalizedText.split(" ").filter(Boolean);

  if (words.length === 0) {
    return "";
  }

  return normalizeSpacing(applyDomainCorrections(removeAdjacentWordRepetitions(words).join(" ")));
}

export async function transcribeNormalizedAudio(
  normalizedPath: string,
  options: TranscriptionOptions
) {
  const transcript = await transcribeWithPythonWorker(normalizedPath, options.quality);
  const cleanedTranscript = cleanupTranscript(transcript);

  if (!cleanedTranscript) {
    throw new Error(
      "Nao consegui extrair fala util deste audio. Vou precisar ajustar o motor ou revisar este arquivo."
    );
  }

  return cleanedTranscript;
}

export async function warmupTranscriptionBackend(options: TranscriptionOptions) {
  await warmupPythonWorker(options.quality);
}
