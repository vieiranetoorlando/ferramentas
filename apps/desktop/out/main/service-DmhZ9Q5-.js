"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegPath = require("ffmpeg-static");
const node_child_process = require("node:child_process");
const fs$1 = require("node:fs");
const readline = require("node:readline");
ffmpeg.setFfmpegPath(ffmpegPath ?? "ffmpeg");
async function normalizeAudioToWav(inputPath) {
  const outputPath = path.join(
    os.tmpdir(),
    `utilidades-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`
  );
  await new Promise((resolve, reject) => {
    ffmpeg(inputPath).noVideo().audioChannels(1).audioFrequency(16e3).format("wav").on("end", () => resolve()).on("error", reject).save(outputPath);
  });
  return {
    outputPath,
    async cleanup() {
      await fs.rm(outputPath, { force: true });
    }
  };
}
const correctionRules = [
  { pattern: /\bwhats\b/gi, replacement: "WhatsApp" },
  { pattern: /\bzap\b/gi, replacement: "WhatsApp" },
  { pattern: /\bpix\b/gi, replacement: "Pix" },
  { pattern: /\bcnpj\b/gi, replacement: "CNPJ" },
  { pattern: /\bcpf\b/gi, replacement: "CPF" },
  { pattern: /\bmei\b/gi, replacement: "MEI" },
  { pattern: /\btranferencia\b/gi, replacement: "transferencia" },
  { pattern: /\btrasferencia\b/gi, replacement: "transferencia" },
  { pattern: /\bsald\b/gi, replacement: "saldo" },
  { pattern: /\bsal\b(?=\s+(da|de|do|na|no|em|pra|para|disponivel|atual|conta)\b)/gi, replacement: "saldo" }
];
function applyDomainCorrections(text) {
  return correctionRules.reduce(
    (currentText, rule) => currentText.replace(rule.pattern, rule.replacement),
    text
  );
}
let workerProcess = null;
let requestCounter = 0;
const pendingRequests = /* @__PURE__ */ new Map();
function getWorkspaceRootCandidates() {
  return [
    process.cwd(),
    path.resolve(__dirname, "../../../../"),
    path.resolve(__dirname, "../../../../../")
  ];
}
function resolveExistingPath(relativePath) {
  for (const root of getWorkspaceRootCandidates()) {
    const absolutePath = path.resolve(root, relativePath);
    if (fs$1.existsSync(absolutePath)) {
      return absolutePath;
    }
  }
  return null;
}
function getPythonExecutable() {
  return resolveExistingPath("tools/audio-transcriber/.venv/Scripts/python.exe");
}
function getWorkerScriptPath() {
  return resolveExistingPath("tools/audio-transcriber/python/worker.py");
}
function cleanupPendingRequests(errorMessage) {
  for (const pending of pendingRequests.values()) {
    pending.reject(new Error(errorMessage));
  }
  pendingRequests.clear();
}
function ensureWorkerProcess() {
  if (workerProcess) {
    return workerProcess;
  }
  const pythonExecutable = getPythonExecutable();
  const workerScriptPath = getWorkerScriptPath();
  if (!pythonExecutable || !workerScriptPath) {
    throw new Error(
      "Nao encontrei o backend Python da transcricao. Rode `npm run setup:transcriber` na raiz do projeto."
    );
  }
  workerProcess = node_child_process.spawn(pythonExecutable, [workerScriptPath], {
    cwd: path.dirname(workerScriptPath),
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true
  });
  const stdoutReader = readline.createInterface({
    input: workerProcess.stdout
  });
  stdoutReader.on("line", (line) => {
    if (!line.trim()) {
      return;
    }
    let response;
    try {
      response = JSON.parse(line);
    } catch {
      cleanupPendingRequests("O backend de transcricao retornou uma resposta invalida.");
      return;
    }
    const pending = pendingRequests.get(response.id);
    if (!pending) {
      return;
    }
    pendingRequests.delete(response.id);
    if (response.ok) {
      pending.resolve(response.transcript);
      return;
    }
    pending.reject(new Error(response.error));
  });
  let stderrBuffer = "";
  workerProcess.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
  });
  workerProcess.on("exit", () => {
    const message = stderrBuffer.trim() || "O backend Python de transcricao foi encerrado. Rode `npm run setup:transcriber` se necessario.";
    cleanupPendingRequests(message);
    workerProcess = null;
  });
  workerProcess.on("error", () => {
    cleanupPendingRequests(
      "Nao consegui iniciar o backend Python de transcricao. Rode `npm run setup:transcriber`."
    );
    workerProcess = null;
  });
  return workerProcess;
}
async function transcribeWithPythonWorker(audioPath, quality) {
  const worker = ensureWorkerProcess();
  const requestId = `req-${Date.now()}-${requestCounter++}`;
  const resultPromise = new Promise((resolve, reject) => {
    pendingRequests.set(requestId, { resolve, reject });
  });
  worker.stdin.write(
    JSON.stringify({
      id: requestId,
      audioPath,
      quality
    }) + "\n"
  );
  return resultPromise;
}
async function warmupPythonWorker(quality) {
  const worker = ensureWorkerProcess();
  const requestId = `req-${Date.now()}-${requestCounter++}`;
  const resultPromise = new Promise((resolve, reject) => {
    pendingRequests.set(requestId, {
      resolve: () => resolve(),
      reject
    });
  });
  worker.stdin.write(
    JSON.stringify({
      id: requestId,
      type: "warmup",
      quality
    }) + "\n"
  );
  return resultPromise;
}
function removeAdjacentWordRepetitions(words) {
  const cleaned = [];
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
function normalizeSpacing(text) {
  return text.replace(/\s+([,.!?;:])/g, "$1").replace(/([,.!?;:])(?=\S)/g, "$1 ").replace(/\s+/g, " ").trim();
}
function cleanupTranscript(text) {
  const normalizedText = normalizeSpacing(text);
  const words = normalizedText.split(" ").filter(Boolean);
  if (words.length === 0) {
    return "";
  }
  return normalizeSpacing(applyDomainCorrections(removeAdjacentWordRepetitions(words).join(" ")));
}
async function transcribeNormalizedAudio(normalizedPath, options) {
  const transcript = await transcribeWithPythonWorker(normalizedPath, options.quality);
  const cleanedTranscript = cleanupTranscript(transcript);
  if (!cleanedTranscript) {
    throw new Error(
      "Nao consegui extrair fala util deste audio. Vou precisar ajustar o motor ou revisar este arquivo."
    );
  }
  return cleanedTranscript;
}
async function warmupTranscriptionBackend(options) {
  await warmupPythonWorker(options.quality);
}
function toFriendlyErrorMessage(error) {
  if (error instanceof Error && error.message) {
    const lowerMessage = error.message.toLowerCase();
    if (lowerMessage.includes("fetch") || lowerMessage.includes("network") || lowerMessage.includes("download")) {
      return "Nao foi possivel baixar o modelo de transcricao. Conecte a internet na primeira execucao e tente novamente.";
    }
    return error.message;
  }
  return "Nao foi possivel transcrever este arquivo.";
}
async function transcribeAudioFile(filePath, options) {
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
exports.transcribeAudioFile = transcribeAudioFile;
exports.warmupTranscriptionBackend = warmupTranscriptionBackend;
