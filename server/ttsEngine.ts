import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { getGeminiClient } from './scriptEngine.ts';
import { isValidVoiceShortName } from './voices.ts';

const execFileAsync = promisify(execFile);

export interface TtsResult {
  audioPath: string;
  durationSec: number;
  provider: 'edge-tts' | 'gemini-tts' | 'fallback-synth';
}

function sanitizeRate(rate: string): string {
  return /^[+-]\d{1,2}%$/.test(rate) ? rate : '+0%';
}

function sanitizePitch(pitch: string): string {
  return /^[+-]\d{1,2}Hz$/.test(pitch) ? pitch : '+0Hz';
}

export async function probeAudioDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 15000 }
    );
    const dur = parseFloat(stdout.trim());
    if (Number.isFinite(dur) && dur > 0.3) {
      return Math.round(dur * 100) / 100;
    }
  } catch {
    // fallback below
  }
  return 5.0;
}

async function synthesizeWithEdgeTts(
  text: string,
  voice: string,
  rate: string,
  pitch: string,
  outMp3Path: string
): Promise<boolean> {
  const safeVoice = isValidVoiceShortName(voice) ? voice : 'te-IN-MohanNeural';
  const safeRate = sanitizeRate(rate);
  const safePitch = sanitizePitch(pitch);

  const tts = new MsEdgeTTS();
  await tts.setMetadata(safeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

  const { audioStream } = tts.toStream(text, {
    rate: safeRate,
    pitch: safePitch,
  });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        tts.close();
      } catch {
        // ignore
      }
      reject(new Error('Edge TTS stream timed out'));
    }, 25000);

    const writeStream = fs.createWriteStream(outMp3Path);
    audioStream.on('data', (chunk: Buffer) => {
      writeStream.write(chunk);
    });
    audioStream.on('end', () => {
      clearTimeout(timer);
      writeStream.end(() => resolve());
    });
    audioStream.on('error', (err: Error) => {
      clearTimeout(timer);
      writeStream.destroy();
      reject(err);
    });
    writeStream.on('error', (err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  const stat = fs.existsSync(outMp3Path) ? fs.statSync(outMp3Path) : null;
  return Boolean(stat && stat.size > 1000);
}

async function synthesizeWithGeminiTts(
  text: string,
  voiceHint: string,
  outMp3Path: string
): Promise<boolean> {
  const ai = getGeminiClient();
  if (!ai) return false;

  const isFemale = /Shruti|Swara|Pallavi|Sapna|Sobhana|Ava|Neerja|Sonia|Dalia|Denise|Katja|Elsa|Raquel|Nanami|SunHi|Xiaoxiao|Salma|Svetlana|Emel/i.test(
    voiceHint
  );
  const prebuiltVoice = isFemale ? 'Kore' : 'Charon';

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style: 'Warm, expressive, natural documentary narrator',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: prebuiltVoice },
        },
      },
    },
  });

  const base64Audio =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) return false;

  const tempWav = `${outMp3Path}.tmp.wav`;
  fs.writeFileSync(tempWav, Buffer.from(base64Audio, 'base64'));
  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        tempWav,
        '-ar',
        '44100',
        '-ac',
        '1',
        '-b:a',
        '128k',
        outMp3Path,
      ],
      { timeout: 25000 }
    );
  } finally {
    if (fs.existsSync(tempWav)) fs.unlinkSync(tempWav);
  }

  const stat = fs.existsSync(outMp3Path) ? fs.statSync(outMp3Path) : null;
  return Boolean(stat && stat.size > 1000);
}

async function generateSilentPlaceholderAudio(
  text: string,
  outMp3Path: string
): Promise<void> {
  const wordCount = Math.max(6, text.trim().split(/\s+/).length);
  const estDuration = Math.min(18, Math.max(4, Math.round((wordCount / 2.6) * 10) / 10));
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=44100:cl=mono`,
      '-t',
      String(estDuration),
      '-b:a',
      '128k',
      outMp3Path,
    ],
    { timeout: 15000 }
  );
}

export async function generateSceneVoiceover(params: {
  text: string;
  voice: string;
  rate: string;
  pitch: string;
  outputDir: string;
  sceneId: string;
  trimSilences?: boolean;
}): Promise<TtsResult> {
  const rawMp3 = path.join(params.outputDir, `${params.sceneId}_raw.mp3`);
  const finalMp3 = path.join(params.outputDir, `${params.sceneId}.mp3`);

  let provider: TtsResult['provider'] = 'edge-tts';
  let ok = false;

  // 1. Primary: Unlimited free Microsoft Edge Neural TTS (322+ voices including Telugu Mohan & Shruti)
  try {
    ok = await synthesizeWithEdgeTts(
      params.text,
      params.voice,
      params.rate,
      params.pitch,
      rawMp3
    );
  } catch {
    ok = false;
  }

  // 2. Fallback: Free-tier Gemini 3.8 Flash Lite TTS
  if (!ok) {
    try {
      ok = await synthesizeWithGeminiTts(params.text, params.voice, rawMp3);
      if (ok) provider = 'gemini-tts';
    } catch {
      ok = false;
    }
  }

  // 3. Final safety fallback so rendering never halts in an offline container
  if (!ok) {
    await generateSilentPlaceholderAudio(params.text, rawMp3);
    provider = 'fallback-synth';
  }

  // Normalize sample rate (44.1kHz stereo) + optional AI silence trimming for crisp pacing
  const audioFilters = ['loudnorm=I=-16:TP=-1.5:LRA=11'];
  if (params.trimSilences) {
    audioFilters.unshift(
      'silenceremove=start_periods=1:start_silence=0.15:start_threshold=-42dB:detection=peak,areverse,silenceremove=start_periods=1:start_silence=0.15:start_threshold=-42dB:detection=peak,areverse'
    );
  }

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        rawMp3,
        '-af',
        audioFilters.join(','),
        '-ar',
        '44100',
        '-ac',
        '2',
        '-b:a',
        '160k',
        finalMp3,
      ],
      { timeout: 25000 }
    );
  } catch {
    fs.copyFileSync(rawMp3, finalMp3);
  } finally {
    if (fs.existsSync(rawMp3)) fs.unlinkSync(rawMp3);
  }

  const durationSec = await probeAudioDuration(finalMp3);
  return {
    audioPath: finalMp3,
    durationSec: Math.max(2.5, durationSec),
    provider,
  };
}
