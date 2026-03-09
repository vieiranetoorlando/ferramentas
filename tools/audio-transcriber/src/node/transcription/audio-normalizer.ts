import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import ffmpeg from "fluent-ffmpeg";
import ffmpegPath from "ffmpeg-static";

ffmpeg.setFfmpegPath(ffmpegPath ?? "ffmpeg");

export async function normalizeAudioToWav(inputPath: string) {
  const outputPath = path.join(
    os.tmpdir(),
    `utilidades-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`
  );

  await new Promise<void>((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioChannels(1)
      .audioFrequency(16000)
      .format("wav")
      .on("end", () => resolve())
      .on("error", reject)
      .save(outputPath);
  });

  return {
    outputPath,
    async cleanup() {
      await fs.rm(outputPath, { force: true });
    }
  };
}
