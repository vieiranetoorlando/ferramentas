import type { TranscriptionStatus } from "../../contracts";

const labels: Record<TranscriptionStatus, string> = {
  waiting: "Aguardando",
  processing: "Processando",
  done: "Concluido",
  error: "Erro"
};

type StatusBadgeProps = {
  status: TranscriptionStatus;
};

export function StatusBadge({ status }: StatusBadgeProps) {
  return <span className={`status-badge status-badge--${status}`}>{labels[status]}</span>;
}
