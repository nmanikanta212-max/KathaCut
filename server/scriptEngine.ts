import { GoogleGenAI, Type } from '@google/genai';
import type {
  CameraMotion,
  ChapterOutline,
  ProjectRecord,
  SceneRecord,
  VideoType,
  VisualStyle,
} from './types.ts';

let aiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const VIDEO_TYPE_GUIDANCE: Record<VideoType, string> = {
  documentary:
    'Authoritative, deeply researched YouTube documentary style. Open with an atmospheric hook, build historical/scientific context, use vivid visual metaphors and measured dramatic pauses.',
  storytelling:
    'Immersive narrative cinema (horror, mystery, sci-fi, or anime drama). Build tension, sensory atmosphere, character emotion, and cinematic cliffhangers between scenes.',
  shorts:
    'High-retention vertical short/reel pacing. Instant scroll-stopping hook in the first 3 seconds, punchy energetic sentences, rapid visual variety, strong payoff.',
  educational:
    'Crystal-clear explainer & listicle structure. Break complex concepts into intuitive analogies, numbered takeaways, and crisp illustrative diagrams/visuals.',
  podcast:
    'Warm, conversational audio-essay & podcast visualizer tone. Thoughtful reflections, engaging storytelling cadence, calm ambient visual scenery.',
  trailer:
    'High-impact cinematic trailer rhythm. Short dramatic voiceover statements, rising stakes, sweeping epic visual reveals, unforgettable closing line.',
};

const STYLE_VISUAL_DIRECTIVE: Record<VisualStyle, string> = {
  cinematic: '35mm anamorphic cinema still, dramatic chiaroscuro natural lighting, volumetric atmosphere, rich film color grading, no text, no watermarks',
  anime: 'High-craft hand-painted studio anime film background art, expressive lighting, detailed sky and architecture, Makoto Shinkai inspired cinema aesthetic, no text',
  realistic: 'Photorealistic 70mm IMAX documentary photography, natural authentic textures, crisp depth of field, raw cinematic realism, no text',
  '3d': 'Clean architectural 3D cinema render, physically-based materials, moody studio rim lighting, intricate geometric detail, no text',
  stock: 'Clean broadcast-grade editorial documentary wide shot, natural daylight, authentic real-world location photography, no text',
  mixed: 'Dynamic editorial documentary frame blending cinematic photography with atmospheric dramatic lighting, high visual clarity, no text',
};

const VALID_MOTIONS: CameraMotion[] = [
  'zoom_in',
  'zoom_out',
  'pan_left',
  'pan_right',
  'subtle_shake',
  'parallax',
];

function sanitizeMotion(motion: string): CameraMotion {
  return (VALID_MOTIONS.includes(motion as CameraMotion)
    ? motion
    : 'zoom_in') as CameraMotion;
}

