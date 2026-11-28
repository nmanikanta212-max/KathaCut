import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ChapterOutline,
  EditorSettings,
  PipelineStage,
  ProjectRecord,
  ProjectWithScenes,
  SceneRecord,
} from './types.ts';

export const PROJECTS_ROOT = path.resolve(process.cwd(), 'projects');
export const FONTS_ROOT = path.resolve(process.cwd(), 'fonts');
const DB_PATH = path.resolve(PROJECTS_ROOT, 'kathacut.sqlite');

fs.mkdirSync(PROJECTS_ROOT, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    idea TEXT NOT NULL,
    video_type TEXT NOT NULL,
    language_code TEXT NOT NULL,
    language_name TEXT NOT NULL,
    voice TEXT NOT NULL,
    aspect_ratio TEXT NOT NULL,
    target_duration_minutes INTEGER NOT NULL,
    render_mode TEXT NOT NULL DEFAULT 'studio_cut',
    visual_style TEXT NOT NULL,
    visual_engine_mode TEXT NOT NULL DEFAULT 'pollinations',
    subtitle_language TEXT NOT NULL DEFAULT 'native',
    editor_settings_json TEXT NOT NULL,
    chapters_json TEXT NOT NULL DEFAULT '[]',
    stage TEXT NOT NULL DEFAULT 'queued',
    progress INTEGER NOT NULL DEFAULT 0,
    status_message TEXT NOT NULL DEFAULT 'Queued for generation',
    eta_seconds INTEGER,
    total_duration_sec REAL NOT NULL DEFAULT 0,
    output_mp4_path TEXT,
    output_mp3_path TEXT,
    output_srt_path TEXT,
    output_ass_path TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scenes (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    order_index INTEGER NOT NULL,
    chapter_index INTEGER NOT NULL DEFAULT 1,
    chapter_title TEXT NOT NULL DEFAULT 'Chapter 1',
    narration_native TEXT NOT NULL,
    narration_english TEXT NOT NULL DEFAULT '',
    narration_tanglish TEXT NOT NULL DEFAULT '',
    visual_prompt_en TEXT NOT NULL,
    stock_keywords TEXT NOT NULL DEFAULT '',
    camera_motion TEXT NOT NULL DEFAULT 'zoom_in',
    sfx_cue TEXT NOT NULL DEFAULT 'none',
    mood TEXT NOT NULL DEFAULT 'cinematic',
    voice TEXT NOT NULL,
    voice_rate TEXT NOT NULL DEFAULT '+0%',
    voice_pitch TEXT NOT NULL DEFAULT '+0Hz',
    duration_sec REAL NOT NULL DEFAULT 6,
    audio_path TEXT,
    visual_path TEXT,
    chunk_path TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    error_message TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_scenes_project_order ON scenes(project_id, order_index);
`);

export function validateSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{3,64}$/.test(id);
}

export function getProjectDir(projectId: string): string {
  if (!validateSafeId(projectId)) {
    throw new Error('Invalid project identifier');
  }
  const resolved = path.resolve(PROJECTS_ROOT, projectId);
  if (!resolved.startsWith(PROJECTS_ROOT + path.sep)) {
    throw new Error('Project path escapes storage boundary');
  }
  return resolved;
}

export function ensureProjectDirs(projectId: string) {
  const base = getProjectDir(projectId);
  const dirs = {
    base,
    audio: path.join(base, 'audio'),
    visuals: path.join(base, 'visuals'),
    chunks: path.join(base, 'chunks'),
    subtitles: path.join(base, 'subtitles'),
    output: path.join(base, 'output'),
  };
  for (const dir of Object.values(dirs)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dirs;
}

function rowToProject(row: Record<string, unknown>): ProjectRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    idea: String(row.idea),
    videoType: String(row.video_type) as ProjectRecord['videoType'],
    languageCode: String(row.language_code),
    languageName: String(row.language_name),
    voice: String(row.voice),
    aspectRatio: String(row.aspect_ratio) as ProjectRecord['aspectRatio'],
    targetDurationMinutes: Number(row.target_duration_minutes),
    renderMode: (String(row.render_mode || 'studio_cut')) as ProjectRecord['renderMode'],
    visualStyle: String(row.visual_style) as ProjectRecord['visualStyle'],
    visualEngineMode: String(row.visual_engine_mode || 'pollinations') as ProjectRecord['visualEngineMode'],
    subtitleLanguage: String(row.subtitle_language || 'native') as ProjectRecord['subtitleLanguage'],
    editorSettings: JSON.parse(String(row.editor_settings_json)) as EditorSettings,
    chapters: JSON.parse(String(row.chapters_json || '[]')) as ChapterOutline[],
    stage: String(row.stage) as PipelineStage,
    progress: Number(row.progress),
    statusMessage: String(row.status_message),
    etaSeconds: row.eta_seconds === null || row.eta_seconds === undefined ? null : Number(row.eta_seconds),
    totalDurationSec: Number(row.total_duration_sec || 0),
    outputMp4Path: row.output_mp4_path ? String(row.output_mp4_path) : null,
    outputMp3Path: row.output_mp3_path ? String(row.output_mp3_path) : null,
    outputSrtPath: row.output_srt_path ? String(row.output_srt_path) : null,
    outputAssPath: row.output_ass_path ? String(row.output_ass_path) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function rowToScene(row: Record<string, unknown>): SceneRecord {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    orderIndex: Number(row.order_index),
    chapterIndex: Number(row.chapter_index || 1),
    chapterTitle: String(row.chapter_title || 'Chapter 1'),
    narrationNative: String(row.narration_native),
    narrationEnglish: String(row.narration_english || ''),
    narrationTanglish: String(row.narration_tanglish || ''),
    visualPromptEn: String(row.visual_prompt_en),
    stockKeywords: String(row.stock_keywords || ''),
    cameraMotion: String(row.camera_motion || 'zoom_in') as SceneRecord['cameraMotion'],
    sfxCue: String(row.sfx_cue || 'none'),
    mood: String(row.mood || 'cinematic'),
    voice: String(row.voice),
    voiceRate: String(row.voice_rate || '+0%'),
    voicePitch: String(row.voice_pitch || '+0Hz'),
    durationSec: Number(row.duration_sec || 6),
    audioPath: row.audio_path ? String(row.audio_path) : null,
    visualPath: row.visual_path ? String(row.visual_path) : null,
    chunkPath: row.chunk_path ? String(row.chunk_path) : null,
    status: String(row.status || 'pending') as SceneRecord['status'],
    errorMessage: row.error_message ? String(row.error_message) : null,
  };
}

export function createProject(project: ProjectRecord): void {
  const stmt = db.prepare(`
    INSERT INTO projects (
      id, title, idea, video_type, language_code, language_name, voice, aspect_ratio,
      target_duration_minutes, render_mode, visual_style, visual_engine_mode, subtitle_language,
      editor_settings_json, chapters_json, stage, progress, status_message, eta_seconds,
      total_duration_sec, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    project.id,
    project.title,
    project.idea,
    project.videoType,
    project.languageCode,
    project.languageName,
    project.voice,
    project.aspectRatio,
    project.targetDurationMinutes,
    project.renderMode,
    project.visualStyle,
    project.visualEngineMode,
    project.subtitleLanguage,
    JSON.stringify(project.editorSettings),
    JSON.stringify(project.chapters),
    project.stage,
    project.progress,
    project.statusMessage,
    project.etaSeconds,
    project.totalDurationSec,
    project.createdAt,
    project.updatedAt
  );
}

export function listProjects(): ProjectRecord[] {
  const rows = db.prepare(`SELECT * FROM projects ORDER BY created_at DESC`).all() as Record<string, unknown>[];
  return rows.map(rowToProject);
}

export function getProject(projectId: string): ProjectWithScenes | null {
  if (!validateSafeId(projectId)) return null;
  const row = db.prepare(`SELECT * FROM projects WHERE id = ?`).get(projectId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const sceneRows = db
    .prepare(`SELECT * FROM scenes WHERE project_id = ? ORDER BY order_index ASC`)
    .all(projectId) as Record<string, unknown>[];
  return {
    ...rowToProject(row),
    scenes: sceneRows.map(rowToScene),
  };
}

export function updateProjectStatus(
  projectId: string,
  patch: Partial<{
    title: string;
    stage: PipelineStage;
    progress: number;
    statusMessage: string;
    etaSeconds: number | null;
    totalDurationSec: number;
    chapters: ChapterOutline[];
    editorSettings: EditorSettings;
    outputMp4Path: string | null;
    outputMp3Path: string | null;
    outputSrtPath: string | null;
    outputAssPath: string | null;
    errorMessage: string | null;
  }>
): void {
  const sets: string[] = ['updated_at = ?'];
  const values: (string | number | null)[] = [new Date().toISOString()];

  if (patch.title !== undefined) { sets.push('title = ?'); values.push(patch.title); }
  if (patch.stage !== undefined) { sets.push('stage = ?'); values.push(patch.stage); }
  if (patch.progress !== undefined) { sets.push('progress = ?'); values.push(Math.max(0, Math.min(100, Math.round(patch.progress)))); }
  if (patch.statusMessage !== undefined) { sets.push('status_message = ?'); values.push(patch.statusMessage); }
  if (patch.etaSeconds !== undefined) { sets.push('eta_seconds = ?'); values.push(patch.etaSeconds); }
  if (patch.totalDurationSec !== undefined) { sets.push('total_duration_sec = ?'); values.push(patch.totalDurationSec); }
  if (patch.chapters !== undefined) { sets.push('chapters_json = ?'); values.push(JSON.stringify(patch.chapters)); }
  if (patch.editorSettings !== undefined) { sets.push('editor_settings_json = ?'); values.push(JSON.stringify(patch.editorSettings)); }
  if (patch.outputMp4Path !== undefined) { sets.push('output_mp4_path = ?'); values.push(patch.outputMp4Path); }
  if (patch.outputMp3Path !== undefined) { sets.push('output_mp3_path = ?'); values.push(patch.outputMp3Path); }
  if (patch.outputSrtPath !== undefined) { sets.push('output_srt_path = ?'); values.push(patch.outputSrtPath); }
  if (patch.outputAssPath !== undefined) { sets.push('output_ass_path = ?'); values.push(patch.outputAssPath); }
  if (patch.errorMessage !== undefined) { sets.push('error_message = ?'); values.push(patch.errorMessage); }

  values.push(projectId);
  db.prepare(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`).run(...values);
}

export function replaceProjectScenes(projectId: string, scenes: SceneRecord[]): void {
  db.prepare(`DELETE FROM scenes WHERE project_id = ?`).run(projectId);
  const insert = db.prepare(`
    INSERT INTO scenes (
      id, project_id, order_index, chapter_index, chapter_title,
      narration_native, narration_english, narration_tanglish,
      visual_prompt_en, stock_keywords, camera_motion, sfx_cue, mood,
      voice, voice_rate, voice_pitch, duration_sec,
      audio_path, visual_path, chunk_path, status, error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of scenes) {
    insert.run(
      s.id,
      projectId,
      s.orderIndex,
      s.chapterIndex,
      s.chapterTitle,
      s.narrationNative,
      s.narrationEnglish,
      s.narrationTanglish,
      s.visualPromptEn,
      s.stockKeywords,
      s.cameraMotion,
      s.sfxCue,
      s.mood,
      s.voice,
      s.voiceRate,
      s.voicePitch,
      s.durationSec,
      s.audioPath,
      s.visualPath,
      s.chunkPath,
      s.status,
      s.errorMessage ?? null
    );
  }
}

export function getScene(projectId: string, sceneId: string): SceneRecord | null {
  if (!validateSafeId(projectId) || !validateSafeId(sceneId)) return null;
  const row = db
    .prepare(`SELECT * FROM scenes WHERE project_id = ? AND id = ?`)
    .get(projectId, sceneId) as Record<string, unknown> | undefined;
  return row ? rowToScene(row) : null;
}

export function updateScene(
  projectId: string,
  sceneId: string,
  patch: Partial<{
    narrationNative: string;
    narrationEnglish: string;
    narrationTanglish: string;
    visualPromptEn: string;
    stockKeywords: string;
    cameraMotion: SceneRecord['cameraMotion'];
    sfxCue: string;
    mood: string;
    voice: string;
    voiceRate: string;
    voicePitch: string;
    durationSec: number;
    audioPath: string | null;
    visualPath: string | null;
    chunkPath: string | null;
    status: SceneRecord['status'];
    errorMessage: string | null;
  }>
): void {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  if (patch.narrationNative !== undefined) { sets.push('narration_native = ?'); values.push(patch.narrationNative); }
  if (patch.narrationEnglish !== undefined) { sets.push('narration_english = ?'); values.push(patch.narrationEnglish); }
  if (patch.narrationTanglish !== undefined) { sets.push('narration_tanglish = ?'); values.push(patch.narrationTanglish); }
  if (patch.visualPromptEn !== undefined) { sets.push('visual_prompt_en = ?'); values.push(patch.visualPromptEn); }
  if (patch.stockKeywords !== undefined) { sets.push('stock_keywords = ?'); values.push(patch.stockKeywords); }
  if (patch.cameraMotion !== undefined) { sets.push('camera_motion = ?'); values.push(patch.cameraMotion); }
  if (patch.sfxCue !== undefined) { sets.push('sfx_cue = ?'); values.push(patch.sfxCue); }
  if (patch.mood !== undefined) { sets.push('mood = ?'); values.push(patch.mood); }
  if (patch.voice !== undefined) { sets.push('voice = ?'); values.push(patch.voice); }
  if (patch.voiceRate !== undefined) { sets.push('voice_rate = ?'); values.push(patch.voiceRate); }
  if (patch.voicePitch !== undefined) { sets.push('voice_pitch = ?'); values.push(patch.voicePitch); }
  if (patch.durationSec !== undefined) { sets.push('duration_sec = ?'); values.push(patch.durationSec); }
  if (patch.audioPath !== undefined) { sets.push('audio_path = ?'); values.push(patch.audioPath); }
  if (patch.visualPath !== undefined) { sets.push('visual_path = ?'); values.push(patch.visualPath); }
  if (patch.chunkPath !== undefined) { sets.push('chunk_path = ?'); values.push(patch.chunkPath); }
  if (patch.status !== undefined) { sets.push('status = ?'); values.push(patch.status); }
  if (patch.errorMessage !== undefined) { sets.push('error_message = ?'); values.push(patch.errorMessage); }

  if (sets.length === 0) return;
  values.push(projectId, sceneId);
  db.prepare(`UPDATE scenes SET ${sets.join(', ')} WHERE project_id = ? AND id = ?`).run(...values);
}

export function deleteProject(projectId: string): boolean {
  if (!validateSafeId(projectId)) return false;
  const info = db.prepare(`DELETE FROM projects WHERE id = ?`).run(projectId);
  const dir = getProjectDir(projectId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return Number(info.changes) > 0;
}
