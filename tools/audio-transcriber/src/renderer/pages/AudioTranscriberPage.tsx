import type { ToolViewProps } from "@utilidades/shared";
import { useEffect, useState } from "react";

import type {
  AudioItem,
  QueueItemPayload,
  TranscriptionQuality,
  TranscriptionResult
} from "../../contracts";
import { DropZone } from "../components/DropZone";
import { TranscriptionCard } from "../components/TranscriptionCard";

type HistoryEntry = {
  id: string;
  fileName: string;
  transcript: string;
  createdAt: string;
};

const HISTORY_STORAGE_KEY = "utilidades.audio-transcriber.history";

function createAudioItem(payload: QueueItemPayload): AudioItem {
  const extensionStart = payload.fileName.lastIndexOf(".");

  return {
    id: payload.id,
    filePath: payload.filePath,
    fileName: payload.fileName,
    extension: extensionStart >= 0 ? payload.fileName.slice(extensionStart).toLowerCase() : "",
    status: "waiting",
    transcript: ""
  };
}

function updateItem(
  items: AudioItem[],
  itemId: string,
  updater: (item: AudioItem) => AudioItem
) {
  return items.map((item) => (item.id === itemId ? updater(item) : item));
}

function loadHistory() {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);

    if (!raw) {
      return [] as HistoryEntry[];
    }

    const parsed = JSON.parse(raw) as HistoryEntry[];

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as HistoryEntry[];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 12)));
}

