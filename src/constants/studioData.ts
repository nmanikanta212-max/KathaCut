import type {
  AspectRatio,
  BgmMood,
  CameraMotion,
  ColorGradePreset,
  SubtitleLanguageMode,
  SubtitleStyle,
  VideoType,
  VisualStyle,
} from '../types';

export const VIDEO_TYPES: Array<{
  id: VideoType;
  label: string;
  summary: string;
  defaultAspect: AspectRatio;
  defaultBgm: BgmMood;
}> = [
  {
    id: 'documentary',
    label: 'YouTube Documentary',
    summary: 'Deep-dive essays, history, geopolitics, and explainers',
    defaultAspect: '16:9',
    defaultBgm: 'documentary_warm',
  },
  {
    id: 'storytelling',
    label: 'Storytelling & Mystery',
    summary: 'Horror, sci-fi, mythology, and anime-style narratives',
    defaultAspect: '16:9',
    defaultBgm: 'suspense_drone',
  },
  {
    id: 'shorts',
    label: 'Faceless Shorts / Reels',
    summary: 'Fast-paced 9:16 hooks for YouTube Shorts & Reels',
    defaultAspect: '9:16',
    defaultBgm: 'lofi_pulse',
  },
  {
    id: 'educational',
    label: 'Tutorial & Listicle',
    summary: 'Structured explainers, science breakdowns, and lessons',
    defaultAspect: '16:9',
    defaultBgm: 'upbeat_acoustic',
  },
  {
    id: 'podcast',
    label: 'Podcast Visualizer',
    summary: 'Long-form audio essays and audiobook ambient visuals',
    defaultAspect: '16:9',
    defaultBgm: 'cinematic_ambient',
  },
  {
    id: 'trailer',
    label: 'Cinematic Trailer',
    summary: 'High-impact dramatic reveals and music video pacing',
    defaultAspect: '16:9',
    defaultBgm: 'cinematic_ambient',
  },
];

export const VISUAL_STYLES: Array<{
  id: VisualStyle;
  label: string;
  caption: string;
  imageUrl?: string;
  gradientClass: string;
}> = [
  {
    id: 'cinematic',
    label: 'Cinematic',
    caption: '35mm golden hour film look',
    imageUrl: '/src/assets/images/style_cinematic_doc_1795872074201.jpg',
    gradientClass: 'from-amber-950/90 via-slate-900 to-slate-950',
  },
  {
    id: 'anime',
    label: 'Anime',
    caption: 'Hand-painted studio cinema',
    imageUrl: '/src/assets/images/style_anime_narrative_1795872074496.jpg',
    gradientClass: 'from-indigo-950/90 via-slate-900 to-slate-950',
  },
  {
    id: 'realistic',
    label: 'Realistic',
    caption: '70mm documentary stills',
    imageUrl: '/src/assets/images/style_realistic_film_1795872074986.jpg',
    gradientClass: 'from-cyan-950/90 via-slate-900 to-slate-950',
  },
  {
    id: '3d',
    label: '3D Render',
    caption: 'Precision studio geometry',
    imageUrl: '/src/assets/images/style_3d_render_1795872078458.jpg',
    gradientClass: 'from-stone-900/90 via-slate-900 to-slate-950',
  },
  {
    id: 'stock',
    label: 'Stock B-Roll',
    caption: 'Real-world documentary clips',
    gradientClass: 'from-slate-800 via-slate-900 to-[#0B0E14]',
  },
  {
    id: 'mixed',
    label: 'Hybrid Mixed',
    caption: 'AI cinema stills + real stock',
    gradientClass: 'from-zinc-800 via-slate-900 to-[#0B0E14]',
  },
];