async function generateWithOllama(prompt: string): Promise<string | null> {
  const baseUrl = process.env.OLLAMA_BASE_URL?.trim();
  if (!baseUrl) return null;
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const model = process.env.OLLAMA_MODEL?.trim() || 'qwen2.5:7b';
    const resp = await fetch(`${parsed.origin}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        format: 'json',
        stream: false,
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { response?: string };
    return data.response ?? null;
  } catch {
    return null;
  }
}

export interface GeneratedScriptResult {
  title: string;
  chapters: ChapterOutline[];
  scenes: SceneRecord[];
}

export async function generateMultilingualScript(
  project: ProjectRecord,
  onProgress?: (msg: string, pct: number) => void
): Promise<GeneratedScriptResult> {
  const ai = getGeminiClient();
  const isTelugu = project.languageCode.toLowerCase().startsWith('te');
  const isLongForm = project.targetDurationMinutes >= 10;

  // Chapter count scales realistically from 1 min (1 chapter) up to 180 min (24 chapters).
  const totalChapters =
    project.targetDurationMinutes <= 3
      ? 1
      : project.targetDurationMinutes <= 15
        ? Math.min(4, Math.ceil(project.targetDurationMinutes / 3))
        : Math.min(24, Math.max(5, Math.ceil(project.targetDurationMinutes / 8)));

  // Determine how many scenes to expand and render right now:
  // In "studio_cut" mode, we always produce the complete master chapter outline (1–24 chapters)
  // and render a tight, high-impact sequence of 4–8 scenes so the user gets a real downloadable MP4 swiftly.
  // In "full_longform" mode, we expand more chapters & scenes in chunks with disk checkpointing.
  const scenesToGenerate =
    project.renderMode === 'full_longform'
      ? Math.min(36, Math.max(6, Math.round(project.targetDurationMinutes * 2)))
      : project.targetDurationMinutes <= 2
        ? 4
        : project.targetDurationMinutes <= 10
          ? 6
          : 8;

  const languageRules = isTelugu
    ? `CRITICAL TELUGU NATURALNESS RULES:
- Write 'narrationNative' in rich, natural, conversational spoken Telugu script (తెలుగు) — like a top Telugu YouTube storyteller or documentary host (e.g., natural phrasing, emotional rhythm, clear spoken vocabulary).
- NEVER write stiff, robotic, literal word-for-word English translations.
- Also provide 'narrationTanglish' (natural Telugu written in readable English phonetic letters for Tanglish caption mode) and 'narrationEnglish' (fluent English subtitle translation).
- ALWAYS write 'visualPromptEn' and 'stockKeywords' strictly in vivid, detailed ENGLISH so AI image & stock visual engines generate accurate frames.`
    : `CRITICAL BILINGUAL PIPELINE RULES:
- Write 'narrationNative' in natural, conversational ${project.languageName} (${project.languageCode}) using its authentic native script. Avoid stiff literal translation.
- Write 'narrationEnglish' as a fluent English subtitle version.
- Write 'narrationTanglish' as a Romanized phonetic subtitle version (or concise clean English if ${project.languageName} already uses Latin script).
- ALWAYS write 'visualPromptEn' and 'stockKeywords' strictly in vivid, detailed ENGLISH.`;

  const systemInstruction = `You are KathaCut's Lead Multilingual Film Director & Scriptwriter.
Video Format: ${VIDEO_TYPE_GUIDANCE[project.videoType]}
Visual Aesthetic Directive: ${STYLE_VISUAL_DIRECTIVE[project.visualStyle]}
Target Aspect Ratio: ${project.aspectRatio}
Target Duration: ${project.targetDurationMinutes} minutes (${totalChapters} master chapters).
${languageRules}

Every scene narration should be 2 to 3 engaging spoken sentences (~20-35 words) that flow seamlessly into the next scene.
For each scene, choose the best cameraMotion from: zoom_in, zoom_out, pan_left, pan_right, subtle_shake, parallax.
For sfxCue choose from: none, whoosh, riser, chime, impact, ambience.`;

  onProgress?.(
    isLongForm
      ? `Drafting ${totalChapters}-chapter master outline in ${project.languageName}...`
      : `Writing natural ${project.languageName} script and English visual storyboard...`,
    12
  );

  // Try Ollama first if explicitly configured via OLLAMA_BASE_URL
  const ollamaPrompt = `${systemInstruction}\n\nUser Video Idea: "${project.idea}"\n\nReturn strictly valid JSON with keys: title (string), chapters (array of {chapterIndex, title, summary, targetMinutes} with ${totalChapters} items), and scenes (array of ${scenesToGenerate} items with {chapterIndex, chapterTitle, narrationNative, narrationEnglish, narrationTanglish, visualPromptEn, stockKeywords, cameraMotion, sfxCue, mood}).`;

  let parsedPayload: {
    title: string;
    chapters: ChapterOutline[];
    scenes: Array<{
      chapterIndex: number;
      chapterTitle: string;
      narrationNative: string;
      narrationEnglish: string;
      narrationTanglish: string;
      visualPromptEn: string;
      stockKeywords: string;
      cameraMotion: string;
      sfxCue: string;
      mood: string;
    }>;
  } | null = null;

  const ollamaRaw = await generateWithOllama(ollamaPrompt);
  if (ollamaRaw) {
    try {
      parsedPayload = JSON.parse(ollamaRaw);
    } catch {
      parsedPayload = null;
    }
  }

  if (!parsedPayload) {
    if (!ai) {
      throw new Error(
        'No LLM provider configured. Set GEMINI_API_KEY in Settings > Secrets or configure OLLAMA_BASE_URL.'
      );
    }

    // Step 1: For long-form (> 10 min), generate master chapter outline first, then expand chapters!
    let chapters: ChapterOutline[] = [];
    let generatedTitle = project.idea.slice(0, 68);

    if (isLongForm) {
      const outlineResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a compelling video title (in ${project.languageName}) and a structured ${totalChapters}-chapter outline for a ${project.targetDurationMinutes}-minute ${project.videoType} video about: "${project.idea}".`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapterIndex: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    targetMinutes: { type: Type.NUMBER },
                  },
                  required: ['chapterIndex', 'title', 'summary', 'targetMinutes'],
                },
              },
            },
            required: ['title', 'chapters'],
          },
        },
      });

      const outlineData = JSON.parse((outlineResponse.text ?? '{}').trim()) as {
        title?: string;
        chapters?: ChapterOutline[];
      };
      if (outlineData.title) generatedTitle = outlineData.title;
      if (Array.isArray(outlineData.chapters) && outlineData.chapters.length > 0) {
        chapters = outlineData.chapters;
      }

      onProgress?.(
        `Expanding ${chapters.length} chapters into timed scenes (${scenesToGenerate} scenes)...`,
        22
      );

      // Recursive chapter batch expansion (up to 10 scenes per batch to keep output ultra-reliable)
      const allScenes: Array<{
        chapterIndex: number;
        chapterTitle: string;
        narrationNative: string;
        narrationEnglish: string;
        narrationTanglish: string;
        visualPromptEn: string;
        stockKeywords: string;
        cameraMotion: string;
        sfxCue: string;
        mood: string;
      }> = [];

      const batchSize = 8;
      const totalBatches = Math.ceil(scenesToGenerate / batchSize);
      for (let b = 0; b < totalBatches; b++) {
        const count = Math.min(batchSize, scenesToGenerate - allScenes.length);
        const chapterSlice = chapters.slice(
          Math.floor((b / totalBatches) * chapters.length),
          Math.max(1, Math.ceil(((b + 1) / totalBatches) * chapters.length))
        );
        const batchResp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Video Idea: "${project.idea}"
Video Title: "${generatedTitle}"
Expand these chapters into exactly ${count} consecutive cinematic scenes:
${JSON.stringify(chapterSlice)}
Ensure natural ${project.languageName} narration and vivid English visual prompts matching the ${project.visualStyle} style.`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      chapterIndex: { type: Type.INTEGER },
                      chapterTitle: { type: Type.STRING },
                      narrationNative: { type: Type.STRING },
                      narrationEnglish: { type: Type.STRING },
                      narrationTanglish: { type: Type.STRING },
                      visualPromptEn: { type: Type.STRING },
                      stockKeywords: { type: Type.STRING },
                      cameraMotion: { type: Type.STRING },
                      sfxCue: { type: Type.STRING },
                      mood: { type: Type.STRING },
                    },
                    required: [
                      'chapterIndex',
                      'chapterTitle',
                      'narrationNative',
                      'narrationEnglish',
                      'narrationTanglish',
                      'visualPromptEn',
                      'stockKeywords',
                      'cameraMotion',
                      'sfxCue',
                      'mood',
                    ],
                  },
                },
              },
              required: ['scenes'],
            },
          },
        });
        const batchJson = JSON.parse((batchResp.text ?? '{}').trim()) as {
          scenes?: typeof allScenes;
        };
        if (Array.isArray(batchJson.scenes)) {
          allScenes.push(...batchJson.scenes);
        }
      }

      parsedPayload = {
        title: generatedTitle,
        chapters,
        scenes: allScenes,
      };
    } else {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a complete ${project.videoType} video script for the idea: "${project.idea}".
Create ${totalChapters} chapter(s) and exactly ${scenesToGenerate} tightly paced scenes.
Write the title and narrationNative in natural conversational ${project.languageName}.
Always write visualPromptEn and stockKeywords in vivid English optimized for ${project.visualStyle} visuals.`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapterIndex: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    targetMinutes: { type: Type.NUMBER },
                  },
                  required: ['chapterIndex', 'title', 'summary', 'targetMinutes'],
                },
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapterIndex: { type: Type.INTEGER },
                    chapterTitle: { type: Type.STRING },
                    narrationNative: { type: Type.STRING },
                    narrationEnglish: { type: Type.STRING },
                    narrationTanglish: { type: Type.STRING },
                    visualPromptEn: { type: Type.STRING },
                    stockKeywords: { type: Type.STRING },
                    cameraMotion: { type: Type.STRING },
                    sfxCue: { type: Type.STRING },
                    mood: { type: Type.STRING },
                  },
                  required: [
                    'chapterIndex',
                    'chapterTitle',
                    'narrationNative',
                    'narrationEnglish',
                    'narrationTanglish',
                    'visualPromptEn',
                    'stockKeywords',
                    'cameraMotion',
                    'sfxCue',
                    'mood',
                  ],
                },
              },
            },
            required: ['title', 'chapters', 'scenes'],
          },
        },
      });

      parsedPayload = JSON.parse((response.text ?? '{}').trim());
    }
  }

  if (!parsedPayload || !Array.isArray(parsedPayload.scenes) || parsedPayload.scenes.length === 0) {
    throw new Error('Script engine returned an empty storyboard. Please try refining your video idea.');
  }

  const scenes: SceneRecord[] = parsedPayload.scenes.map((raw, idx) => ({
    id: `scene_${String(idx + 1).padStart(3, '0')}`,
    projectId: project.id,
    orderIndex: idx,
    chapterIndex: Number(raw.chapterIndex || 1),
    chapterTitle: String(raw.chapterTitle || `Chapter ${raw.chapterIndex || 1}`),
    narrationNative: String(raw.narrationNative || '').trim(),
    narrationEnglish: String(raw.narrationEnglish || raw.narrationNative || '').trim(),
    narrationTanglish: String(raw.narrationTanglish || raw.narrationEnglish || '').trim(),
    visualPromptEn: `${String(raw.visualPromptEn || '').trim()}, ${STYLE_VISUAL_DIRECTIVE[project.visualStyle]}`,
    stockKeywords: String(raw.stockKeywords || 'cinematic landscape').trim(),
    cameraMotion: sanitizeMotion(String(raw.cameraMotion || 'zoom_in')),
    sfxCue: String(raw.sfxCue || 'none').toLowerCase(),
    mood: String(raw.mood || 'cinematic'),
    voice: project.voice,
    voiceRate: '+0%',
    voicePitch: '+0Hz',
    durationSec: 6,
    audioPath: null,
    visualPath: null,
    chunkPath: null,
    status: 'pending',
    errorMessage: null,
  }));

  const chapters: ChapterOutline[] =
    Array.isArray(parsedPayload.chapters) && parsedPayload.chapters.length > 0
      ? parsedPayload.chapters
      : [
          {
            chapterIndex: 1,
            title: parsedPayload.title || project.title,
            summary: project.idea,
            targetMinutes: project.targetDurationMinutes,
          },
        ];

  return {
    title: parsedPayload.title?.trim() || project.title,
    chapters,
    scenes,
  };
}
