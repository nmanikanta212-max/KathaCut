import fs from 'node:fs';
import path from 'node:path';
import type {
  AspectRatio,
  SceneRecord,
  SubtitleLanguageMode,
  SubtitleStyle,
} from './types.ts';
import { getFontForLocale } from './voices.ts';
import { getDimensionsForAspectRatio } from './visualEngine.ts';

function formatSrtTime(totalSeconds: number): string {
  const ms = Math.max(0, Math.round(totalSeconds * 1000));
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

function formatAssTime(totalSeconds: number): string {
  const cs = Math.max(0, Math.round(totalSeconds * 100));
  const hours = Math.floor(cs / 360000);
  const minutes = Math.floor((cs % 360000) / 6000);
  const seconds = Math.floor((cs % 6000) / 100);
  const centis = cs % 100;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}.${String(centis).padStart(2, '0')}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

function splitCaptionChunks(text: string, maxWordsPerChunk: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWordsPerChunk) return [words.join(' ')];

  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += maxWordsPerChunk) {
    chunks.push(words.slice(i, i + maxWordsPerChunk).join(' '));
  }
  return chunks;
}

function pickSceneCaptionText(
  scene: SceneRecord,
  mode: SubtitleLanguageMode
): { primary: string; secondary?: string } {
  if (mode === 'english') {
    return { primary: scene.narrationEnglish || scene.narrationNative };
  }
  if (mode === 'tanglish') {
    return {
      primary:
        scene.narrationTanglish || scene.narrationEnglish || scene.narrationNative,
    };
  }
  if (mode === 'dual') {
    return {
      primary: scene.narrationNative,
      secondary:
        scene.narrationEnglish && scene.narrationEnglish !== scene.narrationNative
          ? scene.narrationEnglish
          : undefined,
    };
  }
  return { primary: scene.narrationNative };
}

