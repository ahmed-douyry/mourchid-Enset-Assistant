"""Configuration du backend : Groq pour la génération, embeddings locaux."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    groq_api_key: SecretStr = Field(default=SecretStr(""), alias="GROQ_API_KEY")
    llm_model: str = Field(default="openai/gpt-oss-20b", alias="LLM_MODEL")
    chat_groq_models: str = Field(default="", alias="CHAT_GROQ_MODELS")
    llm_provider: Literal["groq", "llamacpp"] = Field(default="groq", alias="LLM_PROVIDER")
    llamacpp_model_path: str = Field(default="", alias="LLAMACPP_MODEL_PATH")
    llamacpp_n_ctx: int = Field(default=4096, alias="LLAMACPP_N_CTX")

    embedding_model: str = Field(
        default="intfloat/multilingual-e5-base",
        alias="EMBEDDING_MODEL",
    )

    vector_db: Literal["qdrant", "chroma"] = Field(default="qdrant", alias="VECTOR_DB")
    qdrant_url: str = Field(default="http://localhost:6333", alias="QDRANT_URL")
    qdrant_collection: str = Field(default="enset_academic", alias="QDRANT_COLLECTION")
    chroma_path: str = Field(default="./app/data/processed/chroma", alias="CHROMA_PATH")

    reranker_enabled: bool = Field(default=False, alias="RERANKER_ENABLED")
    reranker_model: str = Field(
        default="cross-encoder/ms-marco-MiniLM-L-6-v2",
        alias="RERANKER_MODEL",
    )

    data_dir: str = Field(default="./app/data", alias="DATA_DIR")
    chat_memory_retention_days: int = Field(default=30, alias="CHAT_MEMORY_RETENTION_DAYS", ge=1, le=365)

    whisper_model: str = Field(default="openai/whisper-base", alias="WHISPER_MODEL")
    whisper_language: str = Field(default="french", alias="WHISPER_LANGUAGE")
    transcription_provider: Literal["groq", "local"] = Field(default="groq", alias="TRANSCRIPTION_PROVIDER")
    transcription_model: str = Field(default="whisper-large-v3-turbo", alias="TRANSCRIPTION_MODEL")
    transcription_language: str = Field(default="fr", alias="TRANSCRIPTION_LANGUAGE")

    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )
    keycloak_issuer: str = Field(default="", alias="KEYCLOAK_ISSUER")
    keycloak_audience: str = Field(default="mourchid-api", alias="KEYCLOAK_AUDIENCE")
    keycloak_jwks_url: str = Field(default="", alias="KEYCLOAK_JWKS_URL")
    max_upload_bytes: int = Field(default=5 * 1024 * 1024, alias="MAX_UPLOAD_BYTES", ge=1024)

    mcp_external_enabled: bool = Field(default=False, alias="MCP_EXTERNAL_ENABLED")
    mcp_external_command: str = Field(default="", alias="MCP_EXTERNAL_COMMAND")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_data_dir(self) -> Path:
        """Chemin absolu du répertoire data, indépendant du cwd uvicorn."""
        p = Path(self.data_dir)
        if p.is_absolute():
            return p
        return (_BACKEND_ROOT / p).resolve()

    def groq_request_headers(self) -> dict[str, str]:
        """La clé n'est lue que côté backend et n'est jamais renvoyée au navigateur."""
        key = self.groq_api_key.get_secret_value().strip()
        if not key:
            return {}
        return {"Authorization": f"Bearer {key}"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
