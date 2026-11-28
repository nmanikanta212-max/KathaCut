import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { AccountWorkspaceView } from './components/AccountWorkspaceView';
import {
  GeneratorView,
  type CreateProjectPayload,
  type StudioDraftOverride,
} from './components/GeneratorView';
import { LocalKitView } from './components/LocalKitView';
import { ProjectsLibraryView } from './components/ProjectsLibraryView';
import { TopBar } from './components/TopBar';
import { VideoEditorView } from './components/VideoEditorView';
import { useAuth } from './context/AuthContext';
import type { BrandPresetDoc } from './lib/cloudStore';
import type {
  ActiveTab,
  ProjectRecord,
  ProjectWithScenes,
  VoiceInfo,
} from './types';

export default function App() {
  const {
    user,
    authBusy,
    signInWithGoogle,
    syncProjectToCloud,
    renameCloudProject,
    removeCloudProject,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [activeProject, setActiveProject] = useState<ProjectWithScenes | null>(null);
  const [draftOverride, setDraftOverride] = useState<StudioDraftOverride | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudSyncRef = useRef<string>('');

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const loadVoices = useCallback(async () => {
    try {
      const resp = await fetch('/api/voices');
      if (!resp.ok) return;
      const data = await resp.json();
      setVoices(data.voices || []);
    } catch {
      // ignore initial load error
    }
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const resp = await fetch('/api/projects');
      if (!resp.ok) return;
      const data = await resp.json();
      setProjects(data.projects || []);
    } catch {
      // ignore
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVoices();
    void loadProjects();
  }, [loadVoices, loadProjects]);

  // Sync active project milestones to Firestore when signed in
  useEffect(() => {
    if (!user || !activeProject) return;
    const key = `${activeProject.id}:${activeProject.stage}:${Math.round(
      activeProject.totalDurationSec
    )}:${activeProject.title}`;
    if (key === lastCloudSyncRef.current) return;
    if (
      activeProject.stage === 'queued' ||
      activeProject.stage === 'completed' ||
      activeProject.stage === 'failed'
    ) {
      lastCloudSyncRef.current = key;
      void syncProjectToCloud(activeProject).catch(() => {});
    }
  }, [user, activeProject, syncProjectToCloud]);

  // Subscribe to SSE live progress whenever an activeProject is open
  useEffect(() => {
    if (!activeProject?.id) return;
    const projectId = activeProject.id;
    let source: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const refreshDirect = async () => {
      try {
        const resp = await fetch(`/api/projects/${projectId}`);
        if (!resp.ok) return;
        const data = await resp.json();
        if (data.project) {
          setActiveProject(data.project);
          setProjects((prev) => {
            const exists = prev.some((p) => p.id === data.project.id);
            if (!exists) return [data.project, ...prev];
            return prev.map((p) => (p.id === data.project.id ? data.project : p));
          });
        }
      } catch {
        // ignore transient error
      }
    };

    try {
      source = new EventSource(`/api/projects/${projectId}/events`);
      source.onmessage = (event) => {
        try {
          const updated: ProjectWithScenes = JSON.parse(event.data);
          setActiveProject(updated);
          setProjects((prev) => {
            const exists = prev.some((p) => p.id === updated.id);
            if (!exists) return [updated, ...prev];
            return prev.map((p) => (p.id === updated.id ? updated : p));
          });
        } catch {
          // ignore malformed SSE chunk
        }
      };
      source.onerror = () => {
        if (!pollTimer) {
          pollTimer = setInterval(() => {
            void refreshDirect();
          }, 3000);
        }
      };
    } catch {
      pollTimer = setInterval(() => {
        void refreshDirect();
      }, 3000);
    }

    return () => {
      if (source) source.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [activeProject?.id]);

  const handleCreateProject = async (payload: CreateProjectPayload) => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const resp = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not start video generation');
      }
      setActiveProject(data.project);
      setProjects((prev) => [data.project, ...prev]);
      notify('Production pipeline started.');
      if (user) {
        void syncProjectToCloud(data.project).catch(() => {});
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unexpected server error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenProject = async (projectId: string) => {
    setErrorMessage(null);
    try {
      const resp = await fetch(`/api/projects/${projectId}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to load project');
      setActiveProject(data.project);
      setActiveTab('editor');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to open project');
    }
  };

  const handleResumeProject = async (projectId: string) => {
    setErrorMessage(null);
    try {
      const resp = await fetch(`/api/projects/${projectId}/resume`, {
        method: 'POST',
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not resume project');
      setActiveProject(data.project);
      notify('Resumed from last saved checkpoint.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Resume failed');
    }
  };

  const handleRenameProject = async (projectId: string, newTitle: string) => {
    const resp = await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newTitle }),
    });
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.project) {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? data.project : p))
      );
      if (activeProject?.id === projectId) {
        setActiveProject(data.project);
      }
      if (user) {
        void renameCloudProject(projectId, newTitle).catch(() => {});
      }
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const resp = await fetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
      });
      if (!resp.ok) return;
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProject?.id === projectId) {
        setActiveProject(null);
        if (activeTab === 'editor') setActiveTab('projects');
      }
      if (user) {
        void removeCloudProject(projectId).catch(() => {});
      }
      notify('Project deleted.');
    } catch {
      // ignore
    }
  };

  const handleDuplicateToStudio = (project: ProjectRecord) => {
    setDraftOverride({
      nonce: Date.now(),
      idea: project.idea,
      videoType: project.videoType,
      voice: project.voice,
      aspectRatio: project.aspectRatio,
      visualStyle: project.visualStyle,
      subtitleLanguage: project.subtitleLanguage,
      subtitleStyle: project.editorSettings.subtitleStyle,
      colorGrade: project.editorSettings.colorGrade,
      bgmMood: project.editorSettings.bgmMood,
      targetDurationMinutes: project.targetDurationMinutes,
    });
    setActiveTab('studio');
    notify(`Loaded "${project.title}" into Studio.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyPresetToStudio = (preset: BrandPresetDoc) => {
    setDraftOverride({
      nonce: Date.now(),
      videoType: preset.videoType,
      voice: preset.voice,
      aspectRatio: preset.aspectRatio,
      visualStyle: preset.visualStyle,
      subtitleLanguage: preset.subtitleLanguage,
      subtitleStyle: preset.subtitleStyle,
      colorGrade: preset.colorGrade,
      bgmMood: preset.bgmMood,
    });
    setActiveTab('studio');
    notify(`Loaded preset "${preset.name}" into Studio.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewVideo = () => {
    setActiveTab('studio');
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrimaryHeaderAction = async () => {
    if (user) {
      handleStartNewVideo();
    } else {
      const ok = await signInWithGoogle();
      if (ok) notify('Signed in with Google.');
    }
  };

  const completedCount = useMemo(
    () => projects.filter((p) => p.stage === 'completed').length,
    [projects]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#090C11] text-[#EDF1F7]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onPrimaryAction={handlePrimaryHeaderAction}
        hasActiveProject={Boolean(activeProject)}
        user={user}
        authBusy={authBusy}
      />

      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'studio' && (
          <GeneratorView
            voices={voices}
            activeProject={activeProject}
            draftOverride={draftOverride}
            projectCount={projects.length}
            completedCount={completedCount}
            submitting={submitting}
            errorMessage={errorMessage}
            onSubmit={handleCreateProject}
            onOpenEditor={() => setActiveTab('editor')}
            onResumeProject={handleResumeProject}
            onNotify={notify}
          />
        )}

        {activeTab === 'editor' && activeProject && (
          <VideoEditorView
            project={activeProject}
            voices={voices}
            onRefreshProject={(updated) => {
              setActiveProject(updated);
              setProjects((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p))
              );
            }}
            onResumeProject={handleResumeProject}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsLibraryView
            projects={projects}
            loading={projectsLoading}
            onOpenProject={handleOpenProject}
            onResumeProject={handleResumeProject}
            onDeleteProject={handleDeleteProject}
            onRenameProject={handleRenameProject}
            onDuplicateToStudio={handleDuplicateToStudio}
            onCreateNew={handleStartNewVideo}
            onNotify={notify}
          />
        )}

        {activeTab === 'account' && (
          <AccountWorkspaceView
            voices={voices}
            onApplyPresetToStudio={handleApplyPresetToStudio}
            onNotify={notify}
          />
        )}

        {activeTab === 'kit' && <LocalKitView />}
      </main>

      {/* Subtle Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-[#2A3548] bg-[#131924] px-4 py-2.5 text-xs font-medium text-[#F3F6FB] shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-[#E5A93C] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <footer className="border-t border-[#18202D] py-5 text-xs text-[#6B788E]">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>KathaCut Studio · Multilingual AI Video Production</span>
          <div className="flex flex-wrap items-center gap-3">
            <span>Noto Sans Telugu Shaping</span>
            <span aria-hidden="true">·</span>
            <span>Chunked FFmpeg Mastering</span>
            <span aria-hidden="true">·</span>
            <span>Cloud Presets & Sync</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
