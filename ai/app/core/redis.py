from redis.asyncio import Redis
from app.core.config import settings

_redis: Redis | None = None


async def init() -> None:
    global _redis
    _redis = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, decode_responses=True)


async def close() -> None:
    global _redis
    if _redis is not None:
        await _redis.aclose()
        _redis = None


async def get_redis() -> Redis:
    if _redis is None:
        raise RuntimeError("Redis pool not initialized. Call redis.init() first.")
    return _redis


async def ping_redis() -> bool:
    try:
        r = await get_redis()
        return await r.ping()
    except Exception:
        return False
