from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # LLM
    llm_provider: Literal["groq", "openai"] = "groq"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_whisper_model: str = "whisper-large-v3"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_whisper_model: str = "whisper-1"

    # Databases
    database_url: str = "postgresql+psycopg://studyagent:studyagent@postgres:5432/studyagent"
    mongo_url: str = "mongodb://mongo:27017"
    mongo_db: str = "studyagent"
    redis_url: str = "redis://redis:6379/0"

    # Vector DB
    pinecone_api_key: str = ""
    pinecone_index: str = "studyagent"
    pinecone_environment: str = "us-east-1"

    # App
    app_secret: str = "change-me"
    backend_cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # Media
    upload_dir: str = "/app/uploads"
    tmp_dir: str = "/app/tmp"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.backend_cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
