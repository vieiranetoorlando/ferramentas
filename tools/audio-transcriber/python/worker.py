from __future__ import annotations

import json
import os
import sys
import ctypes
from dataclasses import asdict, is_dataclass
from pathlib import Path
from typing import Any

from faster_whisper import WhisperModel


MODEL_CONFIG = {
    "fast": {
        "model_size": "base",
        "beam_size": 1,
        "best_of": 1,
        "vad_filter": True,
    },
    "balanced": {
        "model_size": "small",
        "beam_size": 3,
        "best_of": 3,
        "vad_filter": True,
    },
    "high": {
        "model_size": "distil-large-v3",
        "beam_size": 5,
        "best_of": 5,
        "vad_filter": True,
    },
}

models: dict[str, WhisperModel] = {}


def get_cache_dir() -> str:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return str(Path(local_app_data) / "UTILIDADES" / "models" / "faster-whisper")

    return str(Path.home() / ".utilidades" / "models" / "faster-whisper")


def has_cuda_runtime() -> bool:
    try:
        ctypes.WinDLL("cublas64_12.dll")
        return True
    except Exception:
        return False


def create_model(quality: str) -> WhisperModel:
    config = MODEL_CONFIG[quality]
    model_size = config["model_size"]
    cache_dir = get_cache_dir()

    if has_cuda_runtime():
        try:
            return WhisperModel(
                model_size,
                device="cuda",
                compute_type="float16",
                download_root=cache_dir,
            )
        except Exception:
            pass

    return WhisperModel(
        model_size,
        device="cpu",
        compute_type="int8",
        cpu_threads=max(4, min(os.cpu_count() or 4, 8)),
        download_root=cache_dir,
    )


def get_model(quality: str) -> WhisperModel:
    if quality not in models:
      models[quality] = create_model(quality)
    return models[quality]


def normalize_text(text: str) -> str:
    return " ".join(text.split()).strip()


def extract_text(segments: Any) -> str:
    parts: list[str] = []

    for segment in segments:
        if segment.text:
            parts.append(segment.text.strip())

    return normalize_text(" ".join(parts))


def transcribe_file(audio_path: str, quality: str) -> str:
    config = MODEL_CONFIG[quality]
    model = get_model(quality)

    attempts = [
        {"language": "pt", "vad_filter": config["vad_filter"], "condition_on_previous_text": False},
        {"language": "pt", "vad_filter": False, "condition_on_previous_text": False},
        {"language": None, "vad_filter": False, "condition_on_previous_text": False},
    ]

    for attempt in attempts:
        segments, _info = model.transcribe(
            audio_path,
            language=attempt["language"],
            beam_size=config["beam_size"],
            best_of=config["best_of"],
            temperature=0.0,
            vad_filter=attempt["vad_filter"],
            vad_parameters={"min_silence_duration_ms": 500},
            word_timestamps=True,
            condition_on_previous_text=attempt["condition_on_previous_text"],
        )

        transcript = extract_text(segments)
        if len(transcript) >= 8 and len(transcript.split()) >= 2:
            return transcript

    raise RuntimeError(
        "Nao consegui extrair fala util deste audio. Vou precisar ajustar o motor ou revisar este arquivo."
    )


def to_jsonable(value: Any) -> Any:
    if is_dataclass(value):
        return asdict(value)
    if isinstance(value, Path):
        return str(value)
    raise TypeError(f"Objeto nao serializavel: {type(value)!r}")


def write_message(payload: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(payload, ensure_ascii=False, default=to_jsonable) + "\n")
    sys.stdout.flush()


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue

        request = json.loads(line)
        request_id = request["id"]
        quality = request["quality"]

        try:
            if request.get("type") == "warmup":
                get_model(quality)
                write_message({"id": request_id, "ok": True, "transcript": ""})
                continue

            audio_path = request["audioPath"]
            transcript = transcribe_file(audio_path, quality)
            write_message({"id": request_id, "ok": True, "transcript": transcript})
        except Exception as error:
            write_message({"id": request_id, "ok": False, "error": str(error)})

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
