import importlib.util
import shutil
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "BARMO Clip Studio API"
    APP_ENV: str = "development"
    DATABASE_URL: str = "sqlite:///./barmo_clip_studio.db"
    STORAGE_DIR: str = "./storage"
    MAX_UPLOAD_SIZE_MB: int = 2048
    CORS_ORIGINS: str = "http://localhost:3000"

    # Optional external & open-source AI integrations (OpenAI removed)
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    OPENROUTER_API_KEY: str = ""
    NVIDIA_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    LOCAL_LLM_BASE_URL: str = ""
    LOCAL_LLM_MODEL: str = "llama3.1"
    WHISPER_MODEL: str = "base"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def storage_path(self) -> Path:
        path = Path(self.STORAGE_DIR).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    def capabilities(self) -> dict:
        return {
            "ffmpeg_available": shutil.which("ffmpeg") is not None,
            "ffprobe_available": shutil.which("ffprobe") is not None,
            "faster_whisper_available": importlib.util.find_spec("faster_whisper") is not None,
            "openrouter_configured": bool(self.OPENROUTER_API_KEY),
            "nvidia_configured": bool(self.NVIDIA_API_KEY),
            "gemini_configured": bool(self.GEMINI_API_KEY),
            "local_llm_configured": bool(self.LOCAL_LLM_BASE_URL),
            "supabase_configured": bool(self.SUPABASE_URL and self.SUPABASE_ANON_KEY),
        }


settings = Settings()
