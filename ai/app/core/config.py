from pydantic import AliasChoices, Field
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
    OCR_WEBHOOK_SECRET: str = ""

    AWS_ACCESS_KEY_ID: str = Field(default="", validation_alias=AliasChoices("AWS_ACCESS_KEY_ID", "AWS_ACCESS_KEY"))
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "ap-northeast-2"
    AWS_S3_BUCKET: str = ""

    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    AI_METRICS_PORT: int = 0
    LOG_LEVEL: str = "info"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


settings = Settings()
