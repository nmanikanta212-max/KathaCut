import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import {
  PROJECTS_ROOT,
  createProject,
  deleteProject,
  getProject,
  getProjectDir,
  getScene,
  listProjects,
  updateProjectStatus,
  updateScene,
  validateSafeId,
} from './server/db.ts';
import { generateSceneVoiceover } from './server/ttsEngine.ts';
import {
  enqueueFullPipeline,
  enqueueRerender,
  isProjectRunning,
  pipelineEvents,
  regenerateSingleSceneAudio,
  regenerateSingleSceneVisual,
} from './server/pipelineWorker.ts';
import type {
  AspectRatio,
  BgmMood,
  CameraMotion,
  ColorGradePreset,
  EditorSettings,
  ProjectRecord,
  SubtitleLanguageMode,
  SubtitleStyle,
  VideoType,
  VisualStyle,
} from './server/types.ts';
import {
  CURATED_VOICES,
  getVoiceByShortName,
  isValidVoiceShortName,
} from './server/voices.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const VALID_VIDEO_TYPES = new Set<VideoType>([
  'documentary',
  'storytelling',
  'shorts',
  'educational',
  'podcast',
  'trailer',
]);
const VALID_ASPECT_RATIOS = new Set<AspectRatio>(['16:9', '9:16', '1:1']);
const VALID_VISUAL_STYLES = new Set<VisualStyle>([
  'cinematic',
  'anime',
  'realistic',
  '3d',
  'stock',
  'mixed',
]);
const VALID_SUBTITLE_MODES = new Set<SubtitleLanguageMode>([
  'native',
  'english',
  'tanglish',
  'dual',
]);
const VALID_SUBTITLE_STYLES = new Set<SubtitleStyle>([
  'cinematic',
  'karaoke',
  'minimal',
  'none',
]);
const VALID_COLOR_GRADES = new Set<ColorGradePreset>([
  'cinematic',
  'moody',
  'vibrant',
  'noir',
  'natural',
]);
const VALID_BGM_MOODS = new Set<BgmMood>([
  'cinematic_ambient',
  'documentary_warm',
  'suspense_drone',
  'lofi_pulse',
  'upbeat_acoustic',
  'none',
]);
const VALID_MOTIONS = new Set<CameraMotion>([
  'zoom_in',
  'zoom_out',
  'pan_left',
  'pan_right',
  'subtle_shake',
  'parallax',
]);

