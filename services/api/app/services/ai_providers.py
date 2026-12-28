import base64
import json
from pathlib import Path
from typing import Any, Dict, Optional
import httpx
from fastapi import HTTPException
from app.core.config import settings


def get_active_llm_provider() -> tuple[str, str, str]:
    """Strictly uses OpenRouter, Novita, or Gemini."""
    if settings.OPENROUTER_API_KEY:
        return ("openrouter", "https://openrouter.ai/api/v1/chat/completions", settings.OPENROUTER_API_KEY)
    if settings.NOVITA_API_KEY:
        return ("novita", "https://api.novita.ai/v3/openai/chat/completions", settings.NOVITA_API_KEY)
    if settings.GEMINI_API_KEY:
        return (
            "gemini",
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
            settings.GEMINI_API_KEY,
        )
    raise HTTPException(
        status_code=503,
        detail="No AI provider configured. Set GEMINI_API_KEY, OPENROUTER_API_KEY, or NOVITA_API_KEY in services/api/.env.",
    )


async def transcribe_with_whisper(audio_path: Path, language: Optional[str] = None) -> Dict[str, Any]:
    """Audio transcription using Gemini multimodal API."""
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Audio transcription requires GEMINI_API_KEY in services/api/.env.",
        )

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
        else "meta-llama/llama-3.1-70b-instruct"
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
