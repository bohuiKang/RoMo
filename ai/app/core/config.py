from pydantic_settings import BaseSettings
from typing import Literal


class Settings(BaseSettings):
    OCR_ENGINE: Literal["CLOVA", "EASYOCR_LLM"] = "CLOVA"
    CLOVA_API_URL: str = ""
    CLOVA_API_KEY: str = ""
    CLOVA_API_SECRET: str = ""

    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    LOG_LEVEL: str = "info"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
