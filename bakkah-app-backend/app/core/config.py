from typing import Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "Bakkah PMP API"
    SUPABASE_URL: str
    SUPABASE_KEY: str

    # OpenRouter / AI Settings (matched to AI .env)
    OPENROUTER_API_KEY: Optional[str] = None
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "google/gemma-4-26b-a4b-it:free"
    OPENROUTER_DEFAULT_MODEL: str = "google/gemma-4-26b-a4b-it:free"
    OPENROUTER_SITE_URL: str = "http://localhost:3000"
    OPENROUTER_APP_NAME: str = "Bakkah Systems PMP AI"


    # Groq / LLM Settings
    GROQ_API_KEY: Optional[str] = None
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    GROQ_DEFAULT_MODEL: str = "openai/gpt-oss-120b"
    

    # Meeting & Email Invitation AI Service Settings
    MEETING_SERVICE_URL: str = "http://127.0.0.1:8000"
    MEETING_API_KEY: Optional[str] = None
    MEETING_HTTP_TIMEOUT_SECONDS: float = 60.0
    MEETING_MAX_RECIPIENTS: int = 50
    MEETING_DEFAULT_TIMEZONE: str = "Africa/Cairo"

    # Resend / Email Settings (kept in backend config for reference; AI service sends emails)
    RESEND_API_KEY: Optional[str] = None
    EMAIL_FROM: str = "Bakkah Meetings <onboarding@resend.dev>"
    EMAIL_REPLY_TO_ORGANIZER: bool = False

    class Config:
        env_file = ".env"


settings = Settings()