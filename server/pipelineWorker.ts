import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import {
  ensureProjectDirs,
  getProject,
  replaceProjectScenes,
  updateProjectStatus,
  updateScene,
} from './db.ts';
import { renderSceneChunk, stitchAndMasterProject } from './editorEngine.ts';
import { generateMultilingualScript } from './scriptEngine.ts';
import { generateSceneVoiceover } from './ttsEngine.ts';
import type { PipelineStage, ProjectWithScenes } from './types.ts';
import { generateSceneVisual } from './visualEngine.ts';

export const pipelineEvents = new EventEmitter();
pipelineEvents.setMaxListeners(100);

const activeJobs = new Set<string>();

function emitProjectUpdate(projectId: string): void {
  const latest = getProject(projectId);
  if (latest) {
    pipelineEvents.emit(`project:${projectId}`, latest);
  }
}

function setStage(
  projectId: string,
  stage: PipelineStage,
  progress: number,
  statusMessage: string,
  etaSeconds: number | null
): void {
  updateProjectStatus(projectId, {
    stage,
    progress,
    statusMessage,
    etaSeconds,
    errorMessage: null,
  });
  emitProjectUpdate(projectId);
}

export function isProjectRunning(projectId: string): boolean {
  return activeJobs.has(projectId);
}

export function enqueueFullPipeline(projectId: string): void {
  if (activeJobs.has(projectId)) return;
  activeJobs.add(projectId);

  void (async () => {
    try {
      const project = getProject(projectId);
      if (!project) return;
      const dirs = ensureProjectDirs(projectId);

      // Stage 1: Multilingual Scripting (skip if scenes already checkpointed)
      let scenes = project.scenes;
      if (scenes.length === 0) {
        setStage(
          projectId,
          'scripting',
          8,
          `Scripting natural ${project.languageName} narration & English visual storyboard...`,
          42
        );
        const generated = await generateMultilingualScript(project, (msg, pct) => {
          setStage(projectId, 'scripting', pct, msg, 36);
        });
        updateProjectStatus(projectId, {
          title: generated.title,
          chapters: generated.chapters,
        });
        replaceProjectScenes(projectId, generated.scenes);
        scenes = generated.scenes;
        emitProjectUpdate(projectId);
      }

      const totalScenes = scenes.length;

      // Stage 2: Voiceover Generation (Edge Neural TTS + duration sync)
      for (let i = 0; i < totalScenes; i++) {
        const scene = scenes[i];
        const remaining = totalScenes - i;
        if (scene.audioPath && fs.existsSync(scene.audioPath) && scene.durationSec > 1) {
          continue;
        }
        const pct = 25 + Math.round((i / totalScenes) * 20);
        setStage(
          projectId,
          'audio',
          pct,
          `Generating voiceover (${scene.voice}) — Scene ${i + 1} of ${totalScenes}...`,
          remaining * 5
        );
        const tts = await generateSceneVoiceover({
          text: scene.narrationNative,
          voice: scene.voice,
          rate: scene.voiceRate,
          pitch: scene.voicePitch,
          outputDir: dirs.audio,
          sceneId: scene.id,
          trimSilences: project.editorSettings.trimSilences,
        });
        scene.audioPath = tts.audioPath;
        scene.durationSec = tts.durationSec;
        scene.status = 'audio_ready';
        updateScene(projectId, scene.id, {
          audioPath: tts.audioPath,
          durationSec: tts.durationSec,
          status: 'audio_ready',
        });
        emitProjectUpdate(projectId);
      }

      // Stage 3: Visual Generation (Pollinations.ai / Stock / Studio Plate Fallback)
      for (let i = 0; i < totalScenes; i++) {
        const scene = scenes[i];
        const remaining = totalScenes - i;
        if (scene.visualPath && fs.existsSync(scene.visualPath)) {
          continue;
        }
        const pct = 45 + Math.round((i / totalScenes) * 22);
        setStage(
          projectId,
          'visuals',
          pct,
          `Creating visual frame — Scene ${i + 1} of ${totalScenes}...`,
          remaining * 4
        );
        const vis = await generateSceneVisual({
          visualPromptEn: scene.visualPromptEn,
          stockKeywords: scene.stockKeywords,
          visualStyle: project.visualStyle,
          engineMode: project.visualEngineMode,
          aspectRatio: project.aspectRatio,
          outputDir: dirs.visuals,
          sceneId: scene.id,
          sceneIndex: i,
        });
        scene.visualPath = vis.visualPath;
        scene.status = 'visual_ready';
        updateScene(projectId, scene.id, {
          visualPath: vis.visualPath,
          status: 'visual_ready',
        });
        emitProjectUpdate(projectId);
      }

      // Stage 4: Chunked Scene-by-Scene FFmpeg Auto-Editing
      const refreshedProject = getProject(projectId);
      if (!refreshedProject) return;

      for (let i = 0; i < totalScenes; i++) {
        const scene = refreshedProject.scenes[i];
        const remaining = totalScenes - i;
        if (scene.chunkPath && fs.existsSync(scene.chunkPath) && scene.status === 'rendered') {
          continue;
        }
        const pct = 68 + Math.round((i / totalScenes) * 22);
        setStage(
          projectId,
          'editing',
          pct,
          `Rendering animated scene ${i + 1} of ${totalScenes} with Noto Unicode captions...`,
          remaining * 3
        );
        const chunkPath = await renderSceneChunk({
          scene,
          languageCode: refreshedProject.languageCode,
          aspectRatio: refreshedProject.aspectRatio,
          editorSettings: refreshedProject.editorSettings,
          chunksDir: dirs.chunks,
          subtitlesDir: dirs.subtitles,
        });
        scene.chunkPath = chunkPath;
        scene.status = 'rendered';
        updateScene(projectId, scene.id, {
          chunkPath,
          status: 'rendered',
        });
        emitProjectUpdate(projectId);
      }

      // Stage 5: Stream Concatenation (-c copy) + Auto-Ducking BGM + Master MP3/SRT
      setStage(
        projectId,
        'stitching',
        92,
        'Mastering final MP4 with auto-ducked BGM, SRT/ASS captions, and MP3 export...',
        4
      );
      const finalProject = getProject(projectId);
      if (!finalProject) return;

      const mastered = await stitchAndMasterProject({
        scenes: finalProject.scenes,
        languageCode: finalProject.languageCode,
        aspectRatio: finalProject.aspectRatio,
        editorSettings: finalProject.editorSettings,
        chunksDir: dirs.chunks,
        subtitlesDir: dirs.subtitles,
        outputDir: dirs.output,
      });

      updateProjectStatus(projectId, {
        stage: 'completed',
        progress: 100,
        statusMessage: 'Master video ready for preview and download',
        etaSeconds: 0,
        totalDurationSec: mastered.totalDurationSec,
        outputMp4Path: mastered.mp4Path,
        outputMp3Path: mastered.mp3Path,
        outputSrtPath: mastered.srtPath,
        outputAssPath: mastered.assPath,
        errorMessage: null,
      });
      emitProjectUpdate(projectId);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unexpected pipeline error';
      updateProjectStatus(projectId, {
        stage: 'failed',
        statusMessage: 'Pipeline paused on error — click Resume to continue from last checkpoint',
        etaSeconds: null,
        errorMessage: msg,
      });
      emitProjectUpdate(projectId);
    } finally {
      activeJobs.delete(projectId);
    }
  })();
}