export function AudioTranscriberPage(_props: ToolViewProps) {
  const [items, setItems] = useState<AudioItem[]>([]);
  const [message, setMessage] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [quality, setQuality] = useState<TranscriptionQuality>("fast");
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());

  useEffect(() => {
    let cancelled = false;

    void window.utilidades.audioTranscriber.warmup(quality).then((result) => {
      if (cancelled || result.ok) {
        return;
      }

      setMessage(result.errorMessage ?? "Nao consegui preparar o motor de transcricao.");
    });

    return () => {
      cancelled = true;
    };
  }, [quality]);

  async function handleSelectFiles() {
    const result = await window.utilidades.audioTranscriber.selectFiles();

    if (result.canceled) {
      return;
    }

    setMessage(
      result.rejectedFiles.length > 0
        ? `Alguns arquivos foram ignorados por formato invalido: ${result.rejectedFiles.join(", ")}`
        : ""
    );
    setItems(result.files.map(createAudioItem));
  }

  async function handleStart() {
    if (items.length === 0 || isProcessing) {
      return;
    }

    setIsProcessing(true);
    setMessage("Preparando audio e transcrevendo...");

    for (const currentItem of items) {
      setItems((previousItems) =>
        updateItem(previousItems, currentItem.id, (item) => ({
          ...item,
          status: "processing",
          processingLabel: "Preparando audio...",
          errorMessage: undefined
        }))
      );

      setMessage(`Transcrevendo ${currentItem.fileName}...`);

      setItems((previousItems) =>
        updateItem(previousItems, currentItem.id, (item) => ({
          ...item,
          processingLabel: "Rodando motor de transcricao..."
        }))
      );

      const result: TranscriptionResult =
        await window.utilidades.audioTranscriber.transcribeFile(currentItem, {
          quality
        });

      setItems((previousItems) =>
        updateItem(previousItems, currentItem.id, (item) => ({
          ...item,
          status: result.ok ? "done" : "error",
          processingLabel: result.ok ? undefined : item.processingLabel,
          transcript: result.ok ? result.transcript : "",
          errorMessage: result.ok ? undefined : result.errorMessage
        }))
      );

      if (result.ok) {
        setHistory((previousHistory) => {
          const nextHistory = [
            {
              id: currentItem.id,
              fileName: currentItem.fileName,
              transcript: result.transcript,
              createdAt: new Date().toISOString()
            },
            ...previousHistory
          ];
          saveHistory(nextHistory);
          return nextHistory.slice(0, 12);
        });
      }
    }

    setMessage("Fila concluida.");
    setIsProcessing(false);
  }

  async function handleCopy(item: AudioItem) {
    if (!item.transcript) {
      return;
    }

    await navigator.clipboard.writeText(item.transcript);
  }

  async function handleExport(item: AudioItem) {
    if (!item.transcript) {
      return;
    }

    const result = await window.utilidades.audioTranscriber.exportText(item.fileName, item.transcript);

    if (result.canceled) {
      return;
    }

    setMessage(
      result.ok
        ? `Transcricao exportada para ${result.filePath}`
        : result.errorMessage ?? "Falha ao exportar a transcricao."
    );
  }

  async function handleCopyAll() {
    const completed = items
      .filter((item) => item.transcript)
      .map((item) => `${item.fileName}\n${item.transcript}`)
      .join("\n\n");

    if (!completed) {
      return;
    }

    await navigator.clipboard.writeText(completed);
    setMessage("Todas as transcricoes concluidas foram copiadas.");
  }

  return (
    <section className="tool-shell">
      <header className="tool-shell__header">
        <div>
          <p className="eyebrow">Ferramenta 01</p>
          <h1>Transcritor de audio</h1>
          <p className="lead">
            Selecione audios locais, processe em fila e copie cada transcricao com facilidade.
          </p>
        </div>

        <div className="tool-shell__header-actions">
          <DropZone disabled={isProcessing} onSelectFiles={handleSelectFiles} />
          <div className="transcription-options">
            <label className="field-block">
              <span>Qualidade</span>
              <select
                value={quality}
                onChange={(event) => setQuality(event.target.value as TranscriptionQuality)}
                disabled={isProcessing}
              >
                <option value="fast">Rapida</option>
                <option value="balanced">Equilibrada</option>
                <option value="high">Maxima</option>
              </select>
              <small>
                `Rapida` usa o menor modelo. `Equilibrada` melhora a leitura. `Maxima` usa o
                modelo mais pesado e pode demorar bem mais.
              </small>
            </label>
          </div>
          <button
            type="button"
            className="primary-button"
            onClick={handleStart}
            disabled={items.length === 0 || isProcessing}
          >
            {isProcessing ? "Processando..." : "Iniciar transcricao"}
          </button>
        </div>
      </header>

      {message ? <p className="info-banner">{message}</p> : null}

      <div className="queue-summary">
        <span>{items.length} arquivo(s) selecionado(s)</span>
        <span>{items.filter((item) => item.status === "done").length} concluido(s)</span>
        <span>{items.filter((item) => item.status === "error").length} com erro</span>
        <button
          type="button"
          className="text-button"
          onClick={handleCopyAll}
          disabled={!items.some((item) => item.transcript)}
        >
          Copiar tudo
        </button>
      </div>

      <div className="transcription-list">
        {items.length === 0 ? (
          <div className="empty-state">
            <h2>Nenhum audio carregado</h2>
            <p>Escolha um ou mais arquivos para montar a fila de transcricao.</p>
          </div>
        ) : (
          items.map((item) => (
            <TranscriptionCard
              key={item.id}
              item={item}
              onCopy={handleCopy}
              onExport={handleExport}
            />
          ))
        )}
      </div>

      {history.length > 0 ? (
        <section className="history-panel">
          <header className="history-panel__header">
            <h2>Historico recente</h2>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setHistory([]);
                saveHistory([]);
              }}
            >
              Limpar
            </button>
          </header>
          <div className="history-list">
            {history.map((entry) => (
              <article key={entry.id} className="history-card">
                <div className="history-card__header">
                  <strong>{entry.fileName}</strong>
                  <span>{new Date(entry.createdAt).toLocaleString("pt-BR")}</span>
                </div>
                <p>{entry.transcript}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </section>
  );
}
