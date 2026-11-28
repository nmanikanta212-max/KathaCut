export type VideoType =
  | 'documentary'
  | 'storytelling'
  | 'shorts'
  | 'educational'
  | 'podcast'
  | 'trailer';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export type VisualStyle =
  | 'cinematic'
  | 'anime'
  | 'realistic'
  | '3d'
  | 'stock'
  | 'mixed';

export type SubtitleStyle = 'cinematic' | 'karaoke' | 'minimal' | 'none';
export type SubtitleLanguageMode = 'native' | 'english' | 'tanglish' | 'dual';
export type ColorGradePreset = 'cinematic' | 'moody' | 'vibrant' | 'noir' | 'natural';
export type BgmMood =
  | 'cinematic_ambient'
  | 'documentary_warm'
  | 'suspense_drone'
  | 'lofi_pulse'
  | 'upbeat_acoustic'
  | 'none';
export type CameraMotion =
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'subtle_shake'
  | 'parallax';

export type PipelineStage =
  | 'queued'
  | 'scripting'
  | 'audio'
  | 'visuals'
  | 'editing'
  | 'stitching'
  | 'completed'
  | 'failed';

export interface VoiceInfo {
  shortName: string;
  friendlyName: string;
  locale: string;
  languageName: string;
  nativeName: string;
  gender: 'Male' | 'Female';
  pinned?: boolean;
}

export interface EditorSettings {
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleLanguageMode;
  colorGrade: ColorGradePreset;
  bgmMood: BgmMood;
  bgmVolume: number;
  autoDucking: boolean;
  trimSilences: boolean;
  smartZoom: boolean;
  speedRamp: number;
  transitionType: 'fade' | 'dissolve' | 'wipeleft' | 'slideleft' | 'circleopen';
}

export interface ChapterOutline {
  chapterIndex: number;
  title: string;
  summary: string;
  targetMinutes: number;
}

export interface SceneRecord {
  id: string;
  projectId: string;
  orderIndex: number;
  chapterIndex: number;
  chapterTitle: string;
  narrationNative: string;
  narrationEnglish: string;
  narrationTanglish: string;
  visualPromptEn: string;
  stockKeywords: string;
  cameraMotion: CameraMotion;
  sfxCue: string;
  mood: string;
  voice: string;
  voiceRate: string;
  voicePitch: string;
  durationSec: number;
  audioPath: string | null;
  visualPath: string | null;
  chunkPath: string | null;
  status: 'pending' | 'audio_ready' | 'visual_ready' | 'rendered' | 'error';
  errorMessage?: string | null;
}

export interface ProjectRecord {
  id: string;
  title: string;
  idea: string;
  videoType: VideoType;
  languageCode: string;
  languageName: string;
  voice: string;
  aspectRatio: AspectRatio;
  targetDurationMinutes: number;
  renderMode: 'studio_cut' | 'full_longform';
  visualStyle: VisualStyle;
  visualEngineMode: 'pollinations' | 'stock' | 'local_comfyui';
  subtitleLanguage: SubtitleLanguageMode;
  editorSettings: EditorSettings;
  chapters: ChapterOutline[];
  stage: PipelineStage;
  progress: number;
  statusMessage: string;
  etaSeconds: number | null;
  totalDurationSec: number;
  outputMp4Path: string | null;
  outputMp3Path: string | null;
  outputSrtPath: string | null;
  outputAssPath: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectWithScenes extends ProjectRecord {
  scenes: SceneRecord[];
}

export type ActiveTab = 'studio' | 'editor' | 'projects' | 'account' | 'kit';
