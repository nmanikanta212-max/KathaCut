import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Film,
  Loader2,
  Play,
  Search,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import {
  BGM_MOODS,
  COLOR_GRADES,
  formatMinutesAsTimecode,
  QUICK_IDEA_PRESETS,
  SUBTITLE_MODES,
  SUBTITLE_STYLES,
  VIDEO_TYPES,
  VISUAL_STYLES,
} from '../constants/studioData';
import { useAuth } from '../context/AuthContext';
import type { BrandPresetDoc } from '../lib/cloudStore';
import type {
  AspectRatio,
  BgmMood,
  ColorGradePreset,
  ProjectWithScenes,
  SubtitleLanguageMode,
  SubtitleStyle,
  VideoType,
  VisualStyle,
  VoiceInfo,
} from '../types';
import { PipelineTracker } from './PipelineTracker';

export interface CreateProjectPayload {
  idea: string;
  videoType: VideoType;
  voice: string;
  aspectRatio: AspectRatio;
  targetDurationMinutes: number;
  renderMode: 'studio_cut' | 'full_longform';
  visualStyle: VisualStyle;
  visualEngineMode: 'pollinations' | 'stock' | 'local_comfyui';
  subtitleLanguage: SubtitleLanguageMode;
  subtitleStyle: SubtitleStyle;
  colorGrade: ColorGradePreset;
  bgmMood: BgmMood;
  trimSilences: boolean;
  smartZoom: boolean;
}

export interface StudioDraftOverride {
  nonce: number;
  idea?: string;
  videoType?: VideoType;
  voice?: string;
  aspectRatio?: AspectRatio;
  visualStyle?: VisualStyle;
  subtitleLanguage?: SubtitleLanguageMode;
  subtitleStyle?: SubtitleStyle;
  colorGrade?: ColorGradePreset;
  bgmMood?: BgmMood;
  targetDurationMinutes?: number;
}

interface GeneratorViewProps {
  voices: VoiceInfo[];
  activeProject: ProjectWithScenes | null;
  draftOverride: StudioDraftOverride | null;
  projectCount: number;
  completedCount: number;
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (payload: CreateProjectPayload) => void;
  onOpenEditor: () => void;
  onResumeProject: (projectId: string) => void;
  onNotify: (message: string) => void;
}

