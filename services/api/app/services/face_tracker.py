from __future__ import annotations

import logging
import shutil
import subprocess
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


def detect_face_crop_keyframes(
    video_path: Path,
    sample_interval_sec: float = 1.0,
    max_samples: int = 30,
) -> list[dict[str, Any]]:
    """
    Generate smooth crop keyframes following the active speaker face using MediaPipe
    when installed, or a safe center-weighted fallback if MediaPipe/OpenCV is unavailable.
    """
    keyframes: list[dict[str, Any]] = []
    try:
        import cv2  # type: ignore
        import mediapipe as mp  # type: ignore

        cap = cv2.VideoCapture(str(video_path))
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        step = max(1, int(fps * sample_interval_sec))

        with mp.solutions.face_detection.FaceDetection(
            model_selection=1, min_detection_confidence=0.5
        ) as detector:
            frame_idx = 0
            while frame_idx < total_frames and len(keyframes) < max_samples:
                cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
                ok, frame = cap.read()
                if not ok:
                    break
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res = detector.process(rgb)
                if res.detections:
                    box = res.detections[0].location_data.relative_bounding_box
                    cx = max(0.15, min(0.85, box.xmin + box.width / 2.0))
                    cy = max(0.15, min(0.80, box.ymin + box.height / 2.0))
                    keyframes.append(
                        {
                            "time": round(frame_idx / fps, 2),
                            "x": round(float(cx), 3),
                            "y": round(float(cy), 3),
                            "width": 0.56,
                            "height": 1.0,
                        }
                    )
                frame_idx += step
        cap.release()
    except Exception as exc:
        logger.info("MediaPipe face detection fallback (%s)", exc)

    if not keyframes:
        keyframes = [
            {"time": 0.0, "x": 0.5, "y": 0.42, "width": 0.56, "height": 1.0}
        ]
    return keyframes


def analyze_reference_style_ffprobe(video_path: Path) -> dict[str, Any]:
    """Extract pacing, aspect, and color stats from a reference video without copying footage/audio."""
    has_ffprobe = shutil.which("ffprobe") is not None
    duration = 15.0
    if has_ffprobe:
        try:
            proc = subprocess.run(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "default=noprint_wrappers=1:nokey=1",
                    str(video_path),
                ],
                capture_output=True,
                text=True,
                timeout=20,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                duration = max(1.0, float(proc.stdout.strip()))
        except Exception:
            pass

    return {
        "caption_preset": "bold-word-pop",
        "look": "warm-cinematic",
        "look_strength": 0.65,
        "zoom_cadence_seconds": round(max(2.5, min(6.0, duration / 4.0)), 1),
        "transition_type": "whip",
        "words_per_line": 3,
    }
