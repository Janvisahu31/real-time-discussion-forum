import json
import asyncio
from uuid import UUID
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from core.config import settings
from core.database import AsyncSessionLocal
from core.redis import get_redis
from models.notification import Notification, NotificationType
from websockets.manager import manager


async def process_event(event: dict, db: AsyncSession):
    """
    Processes a single notification event from Redis.
    Creates DB record and pushes WebSocket to recipient.
    """
    event_type   = event.get('event_type')
    recipient_id = event.get('recipient_id')
    actor_id     = event.get('actor_id')
    actor_name   = event.get('actor_name')
    message      = event.get('message')
    thread_id    = event.get('thread_id')
    comment_id   = event.get('comment_id')
    community_id = event.get('community_id')

    # Skip self-notifications
    if str(recipient_id) == str(actor_id):
        return

    # Map event type to NotificationType
    type_map = {
        'comment_created' : NotificationType.COMMENT,
        'reply_created'   : NotificationType.REPLY,
        'thread_liked'    : NotificationType.LIKE_THREAD,
        'comment_liked'   : NotificationType.LIKE_COMMENT,
        'user_mentioned'  : NotificationType.MENTION,
        'community_post'  : NotificationType.COMMUNITY_POST,
    }

    notif_type = type_map.get(event_type)
    if not notif_type:
        print(f"Unknown event type: {event_type}")
        return

    # Set search path
    await db.execute(
        text(f"SET search_path TO {settings.DB_SCHEMA}, public")
    )

    # Save notification to DB
    notification = Notification(
        recipient_id = UUID(recipient_id),
        actor_id     = UUID(actor_id),
        actor_name   = actor_name,
        type         = notif_type,
        message      = message,
        thread_id    = UUID(thread_id)    if thread_id    else None,
        comment_id   = UUID(comment_id)   if comment_id   else None,
        community_id = UUID(community_id) if community_id else None,
    )
    db.add(notification)
    await db.commit()
    await db.refresh(notification)

    # Push via WebSocket to recipient's room
    await manager.broadcast(
        {
            'type'        : 'notification',
            'id'          : str(notification.id),
            'notif_type'  : notif_type.value,
            'actor_name'  : actor_name,
            'message'     : message,
            'thread_id'   : str(thread_id)    if thread_id    else None,
            'comment_id'  : str(comment_id)   if comment_id   else None,
            'community_id': str(community_id) if community_id else None,
            'is_read'     : False,
            'created_at'  : notification.created_at.isoformat(),
        },
        room_id=f"notif_{recipient_id}"
    )
    print(f"Notification sent to {recipient_id}: {message}")


async def start_consumer():
    """
    Background task that subscribes to Redis channel
    and processes incoming notification events.
    """
    print(f"Starting Redis consumer on channel: {settings.REDIS_CHANNEL}")

    while True:
        try:
            redis = await get_redis()
            if not redis:
                print("Redis not ready — retrying in 2s")
                await asyncio.sleep(2)
                continue

            pubsub = redis.pubsub()
            await pubsub.subscribe(settings.REDIS_CHANNEL)
            print(f"Subscribed to Redis channel: {settings.REDIS_CHANNEL}")

            async for message in pubsub.listen():
                if message['type'] != 'message':
                    continue
                try:
                    event = json.loads(message['data'])
                    async with AsyncSessionLocal() as db:
                        await process_event(event, db)
                except Exception as e:
                    print(f"Error processing event: {e}")

        except Exception as e:
            print(f"Consumer error: {e} — restarting in 3s")
            await asyncio.sleep(3)