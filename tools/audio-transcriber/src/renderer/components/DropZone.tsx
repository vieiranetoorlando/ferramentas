type DropZoneProps = {
  disabled?: boolean;
  onSelectFiles: () => void;
};

export function DropZone({ disabled = false, onSelectFiles }: DropZoneProps) {
  return (
    <button
      className="drop-zone"
      type="button"
      onClick={onSelectFiles}
      disabled={disabled}
    >
      <span className="drop-zone__title">Selecionar audios</span>
      <span className="drop-zone__text">
        Escolha um ou varios arquivos `.ogg`, `.opus`, `.mp3`, `.wav` ou `.m4a`.
      </span>
    </button>
  );
}
