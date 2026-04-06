import json
from core.redis import get_redis
from core.config import settings


async def publish_notification(
    event_type  : str,
    recipient_id: str,
    actor_id    : str,
    actor_name  : str,
    message     : str,
    thread_id   : str | None = None,
    comment_id  : str | None = None,
    community_id: str | None = None,
):
    """
    Publishes a notification event to Redis.
    Notification service picks it up and handles delivery.
    Skips silently if Redis is not available.
    """
    if str(recipient_id) == str(actor_id):
        return

    redis = await get_redis()
    if not redis:
        return

    payload = {
        'event_type'  : event_type,
        'recipient_id': str(recipient_id),
        'actor_id'    : str(actor_id),
        'actor_name'  : actor_name,
        'message'     : message,
        'thread_id'   : str(thread_id)    if thread_id    else None,
        'comment_id'  : str(comment_id)   if comment_id   else None,
        'community_id': str(community_id) if community_id else None,
    }

    await redis.publish(settings.REDIS_CHANNEL, json.dumps(payload))
