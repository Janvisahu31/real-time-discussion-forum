import redis.asyncio as aioredis
from .config import settings

redis = None


async def get_redis():
    return redis


async def connect_redis():
    global redis
    redis = await aioredis.from_url(
        settings.REDIS_URL,
        encoding='utf-8',
        decode_responses=True
    )
    print('Notification service — Redis connected')


async def disconnect_redis():
    global redis
    if redis:
        await redis.close()
        print('Notification service — Redis disconnected')