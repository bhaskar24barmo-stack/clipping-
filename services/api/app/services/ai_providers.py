import asyncio
import base64
import importlib.util
import json
from pathlib import Path
from typing import Any, Dict, Optional
import httpx
from fastapi import HTTPException
from app.core.config import settings


def get_active_llm_provider() -> tuple[str, str, str]:
    """Modular LLM router: OpenRouter -> NVIDIA -> Gemini -> Local Open-Source (Ollama/vLLM)."""
    if settings.OPENROUTER_API_KEY:
        return ("openrouter", "https://openrouter.ai/api/v1/chat/completions", settings.OPENROUTER_API_KEY)
    if settings.NVIDIA_API_KEY:
        return ("nvidia", "https://integrate.api.nvidia.com/v1/chat/completions", settings.NVIDIA_API_KEY)
    if settings.GEMINI_API_KEY:
        return (
            "gemini",
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
            settings.GEMINI_API_KEY,
        )
    if settings.LOCAL_LLM_BASE_URL:
        base = settings.LOCAL_LLM_BASE_URL.rstrip("/")
        return ("local_llm", f"{base}/chat/completions", "local-open-source")
    raise HTTPException(
        status_code=503,
        detail="No AI LLM provider configured. Set OPENROUTER_API_KEY, NVIDIA_API_KEY, GEMINI_API_KEY, or LOCAL_LLM_BASE_URL in services/api/.env.",
    )


def _transcribe_faster_whisper_sync(audio_path: Path, language: Optional[str]) -> Dict[str, Any]:
    from faster_whisper import WhisperModel  # type: ignore

    model = WhisperModel(settings.WHISPER_MODEL, device="cpu", compute_type="int8")
    segments_iter, info = model.transcribe(str(audio_path), language=language, word_timestamps=True)
    segments = []
    texts = []
    for seg in segments_iter:
        text = seg.text.strip()
        texts.append(text)
        segments.append(
            {
                "start": round(float(seg.start), 2),
                "end": round(float(seg.end), 2),
                "text": text,
            }
        )
    return {
        "language": info.language or language or "en",
        "text": " ".join(texts).strip(),
        "segments": segments,
    }


async def transcribe_with_whisper(audio_path: Path, language: Optional[str] = None) -> Dict[str, Any]:
    # 1. Free open-source local faster-whisper (preferred when installed)
    if importlib.util.find_spec("faster_whisper") is not None:
        return await asyncio.to_thread(_transcribe_faster_whisper_sync, audio_path, language)

    # 2. Gemini multimodal audio transcription fallback
    if settings.GEMINI_API_KEY:
        audio_b64 = base64.b64encode(audio_path.read_bytes()).decode("ascii")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
        prompt = (
            "Transcribe this audio accurately with timestamps. Return strict JSON with keys: "
            "'language' (ISO code), 'text' (full transcript), and 'segments' (array of {start, end, text})."
        )
        if language:
            prompt += f" Expected language: {language}."
        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {"inline_data": {"mime_type": "audio/wav", "data": audio_b64}},
                    ]
                }
            ],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=300.0) as client:
            res = await client.post(url, json=payload)
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"Gemini transcription error: {res.text[:300]}")
        raw_text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(raw_text)

    raise HTTPException(
        status_code=503,
        detail="Install open-source faster-whisper (`pip install faster-whisper`) or set GEMINI_API_KEY in services/api/.env.",
    )


async def llm_structured_json(system_prompt: str, user_prompt: str, model: Optional[str] = None) -> Dict[str, Any]:
    provider, url, api_key = get_active_llm_provider()

    if provider == "gemini":
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
        }
        async with httpx.AsyncClient(timeout=120.0) as client:
            res = await client.post(f"{url}?key={api_key}", json=payload)
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"Gemini API error: {res.text[:300]}")
        content = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(content)

    chosen_model = model or (
        "meta-llama/llama-3.1-8b-instruct:free"
        if provider == "openrouter"
        else "meta/llama-3.1-70b-instruct"
        if provider == "nvidia"
        else settings.LOCAL_LLM_MODEL
    )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": chosen_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        res = await client.post(url, headers=headers, json=payload)
    if res.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"{provider} API error: {res.text[:300]}")

    content = res.json()["choices"][0]["message"]["content"]
    try:
        return json.loads(content)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=502, detail=f"AI provider returned invalid JSON: {exc}") from exc
