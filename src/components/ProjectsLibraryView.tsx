import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FolderOpen,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { formatSecondsAsClock } from '../constants/studioData';
import { useAuth } from '../context/AuthContext';
import type { ProjectRecord } from '../types';

interface ProjectsLibraryViewProps {
  projects: ProjectRecord[];
  loading: boolean;
  onOpenProject: (projectId: string) => void;
  onResumeProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newTitle: string) => Promise<void>;
  onDuplicateToStudio: (project: ProjectRecord) => void;
  onCreateNew: () => void;
  onNotify: (message: string) => void;
}

export function ProjectsLibraryView({
  projects,
  loading,
  onOpenProject,
  onResumeProject,
  onDeleteProject,
  onRenameProject,
  onDuplicateToStudio,
  onCreateNew,
  onNotify,
}: ProjectsLibraryViewProps) {
  const { user, cloudProjects, toggleFavoriteProject, signInWithGoogle } = useAuth();

  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<
    'all' | 'favorites' | 'completed' | 'active'
  >('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');

  const favoriteIds = useMemo(() => {
    const set = new Set<string>();
    for (const cp of cloudProjects) {
      if (cp.isFavorite) set.add(cp.projectId);
    }
    return set;
  }, [cloudProjects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (stageFilter === 'favorites' && !favoriteIds.has(p.id)) return false;
      if (stageFilter === 'completed' && p.stage !== 'completed') return false;
      if (stageFilter === 'active' && p.stage === 'completed') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.idea.toLowerCase().includes(q) ||
        p.languageName.toLowerCase().includes(q) ||
        p.voice.toLowerCase().includes(q)
      );
    });
  }, [projects, query, stageFilter, favoriteIds]);

  const handleToggleStar = async (proj: ProjectRecord) => {
    if (!user) {
      const ok = await signInWithGoogle();
      if (!ok) return;
      return;
    }
    const nextFav = !favoriteIds.has(proj.id);
    await toggleFavoriteProject(proj, nextFav);
    onNotify(nextFav ? 'Added to favorites.' : 'Removed from favorites.');
  };

  const handleCommitRename = async (projectId: string) => {
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    await onRenameProject(projectId, trimmed);
    setEditingId(null);
    onNotify('Project renamed.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#1A2230] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#F3F6FB]">Projects Library</h1>
          <p className="mt-1 text-sm text-[#8E9BB0]">
            Manage rendered masters, star favorites across devices, rename titles, or clone any project back into the studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B788E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter projects..."
              className="min-h-[40px] w-48 sm:w-56 rounded-lg border border-[#252F42] bg-[#10151E] pl-9 pr-3 text-xs text-[#F3F6FB] placeholder-[#5F6C82] focus:border-[#E5A93C] focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-[#1F2838] bg-[#10151E] p-1">
            {(['all', 'favorites', 'completed', 'active'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStageFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  stageFilter === tab
                    ? 'bg-[#20293A] text-[#F3F6FB]'
                    : 'text-[#8E9BB0] hover:text-[#DCE3F0]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-xl border border-[#1C2433] bg-[#10151E]"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1F2838] bg-[#10151E] p-10 text-center">
          <h2 className="text-base font-semibold text-[#F3F6FB]">
            {stageFilter === 'favorites'
              ? 'No starred projects yet'
              : 'No video projects found'}
          </h2>
          <p className="mt-1.5 text-sm text-[#8E9BB0] max-w-md mx-auto">
            {stageFilter === 'favorites'
              ? 'Click the star icon on any project to pin it to your Favorites list.'
              : 'Start with a single idea in Telugu, English, Tanglish, or any of 75+ languages to render your first automated video.'}
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#090C11] hover:bg-[#F0BC5E]"
          >
            Create New Video
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#1F2838] bg-[#10151E]">
          <div className="divide-y divide-[#1C2433]">
            {filtered.map((proj) => {
              const isDone = proj.stage === 'completed';
              const isFailed = proj.stage === 'failed';
              const isStarred = favoriteIds.has(proj.id);
              const isEditing = editingId === proj.id;

              return (
                <div
                  key={proj.id}
                  className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-[#141B27] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleStar(proj)}
                      aria-label={
                        isStarred ? 'Remove from favorites' : 'Add to favorites'
                      }
                      className={`mt-0.5 inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg transition-colors shrink-0 ${
                        isStarred
                          ? 'text-[#E5A93C] bg-[#1E1C14]'
                          : 'text-[#5F6C82] hover:text-[#CBD5E1] hover:bg-[#192130]'
                      }`}
                    >
                      <Star
                        className="h-4 w-4"
                        fill={isStarred ? 'currentColor' : 'none'}
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E9BB0]">
                        <span
                          className={
                            isDone
                              ? 'text-[#4ADE80] font-medium'
                              : isFailed
                                ? 'text-[#F87171] font-medium'
                                : 'text-[#E5A93C] font-medium'
                          }
                        >
                          {isDone
                            ? 'Completed'
                            : isFailed
                              ? 'Paused'
                              : `Rendering ${proj.progress}%`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{proj.languageName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {proj.aspectRatio}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {proj.totalDurationSec > 0
                            ? formatSecondsAsClock(proj.totalDurationSec)
                            : `${proj.targetDurationMinutes}m target`}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={140}
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleCommitRename(proj.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="min-h-[34px] flex-1 rounded-md border border-[#E5A93C] bg-[#090C11] px-2.5 text-sm text-[#F3F6FB] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCommitRename(proj.id)}
                            aria-label="Save title"
                            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md bg-[#E5A93C] text-[#090C11]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel rename"
                            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md border border-[#2B364B] text-[#9AA6BA]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1 flex items-center gap-2 min-w-0">
                          <h3 className="text-sm font-semibold text-[#F3F6FB] truncate">
                            {proj.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(proj.id);
                              setTitleDraft(proj.title);
                            }}
                            aria-label={`Rename ${proj.title}`}
                            className="text-[#6B788E] hover:text-[#DCE3F0] p-1 rounded shrink-0"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <p className="mt-0.5 text-xs text-[#7D8A9F] truncate">
                        {proj.idea}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 pl-11 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#2B364B] bg-[#161D29] px-3 py-1.5 text-xs font-medium text-[#EDF1F7] hover:border-[#465775]"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Editor
                    </button>

                    <button
                      type="button"
                      onClick={() => onDuplicateToStudio(proj)}
                      title="Clone settings into Studio"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#252F42] bg-[#10151E] px-2.5 py-1.5 text-xs font-medium text-[#C5D0E2] hover:border-[#3F4F6B]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Clone
                    </button>

                    {isFailed && (
                      <button
                        type="button"
                        onClick={() => onResumeProject(proj.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#090C11] hover:bg-[#F0BC5E]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Resume
                      </button>
                    )}

                    {isDone && proj.outputMp4Path && (
                      <a
                        href={`/api/projects/${proj.id}/download/mp4`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#090C11] hover:bg-[#F0BC5E]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        MP4
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete project ${proj.title}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#2A2026] bg-[#191217] text-[#F87171] hover:bg-[#2A171C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
