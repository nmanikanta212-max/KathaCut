import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { FONTS_ROOT } from './db.ts';
import type {
  AspectRatio,
  BgmMood,
  CameraMotion,
  ColorGradePreset,
  EditorSettings,
  SceneRecord,
} from './types.ts';
import { generateSceneAssFile, generateMasterSubtitles } from './captionEngine.ts';
import { getDimensionsForAspectRatio } from './visualEngine.ts';

const execFileAsync = promisify(execFile);

function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

function getColorGradeFilter(preset: ColorGradePreset): string {
  switch (preset) {
    case 'cinematic':
      return 'eq=contrast=1.08:saturation=1.10:brightness=-0.015,colorbalance=rs=-0.02:gs=0.01:bs=0.04:rh=0.04:gh=0.01:bh=-0.02';
    case 'moody':
      return 'eq=contrast=1.15:saturation=0.82:brightness=-0.05,colorbalance=rs=-0.04:gs=-0.01:bs=0.06';
    case 'vibrant':
      return 'eq=contrast=1.08:saturation=1.28:brightness=0.01';
    case 'noir':
      return 'hue=s=0,eq=contrast=1.26:brightness=-0.04';
    case 'natural':
    default:
      return 'eq=contrast=1.02:saturation=1.03';
  }
}

function getCameraMotionFilter(
  motion: CameraMotion,
  width: number,
  height: number,
  frames: number,
  smartZoom: boolean
): string {
  const fps = 24;
  const maxZoom = smartZoom ? 1.18 : 1.12;
  const step = ((maxZoom - 1) / Math.max(1, frames)).toFixed(5);

  // Prescale image slightly larger so zoompan stays silky smooth with zero edge jitter
  const scaleUpW = Math.round(width * 1.25);
  const scaleUpH = Math.round(height * 1.25);
  const baseScale = `scale=${scaleUpW}:${scaleUpH}:force_original_aspect_ratio=increase,crop=${scaleUpW}:${scaleUpH}`;

  switch (motion) {
    case 'zoom_out':
      return `${baseScale},zoompan=z='max(${maxZoom.toFixed(
        2
      )}-on*${step},1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    case 'pan_left':
      return `${baseScale},zoompan=z='1.12':x='max(0,(iw-iw/zoom)*(1-on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    case 'pan_right':
      return `${baseScale},zoompan=z='1.12':x='min(iw-iw/zoom,(iw-iw/zoom)*(on/${frames}))':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    case 'subtle_shake':
      return `${baseScale},zoompan=z='1.08':x='iw/2-(iw/zoom/2)+sin(on*0.25)*8':y='ih/2-(ih/zoom/2)+cos(on*0.18)*5':d=${frames}:s=${width}x${height}:fps=${fps}`;
    case 'parallax':
      return `${baseScale},zoompan=z='min(1.0+on*${step},${maxZoom.toFixed(
        2
      )})':x='(iw-iw/zoom)*(on/${frames})*0.6':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
    case 'zoom_in':
    default:
      return `${baseScale},zoompan=z='min(1.0+on*${step},${maxZoom.toFixed(
        2
      )})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
  }
}

export async function renderSceneChunk(params: {
  scene: SceneRecord;
  languageCode: string;
  aspectRatio: AspectRatio;
  editorSettings: EditorSettings;
  chunksDir: string;
  subtitlesDir: string;
}): Promise<string> {
  const { scene, aspectRatio, editorSettings } = params;
  if (!scene.visualPath || !fs.existsSync(scene.visualPath)) {
    throw new Error(`Visual asset missing for scene ${scene.id}`);
  }
  if (!scene.audioPath || !fs.existsSync(scene.audioPath)) {
    throw new Error(`Audio asset missing for scene ${scene.id}`);
  }

  const { width, height } = getDimensionsForAspectRatio(aspectRatio);
  const fps = 24;
  const speed = Math.max(0.85, Math.min(1.25, editorSettings.speedRamp || 1.0));
  const effectiveDuration = Math.max(2.2, scene.durationSec / speed);
  const frames = Math.max(fps * 2, Math.ceil(effectiveDuration * fps));

  // Generate scene-local Unicode ASS subtitle file (Noto Sans Telugu & global Noto scripts)
  const sceneAssPath = generateSceneAssFile({
    scene: { ...scene, durationSec: effectiveDuration },
    languageCode: params.languageCode,
    aspectRatio,
    subtitleStyle: editorSettings.subtitleStyle,
    subtitleMode: editorSettings.subtitleMode,
    outputDir: params.subtitlesDir,
  });

  const vfSteps: string[] = [
    getCameraMotionFilter(
      scene.cameraMotion,
      width,
      height,
      frames,
      editorSettings.smartZoom
    ),
    getColorGradeFilter(editorSettings.colorGrade),
    `fade=t=in:st=0:d=0.35`,
    `fade=t=out:st=${Math.max(0.4, effectiveDuration - 0.35).toFixed(2)}:d=0.35`,
  ];

  if (sceneAssPath && fs.existsSync(sceneAssPath)) {
    vfSteps.push(
      `ass=filename='${escapeFfmpegFilterPath(
        sceneAssPath
      )}':fontsdir='${escapeFfmpegFilterPath(FONTS_ROOT)}'`
    );
  }
  vfSteps.push('format=yuv420p');

  const outChunkPath = path.join(params.chunksDir, `${scene.id}.mp4`);
  const audioFilter =
    Math.abs(speed - 1.0) > 0.01 ? `atempo=${speed.toFixed(2)},aresample=44100` : 'aresample=44100';

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-loop',
      '1',
      '-framerate',
      String(fps),
      '-i',
      scene.visualPath,
      '-i',
      scene.audioPath,
      '-vf',
      vfSteps.join(','),
      '-af',
      audioFilter,
      '-t',
      effectiveDuration.toFixed(2),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-r',
      String(fps),
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ac',
      '2',
      '-ar',
      '44100',
      '-movflags',
      '+faststart',
      '-shortest',
      outChunkPath,
    ],
    { timeout: 120000 }
  );

  return outChunkPath;
}

