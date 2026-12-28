import json
import shutil
import subprocess
from pathlib import Path
from typing import Optional
from fastapi import HTTPException
from app.core.config import settings


def require_ffmpeg() -> str:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise HTTPException(
            status_code=503,
            detail="FFmpeg is not installed or not on PATH. Install FFmpeg to enable server-side media processing and rendering.",
        )
    return ffmpeg


def require_ffprobe() -> Optional[str]:
    return shutil.which("ffprobe")


def probe_video_metadata(file_path: Path) -> dict:
    ffprobe = require_ffprobe()
    if not ffprobe:
        return {}
    cmd = [
        ffprobe,
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(file_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
    if res.returncode != 0:
        return {}
    try:
        data = json.loads(res.stdout)
    except json.JSONDecodeError:
        return {}

    video_stream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    audio_stream = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)
    duration = float(data.get("format", {}).get("duration") or 0) or None

    fps = None
    avg_fr = video_stream.get("avg_frame_rate") or ""
    if "/" in avg_fr:
        num, den = avg_fr.split("/", 1)
        if float(den) > 0:
            fps = round(float(num) / float(den), 2)

    return {
        "duration_seconds": duration,
        "width": video_stream.get("width"),
        "height": video_stream.get("height"),
        "fps": fps,
        "has_audio": audio_stream is not None,
    }


def extract_audio_wav(video_path: Path, output_wav: Path) -> Path:
    ffmpeg = require_ffmpeg()
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(output_wav),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {res.stderr[-400:]}")
    return output_wav


def render_video_ffmpeg(
    source_path: Path,
    output_path: Path,
    start_seconds: float,
    end_seconds: Optional[float],
    width: int,
    height: int,
    fps: int,
) -> Path:
    ffmpeg = require_ffmpeg()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    vf = (
        f"scale={width}:{height}:force_original_aspect_ratio=increase,"
        f"crop={width}:{height},setsar=1"
    )
    cmd = [ffmpeg, "-y", "-ss", str(max(0.0, start_seconds))]
    if end_seconds is not None and end_seconds > start_seconds:
        cmd.extend(["-t", str(end_seconds - start_seconds)])
    cmd.extend(
        [
            "-i",
            str(source_path),
            "-vf",
            vf,
            "-r",
            str(fps),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "22",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            str(output_path),
        ]
    )
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg render failed: {res.stderr[-500:]}")
    return output_path
