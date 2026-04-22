from arq import create_pool
from arq.connections import RedisSettings, ArqRedis
from app.core.config import settings

_redis: ArqRedis | None = None


async def get_redis() -> ArqRedis:
    global _redis
    if _redis is None:
        _redis = await create_pool(
            RedisSettings(host=settings.REDIS_HOST, port=settings.REDIS_PORT)
        )
    return _redis


async def ping_redis() -> bool:
    try:
        r = await get_redis()
        return await r.ping()
    except Exception:
        return False
