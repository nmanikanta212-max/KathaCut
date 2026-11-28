import { AlertCircle, CheckCircle2, Loader2, Play, RotateCcw } from 'lucide-react';
import type { PipelineStage, ProjectWithScenes } from '../types';
import { formatSecondsAsClock } from '../constants/studioData';

interface PipelineTrackerProps {
  project: ProjectWithScenes;
  onOpenEditor: () => void;
  onResume: () => void;
}

const STAGES: Array<{ id: PipelineStage; label: string }> = [
  { id: 'scripting', label: 'Scripting' },
  { id: 'audio', label: 'Voiceover' },
  { id: 'visuals', label: 'Visuals' },
  { id: 'editing', label: 'Auto-Editing' },
  { id: 'stitching', label: 'Mastering' },
];

const STAGE_ORDER: Record<PipelineStage, number> = {
  queued: 0,
  scripting: 1,
  audio: 2,
  visuals: 3,
  editing: 4,
  stitching: 5,
  completed: 6,
  failed: -1,
};

export function PipelineTracker({
  project,
  onOpenEditor,
  onResume,
}: PipelineTrackerProps) {
  const currentRank = STAGE_ORDER[project.stage] ?? 0;
  const isCompleted = project.stage === 'completed';
  const isFailed = project.stage === 'failed';
  const isRunning = !isCompleted && !isFailed;

  const renderedScenesCount = project.scenes.filter((s) => s.status === 'rendered').length;

  return (
    <section
      aria-label="Render pipeline progress"
      className="rounded-xl border border-[#222B3B] bg-[#11161F] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9BB0]">
            <span>{project.languageName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{project.aspectRatio}</span>
            <span aria-hidden="true">·</span>
            <span>{project.voice}</span>
            {project.scenes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {renderedScenesCount}/{project.scenes.length} scenes ready
                </span>
              </>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-semibold text-[#F3F6FB] truncate">
            {project.title}
          </h2>
          <p className="mt-1 text-sm text-[#A5B1C6]">{project.statusMessage}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isRunning && project.etaSeconds !== null && (
            <div className="text-right">
              <div className="text-xs text-[#7D8A9F]">Estimated remaining</div>
              <div className="font-mono text-sm font-medium text-[#EDF1F7] tabular-nums">
                {formatSecondsAsClock(project.etaSeconds)}
              </div>
            </div>
          )}

          {isCompleted && (
            <button
              type="button"
              onClick={onOpenEditor}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#F0BC5E] whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              Open in Editor
            </button>
          )}

          {isFailed && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#F0BC5E] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Resume Checkpoint
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-[#C8D2E3] flex items-center gap-2">
            {isRunning && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A93C]" />}
            {isCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />}
            {isFailed && <AlertCircle className="h-3.5 w-3.5 text-[#EF4444]" />}
            <span>
              {isCompleted
                ? 'Production Complete'
                : isFailed
                  ? 'Paused at Checkpoint'
                  : 'Autonomous Pipeline Active'}
            </span>
          </span>
          <span className="font-mono font-medium text-[#EDF1F7] tabular-nums">
            {project.progress}%
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C2433]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isFailed
                ? 'bg-[#DC2626]'
                : isCompleted
                  ? 'bg-[#16A34A]'
                  : 'bg-[#E5A93C]'
            }`}
            style={{ width: `${Math.max(3, project.progress)}%` }}
          />
        </div>
      </div>

      {/* 5 Stage Stepper */}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STAGES.map((st, idx) => {
          const stepRank = idx + 1;
          const done = isCompleted || currentRank > stepRank;
          const active = isRunning && currentRank === stepRank;
          return (
            <div
              key={st.id}
              className={`rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                active
                  ? 'border-[#E5A93C]/60 bg-[#1B1F2A] text-[#F3F6FB]'
                  : done
                    ? 'border-[#1F3A2B] bg-[#111A16] text-[#86EFAC]'
                    : 'border-[#1E2635] bg-[#0D1119] text-[#6B788E]'
              }`}
            >
              <div className="font-mono text-[11px] tabular-nums opacity-75">
                0{idx + 1}
              </div>
              <div className="mt-0.5 font-medium truncate">{st.label}</div>
            </div>
          );
        })}
      </div>

      {isFailed && project.errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[#7F1D1D] bg-[#281115] px-4 py-3 text-xs text-[#FCA5A5]"
        >
          {project.errorMessage}
        </div>
      )}

      {/* Chapter Outline Preview for Long-Form Videos */}
      {project.chapters.length > 1 && (
        <div className="mt-5 border-t border-[#1E2635] pt-4">
          <div className="flex items-center justify-between text-xs text-[#8E9BB0]">
            <span>Master Chapter Structure ({project.chapters.length} chapters)</span>
            <span className="font-mono tabular-nums">
              Target {project.targetDurationMinutes} min
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {project.chapters.slice(0, 6).map((ch) => (
              <div
                key={ch.chapterIndex}
                className="rounded-lg bg-[#0D1119] px-3 py-2 text-xs"
              >
                <div className="font-medium text-[#DCE3F0] truncate">
                  {ch.chapterIndex}. {ch.title}
                </div>
                <div className="mt-0.5 text-[#7C889E] line-clamp-1">
                  {ch.summary}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