export function enqueueRerender(
  projectId: string,
  options: { rebuildAllChunks?: boolean; sceneIdsToRebuild?: string[] } = {}
): void {
  if (activeJobs.has(projectId)) return;
  activeJobs.add(projectId);

  void (async () => {
    try {
      const project = getProject(projectId);
      if (!project) return;
      const dirs = ensureProjectDirs(projectId);

      const scenes = project.scenes;
      const targets = new Set(options.sceneIdsToRebuild || []);
      const rebuildAll = Boolean(options.rebuildAllChunks || targets.size === 0);

      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const needsChunk =
          rebuildAll ||
          targets.has(scene.id) ||
          !scene.chunkPath ||
          !fs.existsSync(scene.chunkPath);

        if (!needsChunk) continue;

        const pct = 25 + Math.round((i / Math.max(1, scenes.length)) * 60);
        setStage(
          projectId,
          'editing',
          pct,
          `Re-rendering Scene ${i + 1} of ${scenes.length} with updated edits...`,
          (scenes.length - i) * 3
        );

        // If audio was invalidated (e.g. narration or voice edited), rebuild audio first
        if (!scene.audioPath || !fs.existsSync(scene.audioPath)) {
          const tts = await generateSceneVoiceover({
            text: scene.narrationNative,
            voice: scene.voice,
            rate: scene.voiceRate,
            pitch: scene.voicePitch,
            outputDir: dirs.audio,
            sceneId: scene.id,
            trimSilences: project.editorSettings.trimSilences,
          });
          scene.audioPath = tts.audioPath;
          scene.durationSec = tts.durationSec;
          updateScene(projectId, scene.id, {
            audioPath: tts.audioPath,
            durationSec: tts.durationSec,
          });
        }

        const chunkPath = await renderSceneChunk({
          scene,
          languageCode: project.languageCode,
          aspectRatio: project.aspectRatio,
          editorSettings: project.editorSettings,
          chunksDir: dirs.chunks,
          subtitlesDir: dirs.subtitles,
        });
        scene.chunkPath = chunkPath;
        scene.status = 'rendered';
        updateScene(projectId, scene.id, { chunkPath, status: 'rendered' });
        emitProjectUpdate(projectId);
      }

      setStage(
        projectId,
        'stitching',
        90,
        'Re-mastering final MP4, BGM ducking, SRT, and MP3...',
        4
      );
      const latest = getProject(projectId);
      if (!latest) return;

      const mastered = await stitchAndMasterProject({
        scenes: latest.scenes,
        languageCode: latest.languageCode,
        aspectRatio: latest.aspectRatio,
        editorSettings: latest.editorSettings,
        chunksDir: dirs.chunks,
        subtitlesDir: dirs.subtitles,
        outputDir: dirs.output,
      });

      updateProjectStatus(projectId, {
        stage: 'completed',
        progress: 100,
        statusMessage: 'Updated master video ready',
        etaSeconds: 0,
        totalDurationSec: mastered.totalDurationSec,
        outputMp4Path: mastered.mp4Path,
        outputMp3Path: mastered.mp3Path,
        outputSrtPath: mastered.srtPath,
        outputAssPath: mastered.assPath,
        errorMessage: null,
      });
      emitProjectUpdate(projectId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Re-render error';
      updateProjectStatus(projectId, {
        stage: 'failed',
        statusMessage: 'Re-render failed',
        etaSeconds: null,
        errorMessage: msg,
      });
      emitProjectUpdate(projectId);
    } finally {
      activeJobs.delete(projectId);
    }
  })();
}

