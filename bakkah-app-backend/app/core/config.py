from typing import Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "Bakkah PMP API"
    SUPABASE_URL: str
    SUPABASE_KEY: str

    # OpenRouter / AI Settings (matched to AI .env)
    OPENROUTER_API_KEY: Optional[str] = None
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    OPENROUTER_DEFAULT_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    OPENROUTER_SITE_URL: str = "http://localhost:3000"
    OPENROUTER_APP_NAME: str = "Bakkah Systems PMP AI"

    class Config:
        env_file = ".env"


settings = Settings()