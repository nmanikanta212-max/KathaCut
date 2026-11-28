"""
KathaCut — Unlimited Free Hybrid Visual Engine
  Mode A: Pollinations.ai (free, zero API key, unlimited AI stills)
  Mode B: Pexels / Pixabay Free HD Stock B-Roll
  Mode C: Optional Local ComfyUI / Diffusers GPU Video Adapter (Wan 2.2 / LTX-2.5 / HunyuanVideo)
"""
from __future__ import annotations

import os
import urllib.parse
from pathlib import Path
from typing import Tuple

import httpx

PEXELS_API_KEY = os.getenv("PEXELS_API_KEY", "")
PIXABAY_API_KEY = os.getenv("PIXABAY_API_KEY", "")
COMFYUI_BASE_URL = os.getenv("COMFYUI_BASE_URL", "")


def aspect_to_dimensions(aspect_ratio: str) -> Tuple[int, int]:
    if aspect_ratio == "9:16":
        return 720, 1280
    if aspect_ratio == "1:1":
        return 960, 960
    return 1280, 720


async def generate_pollinations_image(
    visual_prompt_en: str,
    out_path: Path,
    aspect_ratio: str = "16:9",
    seed: int = 42,
) -> Path:
    width, height = aspect_to_dimensions(aspect_ratio)
    encoded = urllib.parse.quote(visual_prompt_en.strip()[:420])
    url = (
        f"https://image.pollinations.ai/prompt/{encoded}"
        f"?width={width}&height={height}&seed={seed}&nologo=true&enhance=true"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    async with httpx.AsyncClient(timeout=45.0, follow_redirects=True) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        out_path.write_bytes(resp.content)
    return out_path


async def fetch_stock_broll(keywords: str, out_path: Path) -> Path | None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
        if PEXELS_API_KEY:
            resp = await client.get(
                "https://api.pexels.com/videos/search",
                params={"query": keywords, "per_page": 3},
                headers={"Authorization": PEXELS_API_KEY},
            )
            if resp.status_code == 200:
                videos = resp.json().get("videos", [])
                if videos and videos[0].get("video_files"):
                    clip_url = videos[0]["video_files"][0]["link"]
                    clip_resp = await client.get(clip_url)
                    if clip_resp.status_code == 200:
                        mp4_out = out_path.with_suffix(".mp4")
                        mp4_out.write_bytes(clip_resp.content)
                        return mp4_out

        if PIXABAY_API_KEY:
            resp = await client.get(
                "https://pixabay.com/api/videos/",
                params={"key": PIXABAY_API_KEY, "q": keywords, "per_page": 3},
            )
            if resp.status_code == 200:
                hits = resp.json().get("hits", [])
                if hits:
                    clip_url = hits[0]["videos"]["medium"]["url"]
                    clip_resp = await client.get(clip_url)
                    if clip_resp.status_code == 200:
                        mp4_out = out_path.with_suffix(".mp4")
                        mp4_out.write_bytes(clip_resp.content)
                        return mp4_out
    return None


async def generate_local_comfyui_clip(prompt_en: str, out_path: Path) -> Path | None:
    """Optional GPU hook for local ComfyUI workflows (Wan 2.2, LTX-2.5, HunyuanVideo)."""
    if not COMFYUI_BASE_URL:
        return None
    # Users connect their local ComfyUI workflow JSON at COMFYUI_BASE_URL/prompt
    return None
