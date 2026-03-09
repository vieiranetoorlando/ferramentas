import type { AudioQueueItem } from "../types";
import { StatusBadge } from "./StatusBadge";

type TranscriptionCardProps = {
  item: AudioQueueItem;
  onCopy: (item: AudioQueueItem) => void;
  onExport: (item: AudioQueueItem) => void;
};

export function TranscriptionCard({ item, onCopy, onExport }: TranscriptionCardProps) {
  return (
    <article className="transcription-card">
      <header className="transcription-card__header">
        <div>
          <h3>{item.fileName}</h3>
          <p>{item.extension}</p>
        </div>
        <div className="transcription-card__actions">
          <StatusBadge status={item.status} />
          <button
            type="button"
            className="secondary-button"
            onClick={() => onExport(item)}
            disabled={!item.transcript}
          >
            Exportar
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onCopy(item)}
            disabled={!item.transcript}
          >
            Copiar
          </button>
        </div>
      </header>

      <div className="transcription-card__body">
        {item.status === "processing" ? (
          <p className="loading-text">{item.processingLabel ?? "Transcrevendo audio..."}</p>
        ) : null}
        {item.errorMessage ? <p className="error-text">{item.errorMessage}</p> : null}
        <textarea
          value={item.transcript}
          readOnly
          placeholder="A transcricao aparecera aqui."
          rows={8}
        />
      </div>
    </article>
  );
}