export async function regenerateSingleSceneVisual(
  projectId: string,
  sceneId: string
): Promise<ProjectWithScenes | null> {
  const project = getProject(projectId);
  if (!project) return null;
  const scene = project.scenes.find((s) => s.id === sceneId);
  if (!scene) return null;
  const dirs = ensureProjectDirs(projectId);

  const vis = await generateSceneVisual({
    visualPromptEn: scene.visualPromptEn,
    stockKeywords: scene.stockKeywords,
    visualStyle: project.visualStyle,
    engineMode: project.visualEngineMode,
    aspectRatio: project.aspectRatio,
    outputDir: dirs.visuals,
    sceneId: scene.id,
    sceneIndex: scene.orderIndex,
    forceRegenerate: true,
  });

  // Invalidate chunk so next render picks up the new visual
  updateScene(projectId, scene.id, {
    visualPath: vis.visualPath,
    chunkPath: null,
    status: 'visual_ready',
  });
  emitProjectUpdate(projectId);
  return getProject(projectId);
}

export async function regenerateSingleSceneAudio(
  projectId: string,
  sceneId: string
): Promise<ProjectWithScenes | null> {
  const project = getProject(projectId);
  if (!project) return null;
  const scene = project.scenes.find((s) => s.id === sceneId);
  if (!scene) return null;
  const dirs = ensureProjectDirs(projectId);

  const tts = await generateSceneVoiceover({
    text: scene.narrationNative,
    voice: scene.voice,
    rate: scene.voiceRate,
    pitch: scene.voicePitch,
    outputDir: dirs.audio,
    sceneId: scene.id,
    trimSilences: project.editorSettings.trimSilences,
  });

  updateScene(projectId, scene.id, {
    audioPath: tts.audioPath,
    durationSec: tts.durationSec,
    chunkPath: null,
    status: 'audio_ready',
  });
  emitProjectUpdate(projectId);
  return getProject(projectId);
}
