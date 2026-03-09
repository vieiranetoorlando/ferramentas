import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

import type { TranscriptionQuality } from "../../contracts";

type WorkerResponse =
  | {
      id: string;
      ok: true;
      transcript: string;
    }
  | {
      id: string;
      ok: false;
      error: string;
    };

type PendingRequest = {
  resolve: (value: string) => void;
  reject: (reason?: unknown) => void;
};

let workerProcess: ChildProcessWithoutNullStreams | null = null;
let requestCounter = 0;
const pendingRequests = new Map<string, PendingRequest>();

function getWorkspaceRootCandidates() {
  return [
    process.cwd(),
    path.resolve(__dirname, "../../../../"),
    path.resolve(__dirname, "../../../../../")
  ];
}

function resolveExistingPath(relativePath: string) {
  for (const root of getWorkspaceRootCandidates()) {
    const absolutePath = path.resolve(root, relativePath);

    if (fs.existsSync(absolutePath)) {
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

function cleanupPendingRequests(errorMessage: string) {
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

  workerProcess = spawn(pythonExecutable, [workerScriptPath], {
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

    let response: WorkerResponse;

    try {
      response = JSON.parse(line) as WorkerResponse;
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
    const message =
      stderrBuffer.trim() ||
      "O backend Python de transcricao foi encerrado. Rode `npm run setup:transcriber` se necessario.";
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

export async function transcribeWithPythonWorker(
  audioPath: string,
  quality: TranscriptionQuality
) {
  const worker = ensureWorkerProcess();
  const requestId = `req-${Date.now()}-${requestCounter++}`;

  const resultPromise = new Promise<string>((resolve, reject) => {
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

export async function warmupPythonWorker(quality: TranscriptionQuality) {
  const worker = ensureWorkerProcess();
  const requestId = `req-${Date.now()}-${requestCounter++}`;

  const resultPromise = new Promise<void>((resolve, reject) => {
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