export const QUICK_IDEA_PRESETS: Array<{
  label: string;
  idea: string;
  voice: string;
  videoType: VideoType;
  aspectRatio: AspectRatio;
  visualStyle: VisualStyle;
  subtitleLanguage: SubtitleLanguageMode;
}> = [
  {
    label: 'Telugu Documentary (తెలుగు)',
    idea: 'కాకతీయ సామ్రాజ్యం మరియు రామప్ప దేవాలయం యొక్క అద్భుతమైన వాస్తుశిల్ప రహస్యాలు — నీటిపై తేలే ఇటుకల వెనుక ఉన్న శాస్త్రీయత.',
    voice: 'te-IN-MohanNeural',
    videoType: 'documentary',
    aspectRatio: '16:9',
    visualStyle: 'cinematic',
    subtitleLanguage: 'native',
  },
  {
    label: 'Tanglish Mystery Story',
    idea: 'Nallamala forest lo midnight train aagina tharvatha jarigina oka mystery story — suspenseful thriller narration in natural spoken Telugu.',
    voice: 'te-IN-ShrutiNeural',
    videoType: 'storytelling',
    aspectRatio: '16:9',
    visualStyle: 'anime',
    subtitleLanguage: 'dual',
  },
  {
    label: 'Telugu Shorts (9:16)',
    idea: 'మన మెదడు నిద్రపోతున్నప్పుడు కలలు ఎందుకు వస్తాయి? 60 సెకన్లలో ఆసక్తికరమైన సైన్స్ రహస్యం.',
    voice: 'te-IN-ShrutiNeural',
    videoType: 'shorts',
    aspectRatio: '9:16',
    visualStyle: 'realistic',
    subtitleLanguage: 'native',
  },
  {
    label: 'English Deep-Space Explainer',
    idea: 'How Voyager 1 crossed the heliopause and still sends whispers across 24 billion kilometers of interstellar space.',
    voice: 'en-US-AndrewNeural',
    videoType: 'educational',
    aspectRatio: '16:9',
    visualStyle: '3d',
    subtitleLanguage: 'native',
  },
];

export const SUBTITLE_MODES: Array<{ id: SubtitleLanguageMode; label: string; hint: string }> = [
  { id: 'native', label: 'Native Script', hint: 'Matches voice language (e.g., తెలుగు)' },
  { id: 'dual', label: 'Dual Bilingual', hint: 'Native top line + English below' },
  { id: 'tanglish', label: 'Tanglish / Phonetic', hint: 'Romanized phonetic captions' },
  { id: 'english', label: 'English Translated', hint: 'English captions for global reach' },
];

export const SUBTITLE_STYLES: Array<{ id: SubtitleStyle; label: string }> = [
  { id: 'cinematic', label: 'Cinematic Box' },
  { id: 'karaoke', label: 'Karaoke Highlight' },
  { id: 'minimal', label: 'Minimal Clean' },
  { id: 'none', label: 'Off' },
];

export const COLOR_GRADES: Array<{ id: ColorGradePreset; label: string }> = [
  { id: 'cinematic', label: 'Cinematic Warm' },
  { id: 'moody', label: 'Moody Slate' },
  { id: 'vibrant', label: 'Vibrant Broadcast' },
  { id: 'noir', label: 'Monochrome Noir' },
  { id: 'natural', label: 'Natural Raw' },
];

export const BGM_MOODS: Array<{ id: BgmMood; label: string }> = [
  { id: 'cinematic_ambient', label: 'Cinematic Ambient' },
  { id: 'documentary_warm', label: 'Documentary Warmth' },
  { id: 'suspense_drone', label: 'Suspense Drone' },
  { id: 'lofi_pulse', label: 'Lo-Fi Pulse' },
  { id: 'upbeat_acoustic', label: 'Upbeat Acoustic' },
  { id: 'none', label: 'No Background Music' },
];

export const CAMERA_MOTIONS: Array<{ id: CameraMotion; label: string }> = [
  { id: 'zoom_in', label: 'Slow Zoom In' },
  { id: 'zoom_out', label: 'Slow Zoom Out' },
  { id: 'pan_left', label: 'Pan Left' },
  { id: 'pan_right', label: 'Pan Right' },
  { id: 'parallax', label: 'Parallax Drift' },
  { id: 'subtle_shake', label: 'Handheld Shake' },
];

export function formatMinutesAsTimecode(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`;
}

export function formatSecondsAsClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
