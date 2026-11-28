"""
KathaCut — Multilingual & Natural Telugu Script Engine (Local Free Stack)
Supports local Ollama (Qwen 2.5 / Llama 3 / Gemma) and free-tier OpenRouter / Groq endpoints.
Always writes natural conversational narration in native script (e.g., Telugu తెలుగు)
and visual_prompt_en / stock_keywords strictly in English.
"""
from __future__ import annotations

import json
import math
import os
from typing import Any, Dict, List

import httpx

OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")


async def _call_llm_json(system_prompt: str, user_prompt: str) -> Dict[str, Any]:
    """Calls local Ollama first, falling back to free-tier Groq or OpenRouter if configured."""
    async with httpx.AsyncClient(timeout=120.0) as client:
        # 1. Local Ollama (100% free & unlimited)
        try:
            resp = await client.post(
                f"{OLLAMA_URL.rstrip('/')}/api/chat",
                json={
                    "model": OLLAMA_MODEL,
                    "format": "json",
                    "stream": False,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            if resp.status_code == 200:
                content = resp.json()["message"]["content"]
                return json.loads(content)
        except Exception:
            pass

        # 2. Optional Free-Tier Groq (Llama 3.3 70B)
        if GROQ_API_KEY:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                json={
                    "model": "llama-3.3-70b-versatile",
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            resp.raise_for_status()
            return json.loads(resp.json()["choices"][0]["message"]["content"])

        # 3. Optional Free-Tier OpenRouter
        if OPENROUTER_API_KEY:
            resp = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}"},
                json={
                    "model": "qwen/qwen-2.5-72b-instruct:free",
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            resp.raise_for_status()
            return json.loads(resp.json()["choices"][0]["message"]["content"])

    raise RuntimeError(
        "Start Ollama locally (`ollama run qwen2.5:7b`) or set GROQ_API_KEY / OPENROUTER_API_KEY."
    )


async def generate_longform_script(
    idea: str,
    video_type: str,
    language_name: str,
    language_code: str,
    duration_minutes: int,
    visual_style: str,
) -> Dict[str, Any]:
    """Recursive chapter-by-chapter script generator scaling from 1 min to 180 min."""
    is_telugu = language_code.lower().startswith("te")
    chapter_count = max(1, min(30, math.ceil(duration_minutes / 6)))
    scenes_per_chapter = max(3, min(12, math.ceil((duration_minutes * 4) / chapter_count)))

    bilingual_rule = (
        "Write narration_native in natural spoken Telugu (తెలుగు) like a top Telugu documentary host, "
        "never stiff literal translation. Also include narration_english and narration_tanglish. "
        "ALWAYS write visual_prompt_en and stock_keywords in vivid English."
        if is_telugu
        else f"Write narration_native in natural spoken {language_name} ({language_code}) native script, "
        "plus narration_english and narration_tanglish. ALWAYS write visual_prompt_en and stock_keywords in English."
    )

    system_prompt = (
        f"You are an expert multilingual film director creating a {video_type} video ({visual_style} style). "
        f"{bilingual_rule} Return strictly valid JSON."
    )

    # Step 1: Master chapter outline
    outline_data = await _call_llm_json(
        system_prompt,
        f"Create a JSON object with keys 'title' and 'chapters' ({chapter_count} chapters: "
        f"chapter_index, title, summary, target_minutes) for a {duration_minutes}-minute video about: {idea}",
    )
    chapters: List[Dict[str, Any]] = outline_data.get("chapters", [])
    all_scenes: List[Dict[str, Any]] = []
    scene_counter = 1

    # Step 2: Expand each chapter into timed scenes
    for chap in chapters:
        chap_json = await _call_llm_json(
            system_prompt,
            f"Expand Chapter {chap.get('chapter_index', 1)} ({chap.get('title', '')}: {chap.get('summary', '')}) "
            f"into {scenes_per_chapter} sequential scenes as JSON key 'scenes'. Each scene must contain: "
            "narration_native, narration_english, narration_tanglish, visual_prompt_en, stock_keywords, "
            "camera_motion (zoom_in|zoom_out|pan_left|pan_right|subtle_shake|parallax), sfx_cue, mood.",
        )
        for s in chap_json.get("scenes", []):
            s["scene_id"] = f"scene_{scene_counter:04d}"
            s["chapter_index"] = chap.get("chapter_index", 1)
            s["chapter_title"] = chap.get("title", f"Chapter {chap.get('chapter_index', 1)}")
            all_scenes.append(s)
            scene_counter += 1

    return {
        "title": outline_data.get("title", idea[:64]),
        "chapters": chapters,
        "scenes": all_scenes,
    }
