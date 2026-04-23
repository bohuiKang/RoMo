from enum import Enum

OCR_JOB_TTL = 600
OCR_JOB_KEY_PREFIX = "ocr:job:"

STT_JOB_TTL = 600
STT_JOB_KEY_PREFIX = "stt:job:"


class JobStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    DONE = "done"
    FAILED = "failed"
