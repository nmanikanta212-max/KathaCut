import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Film,
  Loader2,
  Mic,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  BGM_MOODS,
  CAMERA_MOTIONS,
  COLOR_GRADES,
  formatSecondsAsClock,
  SUBTITLE_MODES,
  SUBTITLE_STYLES,
} from '../constants/studioData';
import type {
  BgmMood,
  CameraMotion,
  ColorGradePreset,
  EditorSettings,
  ProjectWithScenes,
  SceneRecord,
  SubtitleLanguageMode,
  SubtitleStyle,
  VoiceInfo,
} from '../types';
import { PipelineTracker } from './PipelineTracker';

interface VideoEditorViewProps {
  project: ProjectWithScenes;
  voices: VoiceInfo[];
  onRefreshProject: (project: ProjectWithScenes) => void;
  onResumeProject: (projectId: string) => void;
}

export function VideoEditorView({
  project,
  voices,
  onRefreshProject,
  onResumeProject,
}: VideoEditorViewProps) {
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    project.scenes[0]?.id || ''
  );
  const [narrationDraft, setNarrationDraft] = useState('');
  const [englishDraft, setEnglishDraft] = useState('');
  const [visualPromptDraft, setVisualPromptDraft] = useState('');
  const [sceneVoice, setSceneVoice] = useState(project.voice);
  const [voiceRate, setVoiceRate] = useState('+0%');
  const [voicePitch, setVoicePitch] = useState('+0Hz');
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>('zoom_in');

  const [settings, setSettings] = useState<EditorSettings>(project.editorSettings);
  const [savingScene, setSavingScene] = useState(false);
  const [regenTarget, setRegenTarget] = useState<'visual' | 'audio' | null>(null);
  const [rerendering, setRerendering] = useState(false);
  const [editorFeedback, setEditorFeedback] = useState<string | null>(null);
  const [cacheBust, setCacheBust] = useState<number>(() => Date.now());

  const selectedScene: SceneRecord | undefined =
    project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0];

  useEffect(() => {
    if (!selectedScene && project.scenes.length > 0) {
      setSelectedSceneId(project.scenes[0].id);
    }
  }, [project.scenes, selectedScene]);

  useEffect(() => {
    if (selectedScene) {
      setNarrationDraft(selectedScene.narrationNative);
      setEnglishDraft(selectedScene.narrationEnglish);
      setVisualPromptDraft(selectedScene.visualPromptEn);
      setSceneVoice(selectedScene.voice);
      setVoiceRate(selectedScene.voiceRate);
      setVoicePitch(selectedScene.voicePitch);
      setCameraMotion(selectedScene.cameraMotion);
    }
  }, [selectedScene?.id]);

  useEffect(() => {
    setSettings(project.editorSettings);
  }, [project.id, project.updatedAt]);

  const isRendering =
    project.stage !== 'completed' && project.stage !== 'failed';

  const handleSaveScene = async () => {
    if (!selectedScene) return;
    setSavingScene(true);
    setEditorFeedback(null);
    try {
      const resp = await fetch(
        `/api/projects/${project.id}/scenes/${selectedScene.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narrationNative: narrationDraft,
            narrationEnglish: englishDraft,
            visualPromptEn: visualPromptDraft,
            voice: sceneVoice,
            voiceRate,
            voicePitch,
            cameraMotion,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to save scene');
      onRefreshProject(data.project);
      setEditorFeedback('Scene edits saved. Click Re-Render Master to update the MP4.');
    } catch (err) {
      setEditorFeedback(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingScene(false);
    }
  };

  const handleRegenerateScene = async (target: 'visual' | 'audio') => {
    if (!selectedScene) return;
    setRegenTarget(target);
    setEditorFeedback(null);
    try {
      // Save latest prompt/narration edits first before regenerating
      await fetch(`/api/projects/${project.id}/scenes/${selectedScene.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          narrationNative: narrationDraft,
          narrationEnglish: englishDraft,
          visualPromptEn: visualPromptDraft,
          voice: sceneVoice,
          voiceRate,
          voicePitch,
          cameraMotion,
        }),
      });

      const resp = await fetch(
        `/api/projects/${project.id}/scenes/${selectedScene.id}/regenerate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Regeneration failed');
      onRefreshProject(data.project);
      setCacheBust(Date.now());
      setEditorFeedback(
        target === 'visual'
          ? 'Scene visual regenerated. Click Re-Render Master to bake into MP4.'
          : 'Scene voiceover regenerated and duration synced.'
      );
    } catch (err) {
      setEditorFeedback(err instanceof Error ? err.message : 'Regeneration failed');
    } finally {
      setRegenTarget(null);
    }
  };

  const handleApplyAndRerender = async () => {
    setRerendering(true);
    setEditorFeedback(null);
    try {
      const settingsResp = await fetch(
        `/api/projects/${project.id}/editor-settings`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        }
      );
      if (!settingsResp.ok) {
        const errData = await settingsResp.json();
        throw new Error(errData.error || 'Failed to update editor settings');
      }

      const renderResp = await fetch(`/api/projects/${project.id}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rebuildAllChunks: true }),
      });
      const renderData = await renderResp.json();
      if (!renderResp.ok) throw new Error(renderData.error || 'Failed to start render');
      onRefreshProject(renderData.project);
      setCacheBust(Date.now());
      setEditorFeedback('Re-rendering master video with updated timeline edits...');
    } catch (err) {
      setEditorFeedback(err instanceof Error ? err.message : 'Render error');
    } finally {
      setRerendering(false);
    }
  };

  const aspectFrameClass =
    project.aspectRatio === '9:16'
      ? 'mx-auto max-w-[320px] aspect-[9/16]'
      : project.aspectRatio === '1:1'
        ? 'mx-auto max-w-[480px] aspect-square'
        : 'w-full aspect-video';

  return (
    <div className="space-y-6">
      {/* Header Row with One-Click Export Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8E9BB0]">
            <span>{project.languageName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{project.aspectRatio}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {project.scenes.length} scenes
            </span>
            {project.totalDurationSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Master {formatSecondsAsClock(project.totalDurationSec)}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 text-xl font-bold text-[#F3F6FB] sm:text-2xl truncate">
            {project.title}
          </h1>
        </div>

        {/* One-Click Download Bar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={
              project.outputMp4Path
                ? `/api/projects/${project.id}/download/mp4`
                : undefined
            }
            aria-disabled={!project.outputMp4Path}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              project.outputMp4Path
                ? 'bg-[#E5A93C] text-[#0B0E14] hover:bg-[#F0BC5E]'
                : 'bg-[#1C2433] text-[#5B677C] pointer-events-none'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            Download MP4
          </a>
          <a
            href={
              project.outputSrtPath
                ? `/api/projects/${project.id}/download/srt`
                : undefined
            }
            aria-disabled={!project.outputSrtPath}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              project.outputSrtPath
                ? 'border-[#2B364B] bg-[#141A24] text-[#DCE3F0] hover:border-[#435473]'
                : 'border-[#1E2635] bg-[#11161F] text-[#515D72] pointer-events-none'
            }`}
          >
            SRT Captions
          </a>
          <a
            href={
              project.outputMp3Path
                ? `/api/projects/${project.id}/download/mp3`
                : undefined
            }
            aria-disabled={!project.outputMp3Path}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              project.outputMp3Path
                ? 'border-[#2B364B] bg-[#141A24] text-[#DCE3F0] hover:border-[#435473]'
                : 'border-[#1E2635] bg-[#11161F] text-[#515D72] pointer-events-none'
            }`}
          >
            MP3 Audio
          </a>
        </div>
      </div>

      {/* Show Live Tracker if currently rendering or paused */}
      {project.stage !== 'completed' && (
        <PipelineTracker
          project={project}
          onOpenEditor={() => {}}
          onResume={() => onResumeProject(project.id)}
        />
      )}

      {editorFeedback && (
        <div className="flex items-center gap-2 rounded-lg border border-[#2B3A2F] bg-[#121D17] px-4 py-2.5 text-xs text-[#A7F3D0]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{editorFeedback}</span>
        </div>
      )}

      {/* Main Editor Workspace: Video Monitor + Global Mastering */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Video Monitor */}
        <div className="lg:col-span-7 rounded-xl border border-[#222B3B] bg-[#11161F] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-[#8E9BB0]">
            <span className="font-medium text-[#DCE3F0]">Program Monitor</span>
            <span className="font-mono tabular-nums">
              {project.aspectRatio} · H.264 / AAC
            </span>
          </div>

          <div
            className={`${aspectFrameClass} overflow-hidden rounded-lg bg-[#05070B] border border-[#1D2534] flex items-center justify-center`}
          >
            {project.outputMp4Path && project.stage === 'completed' ? (
              <video
                key={`${project.updatedAt}-${cacheBust}`}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-contain bg-black"
                src={`/api/projects/${project.id}/video?t=${encodeURIComponent(
                  project.updatedAt
                )}`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center text-[#7D8A9F]">
                <Film className="h-8 w-8 mb-2 opacity-60" />
                <div className="text-sm font-medium text-[#C5D0E2]">
                  {isRendering
                    ? 'Rendering master preview...'
                    : 'Master video pending render'}
                </div>
                <p className="mt-1 text-xs max-w-xs">
                  Scenes are cached individually on disk and stitched via FFmpeg stream copy.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Global AI Mastering Panel */}
        <div className="lg:col-span-5 rounded-xl border border-[#222B3B] bg-[#11161F] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F3F6FB] flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#E5A93C]" />
              AI Mastering & Auto-Edit
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#8E9BB0] mb-1">
                Caption Language
              </label>
              <select
                value={settings.subtitleMode}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    subtitleMode: e.target.value as SubtitleLanguageMode,
                  }))
                }
                className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
              >
                {SUBTITLE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8E9BB0] mb-1">
                Caption Style
              </label>
              <select
                value={settings.subtitleStyle}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    subtitleStyle: e.target.value as SubtitleStyle,
                  }))
                }
                className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
              >
                {SUBTITLE_STYLES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8E9BB0] mb-1">
                Color Grade Preset
              </label>
              <select
                value={settings.colorGrade}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    colorGrade: e.target.value as ColorGradePreset,
                  }))
                }
                className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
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
                Background Music
              </label>
              <select
                value={settings.bgmMood}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    bgmMood: e.target.value as BgmMood,
                  }))
                }
                className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
              >
                {BGM_MOODS.map((bg) => (
                  <option key={bg.id} value={bg.id}>
                    {bg.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Speed Ramp Slider */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8E9BB0]">Pacing / Speed Ramp</span>
              <span className="font-mono text-[#EDF1F7] tabular-nums">
                {settings.speedRamp.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={settings.speedRamp}
              onChange={(e) =>
                setSettings((s) => ({ ...s, speedRamp: Number(e.target.value) }))
              }
              className="mt-1.5 w-full"
            />
          </div>

          {/* AI Automated Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1 text-xs text-[#C5D0E2]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoDucking}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, autoDucking: e.target.checked }))
                }
                className="h-4 w-4 accent-[#E5A93C]"
              />
              Auto-Duck BGM
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.trimSilences}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, trimSilences: e.target.checked }))
                }
                className="h-4 w-4 accent-[#E5A93C]"
              />
              Trim Silences
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.smartZoom}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, smartZoom: e.target.checked }))
                }
                className="h-4 w-4 accent-[#E5A93C]"
              />
              Smart Zoom
            </label>
          </div>

          <button
            type="button"
            disabled={rerendering || isRendering}
            onClick={handleApplyAndRerender}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#F0BC5E] disabled:opacity-50"
          >
            {rerendering || isRendering ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering Master...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Apply Edits & Re-Render Master
              </>
            )}
          </button>
        </div>
      </div>

      {/* Scene Timeline Track */}
      <section className="rounded-xl border border-[#222B3B] bg-[#11161F] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#F3F6FB]">
            Scene Timeline
          </h2>
          <span className="text-xs text-[#8E9BB0]">
            Select any scene below to edit narration, swap voice, or regenerate visuals
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2">
          {project.scenes.map((scene, idx) => {
            const active = selectedScene?.id === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => setSelectedSceneId(scene.id)}
                className={`group w-[220px] shrink-0 rounded-lg border text-left transition-colors overflow-hidden ${
                  active
                    ? 'border-[#E5A93C] bg-[#19202D]'
                    : 'border-[#20293A] bg-[#0D1119] hover:border-[#36445E]'
                }`}
              >
                <div className="relative aspect-video w-full bg-[#090C11] overflow-hidden">
                  {scene.visualPath ? (
                    <img
                      src={`/api/projects/${project.id}/scenes/${scene.id}/visual?cb=${cacheBust}`}
                      alt={`Scene ${idx + 1} frame`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#4C586E]">
                      <Film className="h-5 w-5" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between font-mono text-[11px] text-[#E6ECF5] tabular-nums">
                    <span>S{String(idx + 1).padStart(2, '0')}</span>
                    <span>{scene.durationSec.toFixed(1)}s</span>
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="text-[11px] text-[#7D8A9F] truncate">
                    Ch {scene.chapterIndex} · {scene.cameraMotion.replace('_', ' ')}
                  </div>
                  <div className="mt-1 text-xs text-[#DCE3F0] line-clamp-2 leading-snug">
                    {scene.narrationNative}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Scene Inspector */}
      {selectedScene && (
        <section className="rounded-xl border border-[#222B3B] bg-[#11161F] p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E2635] pb-4">
            <div>
              <div className="text-xs text-[#8E9BB0] font-mono tabular-nums">
                Scene {selectedScene.orderIndex + 1} · Chapter {selectedScene.chapterIndex}: {selectedScene.chapterTitle}
              </div>
              <h3 className="mt-0.5 text-base font-semibold text-[#F3F6FB]">
                Scene Inspector & Regeneration
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={regenTarget !== null}
                onClick={() => handleRegenerateScene('visual')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2B364B] bg-[#161C27] px-3 py-2 text-xs font-medium text-[#DCE3F0] hover:border-[#465775] disabled:opacity-50"
              >
                {regenTarget === 'visual' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate Visual
              </button>
              <button
                type="button"
                disabled={regenTarget !== null}
                onClick={() => handleRegenerateScene('audio')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2B364B] bg-[#161C27] px-3 py-2 text-xs font-medium text-[#DCE3F0] hover:border-[#465775] disabled:opacity-50"
              >
                {regenTarget === 'audio' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                Regenerate Voice
              </button>
              <button
                type="button"
                disabled={savingScene}
                onClick={handleSaveScene}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#232D3F] px-3.5 py-2 text-xs font-semibold text-[#F3F6FB] hover:bg-[#2E3B52] disabled:opacity-50"
              >
                {savingScene ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Scene
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Native Narration + English Caption */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
                  Narration Script ({project.languageName} — Native Unicode)
                </label>
                <textarea
                  rows={3}
                  value={narrationDraft}
                  onChange={(e) => setNarrationDraft(e.target.value)}
                  className="w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3.5 py-2.5 text-sm leading-relaxed text-[#F3F6FB] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
                  English Translated Caption (for Dual / English Subtitles)
                </label>
                <textarea
                  rows={2}
                  value={englishDraft}
                  onChange={(e) => setEnglishDraft(e.target.value)}
                  className="w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3.5 py-2 text-xs leading-relaxed text-[#C5D0E2] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              {selectedScene.audioPath && (
                <div className="pt-1">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs text-[#8E9BB0]">
                    <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" />
                    <span>
                      Scene Voiceover Preview ({selectedScene.durationSec.toFixed(1)}s)
                    </span>
                  </div>
                  <audio
                    key={`${selectedScene.id}-${cacheBust}`}
                    controls
                    className="h-9 w-full"
                    src={`/api/projects/${project.id}/scenes/${selectedScene.id}/audio?cb=${cacheBust}`}
                  />
                </div>
              )}
            </div>

            {/* English Visual Prompt + Voice / Motion Controls */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#B8C4D8] mb-1.5">
                  Visual Generation Prompt (Always English for AI Image Accuracy)
                </label>
                <textarea
                  rows={3}
                  value={visualPromptDraft}
                  onChange={(e) => setVisualPromptDraft(e.target.value)}
                  className="w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3.5 py-2.5 text-xs leading-relaxed text-[#DCE3F0] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#8E9BB0] mb-1">
                    Character / Scene Voice
                  </label>
                  <select
                    value={sceneVoice}
                    onChange={(e) => setSceneVoice(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
                  >
                    {voices.map((v) => (
                      <option key={v.shortName} value={v.shortName}>
                        {v.languageName} — {v.friendlyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8E9BB0] mb-1">
                    Camera Motion
                  </label>
                  <select
                    value={cameraMotion}
                    onChange={(e) =>
                      setCameraMotion(e.target.value as CameraMotion)
                    }
                    className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs text-[#F3F6FB]"
                  >
                    {CAMERA_MOTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8E9BB0] mb-1">
                    Voice Rate
                  </label>
                  <select
                    value={voiceRate}
                    onChange={(e) => setVoiceRate(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs font-mono text-[#F3F6FB]"
                  >
                    {['-20%', '-10%', '+0%', '+10%', '+20%'].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#8E9BB0] mb-1">
                    Voice Pitch
                  </label>
                  <select
                    value={voicePitch}
                    onChange={(e) => setVoicePitch(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[#252F42] bg-[#0B0E14] px-3 text-xs font-mono text-[#F3F6FB]"
                  >
                    {['-8Hz', '-4Hz', '+0Hz', '+4Hz', '+8Hz'].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
