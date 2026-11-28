"""
KathaCut — Multilingual & Telugu Unicode Caption Engine (.ASS / .SRT)
Configures Noto Sans Telugu (and Noto Indic/Global fonts) for FFmpeg libass + HarfBuzz shaping
so Telugu ligatures and matras render crisply without missing glyph boxes.
Supports native, English, Tanglish, and Dual subtitles + Karaoke highlighting.
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict, List

LOCALE_FONT_MAP = {
    "te": "Noto Sans Telugu",
    "hi": "Noto Sans Devanagari",
    "mr": "Noto Sans Devanagari",
    "ta": "Noto Sans Tamil",
    "kn": "Noto Sans Kannada",
    "ml": "Noto Sans Malayalam",
}


def font_for_locale(locale: str) -> str:
    prefix = locale.lower().split("-")[0]
    return LOCALE_FONT_MAP.get(prefix, "Noto Sans")


def _fmt_ass_time(sec: float) -> str:
    cs = max(0, int(round(sec * 100)))
    h = cs // 360000
    m = (cs % 360000) // 6000
    s = (cs % 6000) // 100
    c = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{c:02d}"


def build_scene_ass(
    text_primary: str,
    duration_sec: float,
    out_ass: Path,
    locale: str = "te-IN",
    text_secondary: str = "",
    style_mode: str = "cinematic",
    width: int = 1280,
    height: int = 720,
) -> Path:
    font_name = font_for_locale(locale)
    margin_v = 140 if height > width else 46
    font_size = 40 if height > width else 38

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font_name},{font_size},&H00FFFFFF,&H003CA9E5,&H000D1117,&HB40B0E14,-1,0,0,0,100,100,0,0,3,10,0,2,44,44,{margin_v},1
Style: Secondary,Noto Sans,26,&H00D4DCE8,&H00FFFFFF,&H000D1117,&HA00B0E14,0,0,0,0,100,100,0,0,1,2,1,2,44,44,{max(16, margin_v - 34)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    words = text_primary.strip().split()
    chunk_size = 6 if height > width else 10
    chunks = [" ".join(words[i : i + chunk_size]) for i in range(0, max(1, len(words)), chunk_size)]
    slice_dur = max(0.8, duration_sec / max(1, len(chunks)))

    events: List[str] = []
    for idx, chunk in enumerate(chunks):
        st = idx * slice_dur
        en = min(duration_sec, (idx + 1) * slice_dur - 0.04)
        body = chunk
        if style_mode == "karaoke":
            w_list = chunk.split()
            per_cs = max(10, int(((en - st) * 100) / max(1, len(w_list))))
            body = " ".join(f"{{\\kf{per_cs}}}{w}" for w in w_list)
        events.append(f"Dialogue: 0,{_fmt_ass_time(st)},{_fmt_ass_time(en)},Default,,0,0,0,,{body}")
        if text_secondary and idx == 0:
            events.append(
                f"Dialogue: 0,{_fmt_ass_time(0)},{_fmt_ass_time(duration_sec)},Secondary,,0,0,0,,{text_secondary}"
            )

    out_ass.parent.mkdir(parents=True, exist_ok=True)
    out_ass.write_text(header + "\n".join(events) + "\n", encoding="utf-8")
    return out_ass
