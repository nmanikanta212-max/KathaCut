import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AspectRatio, VisualStyle } from './types.ts';

const execFileAsync = promisify(execFile);

export function getDimensionsForAspectRatio(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  if (aspectRatio === '9:16') return { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return { width: 960, height: 960 };
  return { width: 1280, height: 720 };
}

function getBundledStudioPlates(): string[] {
  const imgDir = path.resolve(process.cwd(), 'src/assets/images');
  if (!fs.existsSync(imgDir)) return [];
  return fs
    .readdirSync(imgDir)
    .filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
    .sort()
    .map((f) => path.join(imgDir, f));
}

async function fetchPollinationsImage(
  promptEn: string,
  width: number,
  height: number,
  seed: number,
  outPath: string
): Promise<boolean> {
  const cleanPrompt = promptEn.replace(/[\r\n]+/g, ' ').slice(0, 420);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    cleanPrompt
  )}?width=${width}&height=${height}&seed=${seed}&nologo=true&enhance=true`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'KathaCut-Studio/1.0',
        Accept: 'image/jpeg,image/png,image/*',
      },
      signal: AbortSignal.timeout(22000),
    });
    if (!response.ok) return false;
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return false;
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length < 4000) return false;
    fs.writeFileSync(outPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function fetchFreeStockImage(
  keywords: string,
  outPath: string
): Promise<boolean> {
  const query = keywords.trim() || 'cinematic nature landscape';

  // 1. Optional Pexels Free API (when user configures PEXELS_API_KEY in env)
  const pexelsKey = process.env.PEXELS_API_KEY?.trim();
  if (pexelsKey) {
    try {
      const resp = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=5`,
        {
          headers: { Authorization: pexelsKey },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          photos?: Array<{ src?: { large2x?: string; landscape?: string } }>;
        };
        const photoUrl = data.photos?.[0]?.src?.large2x || data.photos?.[0]?.src?.landscape;
        if (photoUrl) {
          const imgResp = await fetch(photoUrl, { signal: AbortSignal.timeout(15000) });
          if (imgResp.ok) {
            const buf = Buffer.from(await imgResp.arrayBuffer());
            if (buf.length > 4000) {
              fs.writeFileSync(outPath, buf);
              return true;
            }
          }
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Optional Pixabay Free API
  const pixabayKey = process.env.PIXABAY_API_KEY?.trim();
  if (pixabayKey) {
    try {
      const resp = await fetch(
        `https://pixabay.com/api/?key=${encodeURIComponent(pixabayKey)}&q=${encodeURIComponent(
          query
        )}&image_type=photo&per_page=5&safesearch=true`,
        { signal: AbortSignal.timeout(12000) }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          hits?: Array<{ largeImageURL?: string }>;
        };
        const hitUrl = data.hits?.[0]?.largeImageURL;
        if (hitUrl) {
          const imgResp = await fetch(hitUrl, { signal: AbortSignal.timeout(15000) });
          if (imgResp.ok) {
            const buf = Buffer.from(await imgResp.arrayBuffer());
            if (buf.length > 4000) {
              fs.writeFileSync(outPath, buf);
              return true;
            }
          }
        }
      }
    } catch {
      // fall through
    }
  }

  // 3. Free zero-key Wikimedia Commons editorial photo search
  try {
    const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `${query} filetype:bitmap`
    )}&gsrlimit=5&prop=imageinfo&iiprop=url|mime&iiurlwidth=1280&format=json`;
    const resp = await fetch(wikiUrl, {
      headers: { 'User-Agent': 'KathaCutStudio/1.0' },
      signal: AbortSignal.timeout(12000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        query?: {
          pages?: Record<
            string,
            { imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }> }
          >;
        };
      };
      const pages = Object.values(data.query?.pages || {});
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        const candidateUrl = info?.thumburl || info?.url;
        if (candidateUrl && info?.mime && /image\/(jpeg|png)/i.test(info.mime)) {
          const imgResp = await fetch(candidateUrl, {
            headers: { 'User-Agent': 'KathaCutStudio/1.0' },
            signal: AbortSignal.timeout(15000),
          });
          if (imgResp.ok) {
            const buf = Buffer.from(await imgResp.arrayBuffer());
            if (buf.length > 4000) {
              fs.writeFileSync(outPath, buf);
              return true;
            }
          }
        }
      }
    }
  } catch {
    // fall through
  }

  return false;
}

async function generateStudioPlateVariant(
  style: VisualStyle,
  sceneIndex: number,
  width: number,
  height: number,
  outPath: string
): Promise<void> {
  const plates = getBundledStudioPlates();
  const moodTweaks = [
    'hue=h=0:s=1.08,eq=contrast=1.06:brightness=-0.02,vignette=PI/4',
    'hue=h=14:s=1.12,eq=contrast=1.08:brightness=-0.03,vignette=PI/3.5',
    'hue=h=-16:s=0.95,eq=contrast=1.10:brightness=-0.04,vignette=PI/4',
    'hue=h=8:s=1.04,eq=contrast=1.05:brightness=-0.01,vignette=PI/4.5',
  ];
  const tweak = moodTweaks[sceneIndex % moodTweaks.length];

  if (plates.length > 0) {
    // Prefer matching style plate if available, cycling across plates for variety
    let preferredIdx = sceneIndex % plates.length;
    if (sceneIndex === 0) {
      const styleKey =
        style === 'anime'
          ? 'anime'
          : style === 'realistic'
            ? 'realistic'
            : style === '3d'
              ? '3d'
              : 'cinematic';
      const found = plates.findIndex((p) => p.includes(styleKey));
      if (found >= 0) preferredIdx = found;
    }
    const sourcePlate = plates[preferredIdx];

    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        sourcePlate,
        '-vf',
        `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},${tweak}`,
        '-frames:v',
        '1',
        '-q:v',
        '2',
        outPath,
      ],
      { timeout: 20000 }
    );
    return;
  }

  // Pure FFmpeg atmospheric gradient fallback if no plates exist
  const colors = ['0x141b2d', '0x1e1828', '0x122228', '0x231a14'];
  const bgColor = colors[sceneIndex % colors.length];
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `color=c=${bgColor}:s=${width}x${height}:d=1`,
      '-vf',
      'noise=alls=8:allf=t,vignette=PI/3',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      outPath,
    ],
    { timeout: 15000 }
  );
}

export async function generateSceneVisual(params: {
  visualPromptEn: string;
  stockKeywords: string;
  visualStyle: VisualStyle;
  engineMode: 'pollinations' | 'stock' | 'local_comfyui';
  aspectRatio: AspectRatio;
  outputDir: string;
  sceneId: string;
  sceneIndex: number;
  forceRegenerate?: boolean;
}): Promise<{ visualPath: string; source: 'pollinations' | 'stock' | 'studio_plate' }> {
  const { width, height } = getDimensionsForAspectRatio(params.aspectRatio);
  const rawPath = path.join(params.outputDir, `${params.sceneId}_raw.jpg`);
  const finalPath = path.join(params.outputDir, `${params.sceneId}.jpg`);

  const seed = params.forceRegenerate
    ? crypto.randomInt(1000, 999999)
    : 10000 + params.sceneIndex * 137;

  let fetched = false;
  let source: 'pollinations' | 'stock' | 'studio_plate' = 'pollinations';

  if (params.engineMode === 'stock' || params.visualStyle === 'stock') {
    fetched = await fetchFreeStockImage(params.stockKeywords, rawPath);
    if (fetched) {
      source = 'stock';
    } else {
      fetched = await fetchPollinationsImage(
        params.visualPromptEn,
        width,
        height,
        seed,
        rawPath
      );
      if (fetched) source = 'pollinations';
    }
  } else {
    fetched = await fetchPollinationsImage(
      params.visualPromptEn,
      width,
      height,
      seed,
      rawPath
    );
    if (fetched) {
      source = 'pollinations';
    } else if (params.visualStyle === 'mixed') {
      fetched = await fetchFreeStockImage(params.stockKeywords, rawPath);
      if (fetched) source = 'stock';
    }
  }

  if (fetched && fs.existsSync(rawPath)) {
    try {
      // Normalize to exact target dimensions & valid JPEG so FFmpeg zoompan never hits mismatched sizes
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          rawPath,
          '-vf',
          `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
          '-frames:v',
          '1',
          '-q:v',
          '2',
          finalPath,
        ],
        { timeout: 20000 }
      );
      if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
      return { visualPath: finalPath, source };
    } catch {
      if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
    }
  }

  await generateStudioPlateVariant(
    params.visualStyle,
    params.sceneIndex + (params.forceRegenerate ? crypto.randomInt(1, 4) : 0),
    width,
    height,
    finalPath
  );
  return { visualPath: finalPath, source: 'studio_plate' };
}
