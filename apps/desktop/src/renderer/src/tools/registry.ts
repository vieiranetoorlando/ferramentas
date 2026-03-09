import { AudioTranscriberPage, audioTranscriberDefinition } from "@utilidades/audio-transcriber/renderer";

export const toolRegistry = [
  {
    ...audioTranscriberDefinition,
    component: AudioTranscriberPage
  }
];
