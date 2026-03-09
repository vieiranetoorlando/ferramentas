export type ToolDefinition = {
  id: string;
  title: string;
  description: string;
};

export type ToolViewProps = {
  toolId: string;
};

export const AUDIO_EXTENSIONS = [".ogg", ".opus", ".mp3", ".wav", ".m4a"] as const;
