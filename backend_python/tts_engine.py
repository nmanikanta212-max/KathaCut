"""
KathaCut — Unlimited Free Multilingual TTS Engine (edge-tts)
Supports 75+ languages and 322+ neural voices including Telugu:
  - te-IN-MohanNeural (Male)
  - te-IN-ShrutiNeural (Female)
Measures exact audio duration via ffprobe for frame-accurate visual sync.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Tuple

import edge_tts

PINNED_VOICES = [
    "te-IN-MohanNeural",
    "te-IN-ShrutiNeural",
    "hi-IN-MadhurNeural",
    "hi-IN-SwaraNeural",
    "ta-IN-ValluvarNeural",
    "ta-IN-PallaviNeural",
    "en-US-AndrewNeural",
    "en-US-AvaNeural",
]


async def list_all_edge_voices() -> List[Dict[str, Any]]:
    voices = await edge_tts.list_voices()
    pinned = [v for v in voices if v["ShortName"] in PINNED_VOICES]
    rest = [v for v in voices if v["ShortName"] not in PINNED_VOICES]
    pinned.sort(key=lambda v: PINNED_VOICES.index(v["ShortName"]))
    return pinned + rest


def probe_duration(audio_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return max(2.0, round(float(result.stdout.strip()), 2))


async def synthesize_scene_audio(
    text: str,
    voice: str,
    out_mp3: Path,
    rate: str = "+0%",
    pitch: str = "+0Hz",
) -> Tuple[Path, float, List[Dict[str, Any]]]:
    """Generates MP3 narration + word-boundary timestamps for exact subtitle sync."""
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)

    word_timings: List[Dict[str, Any]] = []
    with open(out_mp3, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                word_timings.append(
                    {
                        "text": chunk["text"],
                        "offset_sec": chunk["offset"] / 10_000_000,
                        "duration_sec": chunk["duration"] / 10_000_000,
                    }
                )

    timings_path = out_mp3.with_suffix(".timings.json")
    timings_path.write_text(json.dumps(word_timings, ensure_ascii=False, indent=2), encoding="utf-8")
    duration_sec = probe_duration(out_mp3)
    return out_mp3, duration_sec, word_timings
