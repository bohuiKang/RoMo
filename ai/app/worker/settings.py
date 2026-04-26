from arq.connections import RedisSettings
from app.core.config import settings
from app.worker.ocr_worker import process_ocr
# from app.worker.stt_worker import process_stt  # Phase 2에서 활성화


class WorkerSettings:
    functions = [process_ocr]  # Phase 2: [process_ocr, process_stt]
    redis_settings = RedisSettings(host=settings.REDIS_HOST, port=settings.REDIS_PORT)
    job_timeout = 60