async function synthesizeRoyaltyFreeBgm(
  mood: BgmMood,
  durationSec: number,
  outWavPath: string
): Promise<boolean> {
  if (mood === 'none') return false;
  const dur = Math.max(3, Math.ceil(durationSec) + 2);

  // Synthesize warm musical ambient drones/chords procedurally with FFmpeg (100% free & copyright-safe)
  const exprByMood: Record<Exclude<BgmMood, 'none'>, string> = {
    cinematic_ambient:
      '0.16*sin(2*PI*110*t)+0.11*sin(2*PI*164.81*t)+0.09*sin(2*PI*220*t)+0.06*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.18*t))',
    documentary_warm:
      '0.15*sin(2*PI*130.81*t)+0.11*sin(2*PI*196*t)+0.09*sin(2*PI*261.63*t)*(0.6+0.4*sin(2*PI*0.25*t))',
    suspense_drone:
      '0.18*sin(2*PI*73.42*t)+0.12*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*0.12*t))+0.07*sin(2*PI*155.56*t)',
    lofi_pulse:
      '0.14*sin(2*PI*174.61*t)+0.10*sin(2*PI*220*t)+0.08*sin(2*PI*261.63*t)*(0.5+0.5*sin(2*PI*1.2*t))',
    upbeat_acoustic:
      '0.14*sin(2*PI*196*t)+0.10*sin(2*PI*246.94*t)+0.09*sin(2*PI*293.66*t)*(0.55+0.45*sin(2*PI*1.6*t))',
  };

  const expr = exprByMood[mood];
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `aevalsrc=${expr}:s=44100:d=${dur}`,
      '-af',
      `lowpass=f=950,aecho=0.7:0.6:60:0.3,afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(
        1,
        dur - 2
      )}:d=2`,
      '-ac',
      '2',
      outWavPath,
    ],
    { timeout: 30000 }
  );

  return fs.existsSync(outWavPath);
}

