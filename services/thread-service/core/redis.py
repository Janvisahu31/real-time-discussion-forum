import redis.asyncio as aioredis
from .config import settings

redis = None


async def get_redis():
    """Returns the global Redis connection."""
    return redis


async def connect_redis():
    """Called on app startup — creates Redis connection."""
    global redis
    redis = await aioredis.from_url(
        settings.REDIS_URL,
        encoding='utf-8',
        decode_responses=True
    )
    print('Redis connected')


async def disconnect_redis():
    """Called on app shutdown — closes Redis connection."""
    global redis
    if redis:
        await redis.close()
        print('Redis disconnected')