function buildAssHeader(params: {
  width: number;
  height: number;
  fontName: string;
  style: SubtitleStyle;
}): string {
  const isVertical = params.height > params.width;
  const fontSize = isVertical ? 40 : 38;
  const secondarySize = isVertical ? 28 : 26;
  const marginV = isVertical ? 140 : 46;

  // ASS colors are &HAABBGGRR (alpha, blue, green, red)
  let primaryStyleLine = '';
  if (params.style === 'karaoke') {
    // Highlighted warm amber (&H003CA9E5) -> crisp white (&H00FFFFFF)
    primaryStyleLine = `Style: Default,${params.fontName},${fontSize},&H003CA9E5,&H00FFFFFF,&H0010141C,&H96000000,-1,0,0,0,100,100,0,0,1,3,1.5,2,42,42,${marginV},1`;
  } else if (params.style === 'minimal') {
    primaryStyleLine = `Style: Default,${params.fontName},${fontSize - 4},&H00F4F7FB,&H00F4F7FB,&H000A0D12,&H64000000,-1,0,0,0,100,100,0,0,1,2,1,2,42,42,${marginV},1`;
  } else {
    // Cinematic boxed subtitle with soft dark translucent backing
    primaryStyleLine = `Style: Default,${params.fontName},${fontSize},&H00FFFFFF,&H003CA9E5,&H000D1117,&HB40B0E14,-1,0,0,0,100,100,0,0,3,10,0,2,46,46,${marginV},1`;
  }

  const secondaryStyleLine = `Style: Secondary,Noto Sans,${secondarySize},&H00D4DCE8,&H00FFFFFF,&H000D1117,&HA00B0E14,0,0,0,0,100,100,0,0,1,2,1,2,46,46,${Math.max(
    18,
    marginV - 34
  )},1`;

  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${params.width}
PlayResY: ${params.height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${primaryStyleLine}
${secondaryStyleLine}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
}

function buildKaraokeDialogue(text: string, durationSec: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const totalCs = Math.max(40, Math.round(durationSec * 100));
  const perWordCs = Math.max(10, Math.floor(totalCs / words.length));
  return words.map((w) => `{\\kf${perWordCs}}${escapeAssText(w)}`).join(' ');
}

export function generateSceneAssFile(params: {
  scene: SceneRecord;
  languageCode: string;
  aspectRatio: AspectRatio;
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleLanguageMode;
  outputDir: string;
}): string | null {
  if (params.subtitleStyle === 'none') return null;

  const { width, height } = getDimensionsForAspectRatio(params.aspectRatio);
  const fontName =
    params.subtitleMode === 'english' || params.subtitleMode === 'tanglish'
      ? 'Noto Sans'
      : getFontForLocale(params.languageCode);

  const header = buildAssHeader({
    width,
    height,
    fontName,
    style: params.subtitleStyle,
  });

  const { primary, secondary } = pickSceneCaptionText(
    params.scene,
    params.subtitleMode
  );
  const maxWords = params.aspectRatio === '9:16' ? 6 : 10;
  const primaryChunks = splitCaptionChunks(primary, maxWords);
  const secondaryChunks = secondary ? splitCaptionChunks(secondary, maxWords + 2) : [];

  const duration = Math.max(2, params.scene.durationSec);
  const sliceDur = duration / Math.max(1, primaryChunks.length);

  const lines: string[] = [];
  primaryChunks.forEach((chunk, i) => {
    const start = i * sliceDur;
    const end = Math.min(duration, (i + 1) * sliceDur - 0.04);
    const body =
      params.subtitleStyle === 'karaoke'
        ? buildKaraokeDialogue(chunk, end - start)
        : escapeAssText(chunk);
    lines.push(
      `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},Default,,0,0,0,,${body}`
    );

    if (secondaryChunks[i]) {
      lines.push(
        `Dialogue: 0,${formatAssTime(start)},${formatAssTime(
          end
        )},Secondary,,0,0,0,,${escapeAssText(secondaryChunks[i])}`
      );
    }
  });

  const assPath = path.join(params.outputDir, `${params.scene.id}.ass`);
  fs.writeFileSync(assPath, `${header}${lines.join('\n')}\n`, 'utf8');
  return assPath;
}

export function generateMasterSubtitles(params: {
  scenes: SceneRecord[];
  languageCode: string;
  aspectRatio: AspectRatio;
  subtitleStyle: SubtitleStyle;
  subtitleMode: SubtitleLanguageMode;
  outputDir: string;
}): { srtPath: string; assPath: string } {
  const { width, height } = getDimensionsForAspectRatio(params.aspectRatio);
  const fontName =
    params.subtitleMode === 'english' || params.subtitleMode === 'tanglish'
      ? 'Noto Sans'
      : getFontForLocale(params.languageCode);

  const assHeader = buildAssHeader({
    width,
    height,
    fontName,
    style: params.subtitleStyle === 'none' ? 'cinematic' : params.subtitleStyle,
  });

  const srtBlocks: string[] = [];
  const assLines: string[] = [];
  let cursor = 0;
  let srtIndex = 1;

  for (const scene of params.scenes) {
    const { primary, secondary } = pickSceneCaptionText(
      scene,
      params.subtitleMode
    );
    const maxWords = params.aspectRatio === '9:16' ? 6 : 10;
    const chunks = splitCaptionChunks(primary, maxWords);
    const secChunks = secondary ? splitCaptionChunks(secondary, maxWords + 2) : [];
    const duration = Math.max(2, scene.durationSec);
    const sliceDur = duration / Math.max(1, chunks.length);

    chunks.forEach((chunk, i) => {
      const start = cursor + i * sliceDur;
      const end = cursor + (i + 1) * sliceDur - 0.05;
      const secText = secChunks[i] ? `\n${secChunks[i]}` : '';

      srtBlocks.push(
        `${srtIndex}\n${formatSrtTime(start)} --> ${formatSrtTime(
          end
        )}\n${chunk}${secText}\n`
      );
      srtIndex += 1;

      assLines.push(
        `Dialogue: 0,${formatAssTime(start)},${formatAssTime(
          end
        )},Default,,0,0,0,,${escapeAssText(chunk)}`
      );
      if (secChunks[i]) {
        assLines.push(
          `Dialogue: 0,${formatAssTime(start)},${formatAssTime(
            end
          )},Secondary,,0,0,0,,${escapeAssText(secChunks[i])}`
        );
      }
    });

    cursor += duration;
  }

  const srtPath = path.join(params.outputDir, 'master.srt');
  const assPath = path.join(params.outputDir, 'master.ass');

  fs.writeFileSync(srtPath, srtBlocks.join('\n'), 'utf8');
  fs.writeFileSync(assPath, `${assHeader}${assLines.join('\n')}\n`, 'utf8');

  return { srtPath, assPath };
}