export async function stitchAndMasterProject(params: {
  scenes: SceneRecord[];
  languageCode: string;
  aspectRatio: AspectRatio;
  editorSettings: EditorSettings;
  chunksDir: string;
  subtitlesDir: string;
  outputDir: string;
}): Promise<{
  mp4Path: string;
  mp3Path: string;
  srtPath: string;
  assPath: string;
  totalDurationSec: number;
}> {
  const validChunks = params.scenes
    .map((s) => s.chunkPath)
    .filter((p): p is string => Boolean(p && fs.existsSync(p)));

  if (validChunks.length === 0) {
    throw new Error('No rendered scene chunks available to stitch.');
  }

  // 1. Chunked low-RAM FFmpeg concat list (-c copy)
  const concatListPath = path.join(params.chunksDir, 'concat_list.txt');
  const concatLines = validChunks.map(
    (p) => `file '${p.replace(/'/g, "'\\''")}'`
  );
  fs.writeFileSync(concatListPath, concatLines.join('\n') + '\n', 'utf8');

  const stitchedRawMp4 = path.join(params.outputDir, 'stitched_raw.mp4');
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      stitchedRawMp4,
    ],
    { timeout: 90000 }
  );

  const speed = Math.max(0.85, Math.min(1.25, params.editorSettings.speedRamp || 1.0));
  const scaledScenes = params.scenes.map((s) => ({
    ...s,
    durationSec: Math.max(2.2, s.durationSec / speed),
  }));
  const totalDurationSec = scaledScenes.reduce((acc, s) => acc + s.durationSec, 0);

  // 2. Generate master SRT + ASS subtitle artifacts
  const { srtPath, assPath } = generateMasterSubtitles({
    scenes: scaledScenes,
    languageCode: params.languageCode,
    aspectRatio: params.aspectRatio,
    subtitleStyle: params.editorSettings.subtitleStyle,
    subtitleMode: params.editorSettings.subtitleMode,
    outputDir: params.subtitlesDir,
  });

  // 3. Mix royalty-free BGM with FFmpeg sidechaincompress auto-ducking (keeps video stream copied = instant!)
  const finalMp4Path = path.join(params.outputDir, 'final_video.mp4');
  const bgmPath = path.join(params.outputDir, 'bgm_track.wav');

  const hasBgm = await synthesizeRoyaltyFreeBgm(
    params.editorSettings.bgmMood,
    totalDurationSec,
    bgmPath
  );

  if (hasBgm) {
    const bgmVol = Math.max(0.04, Math.min(0.4, params.editorSettings.bgmVolume || 0.16));
    const filterComplex = params.editorSettings.autoDucking
      ? `[0:a]asplit=2[vo_main][vo_sc];[1:a]volume=${bgmVol.toFixed(
          2
        )}[bgm_v];[bgm_v][vo_sc]sidechaincompress=threshold=0.02:ratio=7:attack=25:release=350[bgm_ducked];[vo_main][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-15:TP=-1.5:LRA=11[aout]`
      : `[1:a]volume=${bgmVol.toFixed(
          2
        )}[bgm_v];[0:a][bgm_v]amix=inputs=2:duration=first:dropout_transition=2[aout]`;

    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          stitchedRawMp4,
          '-i',
          bgmPath,
          '-filter_complex',
          filterComplex,
          '-map',
          '0:v',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-movflags',
          '+faststart',
          '-shortest',
          finalMp4Path,
        ],
        { timeout: 90000 }
      );
    } catch {
      fs.copyFileSync(stitchedRawMp4, finalMp4Path);
    } finally {
      if (fs.existsSync(bgmPath)) fs.unlinkSync(bgmPath);
    }
  } else {
    fs.copyFileSync(stitchedRawMp4, finalMp4Path);
  }

  if (fs.existsSync(stitchedRawMp4)) fs.unlinkSync(stitchedRawMp4);

  // 4. Extract standalone downloadable MP3 master audio track
  const finalMp3Path = path.join(params.outputDir, 'master_audio.mp3');
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      finalMp4Path,
      '-vn',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      finalMp3Path,
    ],
    { timeout: 45000 }
  );

  return {
    mp4Path: finalMp4Path,
    mp3Path: finalMp3Path,
    srtPath,
    assPath,
    totalDurationSec: Math.round(totalDurationSec * 10) / 10,
  };
}