function streamMediaFile(
  req: express.Request,
  res: express.Response,
  filePath: string,
  mimeType: string,
  downloadFilename?: string
) {
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Media asset not found yet' });
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;

  if (downloadFilename) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadFilename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`
    );
  }

  const range = req.headers.range;
  if (range && !downloadFilename) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.status(416).end();
      return;
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
    if (start >= fileSize || start > end) {
      res.status(416).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mimeType,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': mimeType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health & capability info (zero secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      ffmpeg: true,
      fonts: ['Noto Sans Telugu', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Kannada', 'Noto Sans Malayalam', 'Noto Sans'],
      voiceCount: CURATED_VOICES.length,
    });
  });

  // Complete list of 75+ languages & Edge Neural voices (Telugu, Hindi, Tamil, English pinned)
  app.get('/api/voices', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      res.json({ voices: CURATED_VOICES });
      return;
    }
    const filtered = CURATED_VOICES.filter(
      (v) =>
        v.languageName.toLowerCase().includes(q) ||
        v.nativeName.toLowerCase().includes(q) ||
        v.shortName.toLowerCase().includes(q) ||
        v.friendlyName.toLowerCase().includes(q) ||
        v.locale.toLowerCase().includes(q)
    );
    res.json({ voices: filtered });
  });

  // Live neural voice audition sample (cached on disk per voice)
  app.post('/api/voices/preview', async (req, res) => {
    const requestedVoice = String(req.body?.voice || '').trim();
    if (!isValidVoiceShortName(requestedVoice)) {
      res.status(400).json({ error: 'Invalid voice identifier' });
      return;
    }
    const voiceInfo = getVoiceByShortName(requestedVoice);
    const previewDir = path.resolve(PROJECTS_ROOT, '_voice_previews');
    fs.mkdirSync(previewDir, { recursive: true });
    const safeFile = path.resolve(previewDir, `${voiceInfo.shortName}.mp3`);
    if (!safeFile.startsWith(previewDir + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }

    const localePrefix = voiceInfo.locale.toLowerCase().split('-')[0];
    const sampleByLang: Record<string, string> = {
      te: 'నమస్కారం! కథాకట్ స్టూడియోకు స్వాగతం. మీ కథను అద్భుతమైన వీడియోగా మార్చేందుకు సిద్ధంగా ఉన్నాను.',
      hi: 'नमस्ते! कथाकट स्टूडियो में आपका स्वागत है। आइए आपकी कहानी को एक शानदार वीडियो में बदलें।',
      ta: 'வணக்கம்! கதாகட் ஸ்டுடியோவுக்கு வரவேற்கிறோம். உங்கள் கதையை அழகான வீடியோவாக உருவாக்கலாம்.',
      kn: 'ನಮಸ್ಕಾರ! ಕಥಾಕಟ್ ಸ್ಟುಡಿಯೋಗೆ ಸ್ವಾಗತ. ನಿಮ್ಮ ಕಥೆಯನ್ನು ಅದ್ಭುತ ವೀಡಿಯೊ ಆಗಿ ಪರಿವರ್ತಿಸೋಣ.',
      ml: 'നമസ്കാരം! കഥാകട്ട് സ്റ്റുഡിയോയിലേക്ക് സ്വാഗതം. നിങ്ങളുടെ കഥയെ മനോഹരമായ വീഡിയോ ആക്കി മാറ്റാം.',
      es: 'Hola y bienvenido a KathaCut Studio. Estoy listo para narrar tu próxima historia.',
      fr: 'Bonjour et bienvenue dans KathaCut Studio. Je suis prêt à raconter votre histoire.',
      ja: 'こんにちは、カタカットスタジオへようこそ。あなたの物語を映像にしましょう。',
      ko: '안녕하세요, 카타컷 스튜디오에 오신 것을 환영합니다. 멋진 영상을 만들어 보겠습니다.',
    };
    const sampleText =
      sampleByLang[localePrefix] ||
      'Welcome to KathaCut Studio. Ready to narrate your next story with clarity and cinematic pacing.';

    try {
      if (!fs.existsSync(safeFile)) {
        await generateSceneVoiceover({
          text: sampleText,
          voice: voiceInfo.shortName,
          rate: '+0%',
          pitch: '+0Hz',
          outputDir: previewDir,
          sceneId: voiceInfo.shortName,
          trimSilences: true,
        });
      }
      streamMediaFile(req, res, safeFile, 'audio/mpeg');
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Voice preview failed',
      });
    }
  });

  // List all saved projects
  app.get('/api/projects', (_req, res) => {
    res.json({ projects: listProjects() });
  });

  // Create & start a new AI video generation project
  app.post('/api/projects', (req, res) => {
    const body = req.body || {};
    const idea = String(body.idea || '').trim();
    if (idea.length < 4 || idea.length > 2000) {
      res.status(400).json({ error: 'Please enter a video idea between 4 and 2000 characters.' });
      return;
    }

    const videoType: VideoType = VALID_VIDEO_TYPES.has(body.videoType)
      ? body.videoType
      : 'documentary';
    const aspectRatio: AspectRatio = VALID_ASPECT_RATIOS.has(body.aspectRatio)
      ? body.aspectRatio
      : '16:9';
    const visualStyle: VisualStyle = VALID_VISUAL_STYLES.has(body.visualStyle)
      ? body.visualStyle
      : 'cinematic';
    const subtitleLanguage: SubtitleLanguageMode = VALID_SUBTITLE_MODES.has(
      body.subtitleLanguage
    )
      ? body.subtitleLanguage
      : 'native';
    const subtitleStyle: SubtitleStyle = VALID_SUBTITLE_STYLES.has(
      body.subtitleStyle
    )
      ? body.subtitleStyle
      : 'cinematic';
    const colorGrade: ColorGradePreset = VALID_COLOR_GRADES.has(body.colorGrade)
      ? body.colorGrade
      : 'cinematic';
    const bgmMood: BgmMood = VALID_BGM_MOODS.has(body.bgmMood)
      ? body.bgmMood
      : 'cinematic_ambient';

    const requestedVoice = String(body.voice || 'te-IN-MohanNeural');
    const voiceInfo = isValidVoiceShortName(requestedVoice)
      ? getVoiceByShortName(requestedVoice)
      : CURATED_VOICES[0];

    const targetDurationMinutes = Math.max(
      1,
      Math.min(180, Math.round(Number(body.targetDurationMinutes) || 3))
    );
    const renderMode =
      body.renderMode === 'full_longform' ? 'full_longform' : 'studio_cut';
    const visualEngineMode =
      body.visualEngineMode === 'stock'
        ? 'stock'
        : body.visualEngineMode === 'local_comfyui'
          ? 'local_comfyui'
          : 'pollinations';

    const id = `proj_${crypto.randomBytes(5).toString('hex')}`;
    const now = new Date().toISOString();

    const editorSettings: EditorSettings = {
      subtitleStyle,
      subtitleMode: subtitleLanguage,
      colorGrade,
      bgmMood,
      bgmVolume: 0.16,
      autoDucking: true,
      trimSilences: Boolean(body.trimSilences ?? true),
      smartZoom: Boolean(body.smartZoom ?? true),
      speedRamp: 1.0,
      transitionType: 'fade',
    };

    const project: ProjectRecord = {
      id,
      title: idea.length > 64 ? `${idea.slice(0, 61)}...` : idea,
      idea,
      videoType,
      languageCode: voiceInfo.locale,
      languageName: voiceInfo.languageName,
      voice: voiceInfo.shortName,
      aspectRatio,
      targetDurationMinutes,
      renderMode,
      visualStyle,
      visualEngineMode,
      subtitleLanguage,
      editorSettings,
      chapters: [],
      stage: 'queued',
      progress: 2,
      statusMessage: 'Queued for multilingual production pipeline...',
      etaSeconds: 45,
      totalDurationSec: 0,
      outputMp4Path: null,
      outputMp3Path: null,
      outputSrtPath: null,
      outputAssPath: null,
      errorMessage: null,
      createdAt: now,
      updatedAt: now,
    };

    createProject(project);
    enqueueFullPipeline(id);

    const created = getProject(id);
    res.status(201).json({ project: created });
  });

  // Fetch single project with scenes
  app.get('/api/projects/:id', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project, running: isProjectRunning(project.id) });
  });

  // Rename a project
  app.patch('/api/projects/:id', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const title = String(req.body?.title || '').trim();
    if (title.length < 1 || title.length > 140) {
      res.status(400).json({ error: 'Title must be between 1 and 140 characters.' });
      return;
    }
    updateProjectStatus(project.id, { title });
    res.json({ project: getProject(project.id) });
  });

  // Delete a project & clean local files
  app.delete('/api/projects/:id', (req, res) => {
    if (!validateSafeId(req.params.id)) {
      res.status(400).json({ error: 'Invalid project ID' });
      return;
    }
    const ok = deleteProject(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ deleted: true });
  });

  // SSE real-time pipeline progress stream
  app.get('/api/projects/:id/events', (req, res) => {
    const projectId = req.params.id;
    const initial = getProject(projectId);
    if (!initial) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });

    const send = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    send(initial);

    const listener = (updated: unknown) => {
      send(updated);
    };
    pipelineEvents.on(`project:${projectId}`, listener);

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      pipelineEvents.off(`project:${projectId}`, listener);
    });
  });

  // Resume interrupted or failed pipeline from SQLite/disk checkpoint
  app.post('/api/projects/:id/resume', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    enqueueFullPipeline(project.id);
    res.json({ resumed: true, project: getProject(project.id) });
  });

  // Update project-level AI editor settings (subtitles, color grade, BGM, auto-ducking, silence trim, smart zoom, speed ramp)
  app.patch('/api/projects/:id/editor-settings', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const body = req.body || {};
    const next: EditorSettings = {
      ...project.editorSettings,
      subtitleStyle: VALID_SUBTITLE_STYLES.has(body.subtitleStyle)
        ? body.subtitleStyle
        : project.editorSettings.subtitleStyle,
      subtitleMode: VALID_SUBTITLE_MODES.has(body.subtitleMode)
        ? body.subtitleMode
        : project.editorSettings.subtitleMode,
      colorGrade: VALID_COLOR_GRADES.has(body.colorGrade)
        ? body.colorGrade
        : project.editorSettings.colorGrade,
      bgmMood: VALID_BGM_MOODS.has(body.bgmMood)
        ? body.bgmMood
        : project.editorSettings.bgmMood,
      bgmVolume:
        typeof body.bgmVolume === 'number'
          ? Math.max(0.02, Math.min(0.45, body.bgmVolume))
          : project.editorSettings.bgmVolume,
      autoDucking:
        typeof body.autoDucking === 'boolean'
          ? body.autoDucking
          : project.editorSettings.autoDucking,
      trimSilences:
        typeof body.trimSilences === 'boolean'
          ? body.trimSilences
          : project.editorSettings.trimSilences,
      smartZoom:
        typeof body.smartZoom === 'boolean'
          ? body.smartZoom
          : project.editorSettings.smartZoom,
      speedRamp:
        typeof body.speedRamp === 'number'
          ? Math.max(0.85, Math.min(1.25, body.speedRamp))
          : project.editorSettings.speedRamp,
    };

    updateProjectStatus(project.id, { editorSettings: next });
    res.json({ project: getProject(project.id) });
  });

  // Edit an individual scene's narration, visual prompt, voice, pitch, rate, or camera motion
  app.patch('/api/projects/:id/scenes/:sceneId', (req, res) => {
    const projectId = req.params.id;
    const sceneId = req.params.sceneId;
    const scene = getScene(projectId, sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }

    const body = req.body || {};
    const narrationChanged =
      (typeof body.narrationNative === 'string' &&
        body.narrationNative.trim() !== scene.narrationNative) ||
      (typeof body.voice === 'string' && body.voice !== scene.voice) ||
      (typeof body.voiceRate === 'string' && body.voiceRate !== scene.voiceRate) ||
      (typeof body.voicePitch === 'string' && body.voicePitch !== scene.voicePitch);

    const patch: Parameters<typeof updateScene>[2] = {
      chunkPath: null,
    };

    if (typeof body.narrationNative === 'string' && body.narrationNative.trim()) {
      patch.narrationNative = body.narrationNative.trim().slice(0, 1500);
    }
    if (typeof body.narrationEnglish === 'string') {
      patch.narrationEnglish = body.narrationEnglish.trim().slice(0, 1500);
    }
    if (typeof body.narrationTanglish === 'string') {
      patch.narrationTanglish = body.narrationTanglish.trim().slice(0, 1500);
    }
    if (typeof body.visualPromptEn === 'string' && body.visualPromptEn.trim()) {
      patch.visualPromptEn = body.visualPromptEn.trim().slice(0, 1000);
    }
    if (typeof body.cameraMotion === 'string' && VALID_MOTIONS.has(body.cameraMotion as CameraMotion)) {
      patch.cameraMotion = body.cameraMotion as CameraMotion;
    }
    if (typeof body.voice === 'string' && isValidVoiceShortName(body.voice)) {
      patch.voice = body.voice;
    }
    if (typeof body.voiceRate === 'string' && /^[+-]\d{1,2}%$/.test(body.voiceRate)) {
      patch.voiceRate = body.voiceRate;
    }
    if (typeof body.voicePitch === 'string' && /^[+-]\d{1,2}Hz$/.test(body.voicePitch)) {
      patch.voicePitch = body.voicePitch;
    }

    if (narrationChanged) {
      patch.audioPath = null;
      patch.status = 'pending';
    }

    updateScene(projectId, sceneId, patch);
    res.json({ project: getProject(projectId) });
  });

  // Regenerate visual or voiceover for a single scene
  app.post('/api/projects/:id/scenes/:sceneId/regenerate', async (req, res) => {
    const { id, sceneId } = req.params;
    const target = req.body?.target === 'audio' ? 'audio' : 'visual';
    try {
      const updated =
        target === 'audio'
          ? await regenerateSingleSceneAudio(id, sceneId)
          : await regenerateSingleSceneVisual(id, sceneId);
      if (!updated) {
        res.status(404).json({ error: 'Project or scene not found' });
        return;
      }
      res.json({ project: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Regeneration failed',
      });
    }
  });

  // Trigger FFmpeg re-render after editor adjustments
  app.post('/api/projects/:id/render', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const rebuildAllChunks = Boolean(req.body?.rebuildAllChunks ?? true);
    enqueueRerender(project.id, { rebuildAllChunks });
    res.json({ started: true, project: getProject(project.id) });
  });

  // Serve scene visual thumbnail
  app.get('/api/projects/:id/scenes/:sceneId/visual', (req, res) => {
    const scene = getScene(req.params.id, req.params.sceneId);
    if (!scene?.visualPath) {
      res.status(404).json({ error: 'Visual not ready' });
      return;
    }
    const baseDir = getProjectDir(req.params.id);
    const resolved = path.resolve(scene.visualPath);
    if (!resolved.startsWith(baseDir + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }
    streamMediaFile(req, res, resolved, 'image/jpeg');
  });

  // Serve scene audio preview
  app.get('/api/projects/:id/scenes/:sceneId/audio', (req, res) => {
    const scene = getScene(req.params.id, req.params.sceneId);
    if (!scene?.audioPath) {
      res.status(404).json({ error: 'Audio not ready' });
      return;
    }
    const baseDir = getProjectDir(req.params.id);
    const resolved = path.resolve(scene.audioPath);
    if (!resolved.startsWith(baseDir + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }
    streamMediaFile(req, res, resolved, 'audio/mpeg');
  });

  // Stream master video for in-browser player (supports HTTP Range seeking for iOS/Android/desktop)
  app.get('/api/projects/:id/video', (req, res) => {
    const project = getProject(req.params.id);
    if (!project?.outputMp4Path) {
      res.status(404).json({ error: 'Final video not rendered yet' });
      return;
    }
    const baseDir = getProjectDir(req.params.id);
    const resolved = path.resolve(project.outputMp4Path);
    if (!resolved.startsWith(baseDir + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }
    streamMediaFile(req, res, resolved, 'video/mp4');
  });

  // One-click download endpoints for MP4, MP3, SRT, ASS
  app.get('/api/projects/:id/download/:artifact', (req, res) => {
    const project = getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const artifact = req.params.artifact;
    const baseDir = getProjectDir(req.params.id);

    const map: Record<string, { filePath: string | null; mime: string; ext: string }> = {
      mp4: { filePath: project.outputMp4Path, mime: 'video/mp4', ext: 'mp4' },
      mp3: { filePath: project.outputMp3Path, mime: 'audio/mpeg', ext: 'mp3' },
      srt: { filePath: project.outputSrtPath, mime: 'application/x-subrip; charset=utf-8', ext: 'srt' },
      ass: { filePath: project.outputAssPath, mime: 'text/plain; charset=utf-8', ext: 'ass' },
    };

    const entry = map[artifact];
    if (!entry || !entry.filePath) {
      res.status(404).json({ error: 'Requested export artifact is not available yet' });
      return;
    }
    const resolved = path.resolve(entry.filePath);
    if (!resolved.startsWith(baseDir + path.sep)) {
      res.status(403).json({ error: 'Forbidden path' });
      return;
    }

    const safeSlug = project.id;
    streamMediaFile(req, res, resolved, entry.mime, `kathacut_${safeSlug}.${entry.ext}`);
  });

  // Inspect standalone Python FastAPI Local Pipeline Kit files
  app.get('/api/local-kit', (_req, res) => {
    const kitRoot = path.resolve(process.cwd(), 'backend_python');
    if (!fs.existsSync(kitRoot)) {
      res.json({ files: [] });
      return;
    }
    const allowed = [
      'main.py',
      'script_engine.py',
      'tts_engine.py',
      'visual_engine.py',
      'caption_engine.py',
      'editor_engine.py',
      'requirements.txt',
      'README_LOCAL_SETUP.md',
    ];
    const files = allowed
      .filter((name) => fs.existsSync(path.join(kitRoot, name)))
      .map((name) => ({
        name,
        content: fs.readFileSync(path.join(kitRoot, name), 'utf8'),
      }));
    res.json({ files });
  });

  // Frontend serving: Vite dev middleware in development, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KathaCut Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KathaCut server:', err);
  process.exit(1);
});
