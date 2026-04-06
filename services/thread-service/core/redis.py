import json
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


async def publish_notification_event(event_data: dict) -> bool:
    """
    Publishes a notification event to Redis pub/sub channel.
    Event data should include: notification_type, recipient_id, actor_id, actor_name, target_type, target_id
    """
    if not redis:
        return False

    try:
        channel = "notifications:events"
        message = json.dumps(event_data)
        await redis.publish(channel, message)
        return True
    except Exception as e:
        print(f"Error publishing notification event: {e}")
        return False