export function GeneratorView({
  voices,
  activeProject,
  draftOverride,
  projectCount,
  completedCount,
  submitting,
  errorMessage,
  onSubmit,
  onOpenEditor,
  onResumeProject,
  onNotify,
}: GeneratorViewProps) {
  const { user, profile, presets, createPreset, signInWithGoogle } = useAuth();

  const [idea, setIdea] = useState(QUICK_IDEA_PRESETS[0].idea);
  const [videoType, setVideoType] = useState<VideoType>('documentary');
  const [voice, setVoice] = useState('te-IN-MohanNeural');
  const [voiceSearch, setVoiceSearch] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [targetDurationMinutes, setTargetDurationMinutes] = useState<number>(3);
  const [renderMode, setRenderMode] = useState<'studio_cut' | 'full_longform'>('studio_cut');
  const [visualStyle, setVisualStyle] = useState<VisualStyle>('cinematic');
  const [visualEngineMode, setVisualEngineMode] = useState<'pollinations' | 'stock' | 'local_comfyui'>('pollinations');
  const [subtitleLanguage, setSubtitleLanguage] = useState<SubtitleLanguageMode>('native');
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>('cinematic');
  const [colorGrade, setColorGrade] = useState<ColorGradePreset>('cinematic');
  const [bgmMood, setBgmMood] = useState<BgmMood>('documentary_warm');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [trimSilences, setTrimSilences] = useState(true);
  const [smartZoom, setSmartZoom] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [appliedProfileDefaults, setAppliedProfileDefaults] = useState(false);

  // Voice audition & quick preset save state
  const [auditioning, setAuditioning] = useState(false);
  const [savingPresetInline, setSavingPresetInline] = useState(false);
  const [showSavePresetBox, setShowSavePresetBox] = useState(false);
  const [inlinePresetName, setInlinePresetName] = useState('');

  // Auto-apply signed-in user's saved profile defaults once on login
  useEffect(() => {
    if (profile && !appliedProfileDefaults && !draftOverride) {
      setVoice(profile.defaultVoice || 'te-IN-MohanNeural');
      setAspectRatio(profile.defaultAspectRatio || '16:9');
      setVisualStyle(profile.defaultVisualStyle || 'cinematic');
      setAppliedProfileDefaults(true);
    }
  }, [profile, appliedProfileDefaults, draftOverride]);

  // Apply external preset or duplicated project override
  useEffect(() => {
    if (!draftOverride) return;
    if (draftOverride.idea !== undefined) setIdea(draftOverride.idea);
    if (draftOverride.videoType) setVideoType(draftOverride.videoType);
    if (draftOverride.voice) setVoice(draftOverride.voice);
    if (draftOverride.aspectRatio) setAspectRatio(draftOverride.aspectRatio);
    if (draftOverride.visualStyle) setVisualStyle(draftOverride.visualStyle);
    if (draftOverride.subtitleLanguage) setSubtitleLanguage(draftOverride.subtitleLanguage);
    if (draftOverride.subtitleStyle) setSubtitleStyle(draftOverride.subtitleStyle);
    if (draftOverride.colorGrade) setColorGrade(draftOverride.colorGrade);
    if (draftOverride.bgmMood) setBgmMood(draftOverride.bgmMood);
    if (draftOverride.targetDurationMinutes) {
      setTargetDurationMinutes(draftOverride.targetDurationMinutes);
    }
  }, [draftOverride]);

  const selectedVoiceObj = useMemo(
    () => voices.find((v) => v.shortName === voice) || voices[0],
    [voices, voice]
  );

  const pinnedVoices = useMemo(() => voices.filter((v) => v.pinned), [voices]);

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) return voices;
    return voices.filter(
      (v) =>
        v.languageName.toLowerCase().includes(q) ||
        v.nativeName.toLowerCase().includes(q) ||
        v.friendlyName.toLowerCase().includes(q) ||
        v.shortName.toLowerCase().includes(q) ||
        v.locale.toLowerCase().includes(q)
    );
  }, [voices, voiceSearch]);

  const handleVideoTypeChange = (typeId: VideoType) => {
    setVideoType(typeId);
    const preset = VIDEO_TYPES.find((t) => t.id === typeId);
    if (preset) {
      setAspectRatio(preset.defaultAspect);
      setBgmMood(preset.defaultBgm);
    }
  };

  const applyQuickIdea = (preset: (typeof QUICK_IDEA_PRESETS)[number]) => {
    setIdea(preset.idea);
    setVoice(preset.voice);
    setVideoType(preset.videoType);
    setAspectRatio(preset.aspectRatio);
    setVisualStyle(preset.visualStyle);
    setSubtitleLanguage(preset.subtitleLanguage);
  };

  const applyBrandPreset = (preset: BrandPresetDoc) => {
    setVideoType(preset.videoType);
    setVoice(preset.voice);
    setAspectRatio(preset.aspectRatio);
    setVisualStyle(preset.visualStyle);
    setSubtitleLanguage(preset.subtitleLanguage);
    setSubtitleStyle(preset.subtitleStyle);
    setColorGrade(preset.colorGrade);
    setBgmMood(preset.bgmMood);
    onNotify(`Applied preset "${preset.name}".`);
  };

  const handleAuditionVoice = async () => {
    if (auditioning) return;
    setAuditioning(true);
    try {
      const resp = await fetch('/api/voices/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice }),
      });
      if (!resp.ok) throw new Error('Could not generate voice preview');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      onNotify('Voice preview could not play right now.');
    } finally {
      setAuditioning(false);
    }
  };

  const handleSaveCurrentAsPreset = async () => {
    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
      setShowSavePresetBox(true);
      return;
    }
    if (!inlinePresetName.trim()) return;
    setSavingPresetInline(true);
    try {
      await createPreset({
        name: inlinePresetName.trim(),
        videoType,
        voice,
        aspectRatio,
        visualStyle,
        subtitleLanguage,
        subtitleStyle,
        colorGrade,
        bgmMood,
      });
      setInlinePresetName('');
      setShowSavePresetBox(false);
      onNotify('Saved current setup to your Brand Presets.');
    } catch {
      onNotify('Could not save preset.');
    } finally {
      setSavingPresetInline(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!idea.trim() || submitting) return;
    onSubmit({
      idea: idea.trim(),
      videoType,
      voice,
      aspectRatio,
      targetDurationMinutes,
      renderMode,
      visualStyle,
      visualEngineMode,
      subtitleLanguage,
      subtitleStyle,
      colorGrade,
      bgmMood,
      trimSilences,
      smartZoom,
    });
  };

  const estimatedChapters =
    targetDurationMinutes <= 3
      ? 1
      : targetDurationMinutes <= 15
        ? Math.min(4, Math.ceil(targetDurationMinutes / 3))
        : Math.min(24, Math.max(5, Math.ceil(targetDurationMinutes / 8)));

  return (
    <div className="space-y-7">
      {/* Studio Heading & Clean Workspace Metadata */}
      <div className="flex flex-col gap-3 border-b border-[#1A2230] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9BB0]">
            <span>
              {profile?.channelName ||
                (user ? `${user.displayName || 'Creator'} Workspace` : 'Production Studio')}
            </span>
            <span aria-hidden="true">·</span>
            <span>75+ Languages & Telugu (తెలుగు)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">00:01:00 – 03:00:00</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F3F6FB] sm:text-3xl">
            Idea-to-Video Production Studio
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#9AA6BA]">
            Describe your story once. KathaCut writes natural native narration, generates English-directed visuals, renders Noto Unicode captions, mixes auto-ducked audio, and masters your MP4.
          </p>
        </div>

        {/* Clean Unboxed Workspace Summary & Quick Save Preset Action */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#8E9BB0] shrink-0">
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span>{projectCount} projects</span>
            <span aria-hidden="true">·</span>
            <span>{completedCount} mastered</span>
            {user && (
              <>
                <span aria-hidden="true">·</span>
                <span>{presets.length} presets</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                void signInWithGoogle();
              } else {
                setShowSavePresetBox((v) => !v);
              }
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#252F42] bg-[#10151E] px-3 py-1.5 text-xs font-medium text-[#DCE3F0] transition-colors hover:border-[#3D4D69] hover:text-[#F3F6FB] whitespace-nowrap"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[#E5A93C]" />
            {user ? 'Save Setup as Preset' : 'Sign In to Save Presets'}
          </button>
        </div>
      </div>

      {/* Inline Preset Saver Bar */}
      {showSavePresetBox && user && (
        <div className="flex flex-col gap-2 rounded-xl border border-[#2A3548] bg-[#10151E] p-4 sm:flex-row sm:items-center">
          <input
            type="text"
            value={inlinePresetName}
            onChange={(e) => setInlinePresetName(e.target.value)}
            maxLength={60}
            placeholder="Name this reusable preset (e.g., Telugu Explainer 16:9 — Mohan)"
            className="min-h-[40px] flex-1 rounded-lg border border-[#252F42] bg-[#090C11] px-3.5 text-sm text-[#F3F6FB] placeholder-[#5F6C82] focus:border-[#E5A93C] focus:outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={savingPresetInline || inlinePresetName.trim().length < 2}
              onClick={handleSaveCurrentAsPreset}
              className="min-h-[40px] rounded-lg bg-[#E5A93C] px-4 text-xs font-semibold text-[#090C11] hover:bg-[#F0BC5E] disabled:opacity-50"
            >
              {savingPresetInline ? 'Saving...' : 'Save Preset'}
            </button>
            <button
              type="button"
              onClick={() => setShowSavePresetBox(false)}
              className="min-h-[40px] rounded-lg border border-[#252F42] px-3 text-xs text-[#9AA6BA] hover:text-[#F3F6FB]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Saved User Brand Presets Bar (1-click apply) */}
      {user && presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#7D8A9F] mr-1">
            Your Presets:
          </span>
          {presets.slice(0, 6).map((p) => (
            <button
              key={p.presetId}
              type="button"
              onClick={() => applyBrandPreset(p)}
              className="min-h-[34px] rounded-lg border border-[#263145] bg-[#10151E] px-3 py-1 text-xs font-medium text-[#DCE3F0] transition-colors hover:border-[#E5A93C]/70 hover:text-[#F3F6FB] whitespace-nowrap"
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {/* Live Pipeline Progress Tracker */}
      {activeProject && (
        <PipelineTracker
          project={activeProject}
          onOpenEditor={onOpenEditor}
          onResume={() => onResumeProject(activeProject.id)}
        />
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#7F1D1D] bg-[#281115] px-4 py-3 text-sm text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      {/* Main Studio Configuration Grid */}
      <form
        onSubmit={handleFormSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
      >
        {/* Left Column: Idea, Video Format, Visual Direction */}
        <div className="space-y-6 lg:col-span-7">
          {/* 01. Video Idea */}
          <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="video-idea-input"
                className="text-sm font-semibold text-[#F3F6FB]"
              >
                01. Video Idea
              </label>
              <span className="text-xs text-[#7D8A9F]">
                English, Telugu (తెలుగు), Tanglish, or any language
              </span>
            </div>

            <textarea
              id="video-idea-input"
              rows={4}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Describe your video concept, story premise, or educational topic..."
              className="mt-3 w-full rounded-lg border border-[#252F42] bg-[#090C11] px-4 py-3 text-sm leading-relaxed text-[#F3F6FB] placeholder-[#5F6C82] focus:border-[#E5A93C] focus:outline-none focus:ring-1 focus:ring-[#E5A93C]"
              required
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#7D8A9F] mr-1">Starters:</span>
              {QUICK_IDEA_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyQuickIdea(preset)}
                  className="min-h-[34px] rounded-md border border-[#222C3D] bg-[#151C27] px-2.5 py-1 text-xs font-medium text-[#C5D0E2] transition-colors hover:border-[#3A4861] hover:text-[#F3F6FB] whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {/* 02. Video Format */}
          <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F3F6FB]">
                02. Video Format
              </h2>
              <span className="text-xs text-[#7D8A9F]">
                Sets script structure, framing, and score
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {VIDEO_TYPES.map((vt) => {
                const selected = videoType === vt.id;
                return (
                  <button
                    key={vt.id}
                    type="button"
                    onClick={() => handleVideoTypeChange(vt.id)}
                    className={`min-h-[68px] rounded-lg border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[#E5A93C] bg-[#171F2C] text-[#F3F6FB]'
                        : 'border-[#1C2433] bg-[#0B0F17] text-[#B8C4D8] hover:border-[#324058]'
                    }`}
                  >
                    <div className="text-sm font-medium">{vt.label}</div>
                    <div className="mt-1 text-xs text-[#7E8BA0] leading-snug">
                      {vt.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 03. Visual Direction */}
          <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold text-[#F3F6FB]">
                03. Visual Direction & Engine
              </h2>
              <div className="inline-flex rounded-lg bg-[#090C11] p-1 border border-[#1C2433]">
                {(
                  [
                    { id: 'pollinations', label: 'AI Stills + Motion' },
                    { id: 'stock', label: 'Free Stock' },
                    { id: 'local_comfyui', label: 'Local GPU Hook' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setVisualEngineMode(mode.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      visualEngineMode === mode.id
                        ? 'bg-[#20293A] text-[#F3F6FB]'
                        : 'text-[#7E8BA0] hover:text-[#D1DBEC]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {VISUAL_STYLES.map((st) => {
                const selected = visualStyle === st.id;
                const imgBroken = failedImages[st.id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVisualStyle(st.id)}
                    className={`group relative overflow-hidden rounded-lg border text-left transition-colors ${
                      selected
                        ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]/50'
                        : 'border-[#1F2838] hover:border-[#3B4A63]'
                    }`}
                  >
                    <div
                      className={`relative aspect-video w-full bg-gradient-to-br ${st.gradientClass}`}
                    >
                      {st.imageUrl && !imgBroken ? (
                        <img
                          src={st.imageUrl}
                          alt={`${st.label} visual style sample`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [st.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#58657C]">
                          <Film className="h-6 w-6" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-2.5">
                        <div className="text-xs font-semibold text-[#F8FAFC]">
                          {st.label}
                        </div>
                        <div className="text-[11px] text-[#C5D0E2] truncate">
                          {st.caption}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Language/Voice with Audition, Duration, Framing, Captions & Generate CTA */}
        <div className="space-y-6 lg:col-span-5">
          {/* 04. Language & Neural Voice */}
          <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F3F6FB]">
                04. Language & Neural Voice
              </h2>
              <button
                type="button"
                disabled={auditioning}
                onClick={handleAuditionVoice}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#2B364B] bg-[#161D29] px-2.5 py-1 text-xs font-medium text-[#E5A93C] transition-colors hover:border-[#E5A93C]/60 disabled:opacity-50 whitespace-nowrap"
              >
                {auditioning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                Audition Voice
              </button>
            </div>

            <div className="mt-3">
              <div className="text-xs text-[#7D8A9F] mb-2">
                Pinned Telugu & Indian Languages
              </div>
              <div className="grid grid-cols-2 gap-2">
                {pinnedVoices.slice(0, 6).map((v) => {
                  const active = voice === v.shortName;
                  return (
                    <button
                      key={v.shortName}
                      type="button"
                      onClick={() => setVoice(v.shortName)}
                      className={`min-h-[46px] rounded-lg border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#E5A93C] bg-[#171F2C] text-[#F3F6FB]'
                          : 'border-[#1C2433] bg-[#0B0F17] text-[#B8C4D8] hover:border-[#324058]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-medium">
                        <span className="truncate">{v.languageName}</span>
                        <span className="text-[11px] text-[#8E9BB0] shrink-0">
                          {v.gender}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#7D8A9F] truncate">
                        {v.nativeName} · {v.shortName.split('-')[2].replace('Neural', '')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B788E]" />
                <input
                  type="text"
                  value={voiceSearch}
                  onChange={(e) => setVoiceSearch(e.target.value)}
                  placeholder="Search 75+ languages (Telugu, Tamil, Japanese, Spanish...)"
                  aria-label="Search languages and voices"
                  className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] pl-9 pr-3 text-xs text-[#F3F6FB] placeholder-[#5F6C82] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                aria-label="Select neural narrator voice"
                className="min-h-[44px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-sm text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
              >
                {filteredVoices.map((v) => (
                  <option key={v.shortName} value={v.shortName}>
                    {v.languageName} ({v.nativeName}) — {v.friendlyName}
                  </option>
                ))}
              </select>

              {selectedVoiceObj && (
                <div className="flex items-center gap-2 pt-1 text-xs text-[#8E9BB0]">
                  <Volume2 className="h-3.5 w-3.5 text-[#E5A93C] shrink-0" />
                  <span className="truncate">
                    {selectedVoiceObj.shortName} · {selectedVoiceObj.languageName} ({selectedVoiceObj.nativeName})
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* 05. Duration, Framing, Captions & Generate */}
          <section className="rounded-xl border border-[#1F2838] bg-[#10151E] p-5 sm:p-6 space-y-5">
            <h2 className="text-sm font-semibold text-[#F3F6FB]">
              05. Duration, Framing & Captions
            </h2>

            <div>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="duration-slider"
                  className="text-xs font-medium text-[#B8C4D8]"
                >
                  Target Duration
                </label>
                <div className="font-mono text-base font-semibold text-[#E5A93C] tabular-nums">
                  {formatMinutesAsTimecode(targetDurationMinutes)}
                </div>
              </div>
              <input
                id="duration-slider"
                type="range"
                min={1}
                max={180}
                step={1}
                value={targetDurationMinutes}
                onChange={(e) => setTargetDurationMinutes(Number(e.target.value))}
                className="mt-2.5 w-full h-2 cursor-pointer"
              />
              <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#7D8A9F] tabular-nums">
                <span>1 min</span>
                <span>{estimatedChapters} chapter{estimatedChapters > 1 ? 's' : ''}</span>
                <span>3 hours (180m)</span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRenderMode('studio_cut')}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    renderMode === 'studio_cut'
                      ? 'border-[#E5A93C] bg-[#171F2C] text-[#F3F6FB]'
                      : 'border-[#1C2433] bg-[#0B0F17] text-[#8E9BB0]'
                  }`}
                >
                  <div className="font-medium">Fast Studio Cut</div>
                  <div className="text-[11px] text-[#7D8A9F]">Full outline + instant MP4</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRenderMode('full_longform')}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    renderMode === 'full_longform'
                      ? 'border-[#E5A93C] bg-[#171F2C] text-[#F3F6FB]'
                      : 'border-[#1C2433] bg-[#0B0F17] text-[#8E9BB0]'
                  }`}
                >
                  <div className="font-medium">Chunked Long-Form</div>
                  <div className="text-[11px] text-[#7D8A9F]">Multi-chapter disk cache</div>
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#B8C4D8] mb-2">
                Aspect Ratio
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: '16:9', label: '16:9', desc: 'YouTube' },
                    { id: '9:16', label: '9:16', desc: 'Shorts / Reels' },
                    { id: '1:1', label: '1:1', desc: 'Square Feed' },
                  ] as const
                ).map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() => setAspectRatio(ar.id)}
                    className={`min-h-[48px] rounded-lg border px-3 py-2 text-center transition-colors ${
                      aspectRatio === ar.id
                        ? 'border-[#E5A93C] bg-[#171F2C] text-[#F3F6FB]'
                        : 'border-[#1C2433] bg-[#0B0F17] text-[#8E9BB0] hover:border-[#324058]'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold tabular-nums">
                      {ar.label}
                    </div>
                    <div className="text-[11px] text-[#7D8A9F]">{ar.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sub-lang-select"
                  className="block text-xs font-medium text-[#B8C4D8] mb-1.5"
                >
                  Subtitle Language
                </label>
                <select
                  id="sub-lang-select"
                  value={subtitleLanguage}
                  onChange={(e) =>
                    setSubtitleLanguage(e.target.value as SubtitleLanguageMode)
                  }
                  className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
                >
                  {SUBTITLE_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="sub-style-select"
                  className="block text-xs font-medium text-[#B8C4D8] mb-1.5"
                >
                  Caption Style
                </label>
                <select
                  id="sub-style-select"
                  value={subtitleStyle}
                  onChange={(e) => setSubtitleStyle(e.target.value as SubtitleStyle)}
                  className="min-h-[42px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
                >
                  {SUBTITLE_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-[#1C2433] pt-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full min-h-[38px] items-center justify-between text-xs font-medium text-[#9AA6BA] hover:text-[#F3F6FB]"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Mastering Controls (Color Grade, BGM, Pacing)
                </span>
                <span>{showAdvanced ? 'Hide' : 'Configure'}</span>
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-3 pt-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-[#8E9BB0] mb-1">
                        Color Grade
                      </label>
                      <select
                        value={colorGrade}
                        onChange={(e) =>
                          setColorGrade(e.target.value as ColorGradePreset)
                        }
                        className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB]"
                      >
                        {COLOR_GRADES.map((cg) => (
                          <option key={cg.id} value={cg.id}>
                            {cg.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#8E9BB0] mb-1">
                        Auto-Ducked BGM
                      </label>
                      <select
                        value={bgmMood}
                        onChange={(e) => setBgmMood(e.target.value as BgmMood)}
                        className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#090C11] px-3 text-xs text-[#F3F6FB]"
                      >
                        {BGM_MOODS.map((bg) => (
                          <option key={bg.id} value={bg.id}>
                            {bg.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-[#B8C4D8]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trimSilences}
                        onChange={(e) => setTrimSilences(e.target.checked)}
                        className="h-4 w-4 rounded border-[#324058] bg-[#090C11] accent-[#E5A93C]"
                      />
                      Auto-trim silences
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={smartZoom}
                        onChange={(e) => setSmartZoom(e.target.checked)}
                        className="h-4 w-4 rounded border-[#324058] bg-[#090C11] accent-[#E5A93C]"
                      />
                      Smart Ken Burns zoom
                    </label>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !idea.trim()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-3 text-sm font-semibold text-[#090C11] transition-colors hover:bg-[#F0BC5E] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0BC5E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#10151E]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Starting Production Pipeline...
                </>
              ) : (
                'Generate Complete Video'
              )}
            </button>
          </section>
        </div>
      </form>
    </div>
  );
}
