# KathaCut — Zero-Cost Local Setup Guide (Windows / macOS / Linux)

This repository includes BOTH:
1. **Hosted Full-Stack Node.js + Express + FFmpeg Studio (`server.ts`)** — Ready immediately on all devices (mobile, tablet, desktop) on port `3000`.
2. **Standalone Python FastAPI Local Pipeline (`/backend_python/`)** — Runs 100% locally with Ollama + `edge-tts` + `faster-whisper` + Pollinations.ai + FFmpeg + bundled Noto Sans Telugu fonts (`/fonts/`).

## Folder Structure
```text
/
├── fonts/                          # Bundled NotoSansTelugu-Bold.ttf + Indic & Latin Noto fonts
├── projects/{project_id}/          # Checkpointed audio, visuals, chunks, subtitles, final MP4
├── server.ts                       # Live Express + Vite server (port 3000)
├── server/                         # Node/TS real-time FFmpeg + Edge TTS + SQLite pipeline
├── backend_python/                 # Standalone FastAPI + Ollama + edge-tts + FFmpeg pipeline
│   ├── main.py
│   ├── script_engine.py
│   ├── tts_engine.py
│   ├── visual_engine.py
│   ├── caption_engine.py
│   ├── editor_engine.py
│   └── requirements.txt
└── src/                            # Responsive React + Tailwind Creator Studio UI
```

## Run Full-Stack Web App (All Devices)
```bash
npm install
npm run dev
# Open http://localhost:3000
```

## Run Python FastAPI Local Backend (100% Offline LLM + Free Voices)
1. Install FFmpeg (with libass/HarfBuzz):
   - **Windows:** `winget install Gyan.FFmpeg`
   - **macOS:** `brew install ffmpeg`
   - **Ubuntu/Debian:** `sudo apt install ffmpeg fonts-noto-core`
2. Install & start free local LLM (Ollama):
   ```bash
   ollama pull qwen2.5:7b
   ollama serve
   ```
3. Start FastAPI pipeline:
   ```bash
   cd backend_python
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  Mac/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```
