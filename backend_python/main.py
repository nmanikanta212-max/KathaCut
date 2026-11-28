"""
KathaCut — FastAPI Local Video Pipeline Server (100% Free, Zero-Credit Stack)
Run locally with: uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""
from __future__ import annotations

import asyncio
import json
import sqlite3
import uuid
from pathlib import Path
from typing import Any, Dict

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field

from caption_engine import build_scene_ass
from editor_engine import concat_chunks_and_duck_bgm, render_scene_chunk
from script_engine import generate_longform_script
from tts_engine import list_all_edge_voices, synthesize_scene_audio
from visual_engine import aspect_to_dimensions, generate_pollinations_image

ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = ROOT / "projects"
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = PROJECTS_DIR / "local_jobs.sqlite"

app = FastAPI(title="KathaCut Local Free AI Video Pipeline")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
              id TEXT PRIMARY KEY,
              payload TEXT NOT NULL,
              status TEXT NOT NULL,
              progress INTEGER NOT NULL,
              message TEXT NOT NULL,
              output_mp4 TEXT
            )
            """
        )


init_db()


class CreateVideoRequest(BaseModel):
    idea: str = Field(..., min_length=4, max_length=2000)
    video_type: str = "documentary"
    language_name: str = "Telugu"
    language_code: str = "te-IN"
    voice: str = "te-IN-MohanNeural"
    aspect_ratio: str = "16:9"
    duration_minutes: int = Field(default=3, ge=1, le=180)
    visual_style: str = "cinematic"
    subtitle_style: str = "cinematic"
    color_grade: str = "cinematic"


def _update_job(job_id: str, status: str, progress: int, message: str, output_mp4: str | None = None) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "UPDATE jobs SET status=?, progress=?, message=?, output_mp4=COALESCE(?, output_mp4) WHERE id=?",
            (status, progress, message, output_mp4, job_id),
        )


async def _run_job(job_id: str, req: CreateVideoRequest) -> None:
    try:
        proj_dir = PROJECTS_DIR / job_id
        _update_job(job_id, "scripting", 10, f"Generating {req.language_name} chaptered script...")
        script = await generate_longform_script(
            idea=req.idea,
            video_type=req.video_type,
            language_name=req.language_name,
            language_code=req.language_code,
            duration_minutes=req.duration_minutes,
            visual_style=req.visual_style,
        )
        (proj_dir / "script.json").write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")

        scenes = script["scenes"]
        width, height = aspect_to_dimensions(req.aspect_ratio)
        chunks = []

        for idx, scene in enumerate(scenes):
            sid = scene["scene_id"]
            pct = 20 + int((idx / max(1, len(scenes))) * 70)
            _update_job(job_id, "rendering", pct, f"Rendering scene {idx + 1}/{len(scenes)}...")

            audio_path = proj_dir / "audio" / f"{sid}.mp3"
            if not audio_path.exists():
                _, dur, _ = await synthesize_scene_audio(scene["narration_native"], req.voice, audio_path)
            else:
                dur = 6.0

            img_path = proj_dir / "visuals" / f"{sid}.jpg"
            if not img_path.exists():
                await generate_pollinations_image(scene["visual_prompt_en"], img_path, req.aspect_ratio, seed=100 + idx)

            ass_path = build_scene_ass(
                text_primary=scene["narration_native"],
                duration_sec=dur,
                out_ass=proj_dir / "subtitles" / f"{sid}.ass",
                locale=req.language_code,
                style_mode=req.subtitle_style,
                width=width,
                height=height,
            )

            chunk_path = proj_dir / "chunks" / f"{sid}.mp4"
            if not chunk_path.exists():
                render_scene_chunk(img_path, audio_path, ass_path, chunk_path, dur, width, height, req.color_grade)
            chunks.append(chunk_path)

        _update_job(job_id, "stitching", 94, "Concatenating chunks with FFmpeg (-c copy)...")
        final_mp4 = proj_dir / "output" / "final_video.mp4"
        final_mp4.parent.mkdir(parents=True, exist_ok=True)
        concat_chunks_and_duck_bgm(chunks, final_mp4)
        _update_job(job_id, "completed", 100, "Video ready!", str(final_mp4))
    except Exception as exc:
        _update_job(job_id, "failed", 0, str(exc))


@app.get("/voices")
async def get_voices() -> Dict[str, Any]:
    return {"voices": await list_all_edge_voices()}


@app.post("/jobs")
async def create_job(req: CreateVideoRequest, bg: BackgroundTasks) -> Dict[str, Any]:
    job_id = f"job_{uuid.uuid4().hex[:10]}"
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT INTO jobs (id, payload, status, progress, message, output_mp4) VALUES (?, ?, ?, ?, ?, ?)",
            (job_id, req.model_dump_json(), "queued", 0, "Queued", None),
        )
    bg.add_task(_run_job, job_id, req)
    return {"job_id": job_id, "status": "queued"}


@app.get("/jobs/{job_id}/events")
async def stream_job_events(job_id: str) -> StreamingResponse:
    async def event_gen():
        while True:
            with sqlite3.connect(DB_PATH) as conn:
                row = conn.execute(
                    "SELECT status, progress, message, output_mp4 FROM jobs WHERE id=?",
                    (job_id,),
                ).fetchone()
            if not row:
                yield f"data: {json.dumps({'error': 'not_found'})}\n\n"
                break
            payload = {"status": row[0], "progress": row[1], "message": row[2], "ready": bool(row[3])}
            yield f"data: {json.dumps(payload)}\n\n"
            if row[0] in ("completed", "failed"):
                break
            await asyncio.sleep(1.5)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.get("/jobs/{job_id}/download")
def download_mp4(job_id: str) -> FileResponse:
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute("SELECT output_mp4 FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not row or not row[0] or not Path(row[0]).exists():
        raise HTTPException(status_code=404, detail="Video not ready")
    return FileResponse(row[0], media_type="video/mp4", filename=f"{job_id}.mp4")
