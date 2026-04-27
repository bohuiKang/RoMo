from pydantic_settings import BaseSettings
from typing import Literal


class Settings(BaseSettings):
    OCR_ENGINE: Literal["GEMINI_VISION", "CUSTOM_VLM"] = "GEMINI_VISION"
    GEMINI_API_KEY: str = ""

    WHISPER_MODEL_NAME: str = "large-v3-turbo"
    WHISPER_DEVICE: Literal["cpu", "cuda"] = "cpu"
    WHISPER_COMPUTE_TYPE: str = "int8"

    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379

    SPRING_OCR_WEBHOOK_URL: str = ""
    SPRING_OCR_WEBHOOK_SECRET: str = ""

    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    LOG_LEVEL: str = "info"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
