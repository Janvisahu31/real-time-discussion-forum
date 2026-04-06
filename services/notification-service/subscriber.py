import asyncio
import json
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from core.redis import get_redis
from core.database import AsyncSessionLocal
from models.notification import Notification
from websockets.notifications import notify_user


async def save_notification_to_db(notification_data: dict):
    """Save notification to database."""
    async with AsyncSessionLocal() as session:
        try:
            notification = Notification(
                recipient_id=uuid.UUID(notification_data['recipient_id']),
                actor_id=uuid.UUID(notification_data['actor_id']),
                actor_name=notification_data['actor_name'],
                notification_type=notification_data['notification_type'],
                target_type=notification_data['target_type'],
                target_id=uuid.UUID(notification_data['target_id']),
                is_read=False
            )
            session.add(notification)
            await session.commit()
            
            # Convert to dict for WebSocket sending
            return {
                'id': str(notification.id),
                'recipient_id': str(notification.recipient_id),
                'actor_id': str(notification.actor_id),
                'actor_name': notification.actor_name,
                'notification_type': notification.notification_type,
                'target_type': notification.target_type,
                'target_id': str(notification.target_id),
                'is_read': notification.is_read,
                'created_at': notification.created_at.isoformat(),
                'updated_at': notification.updated_at.isoformat(),
            }
        except Exception as e:
            print(f"Error saving notification to DB: {e}")
            return None


async def subscribe_to_notifications():
    """Subscribe to Redis pub/sub for notification events."""
    redis = await get_redis()
    
    if not redis:
        print("Redis not connected, waiting...")
        await asyncio.sleep(2)
        return await subscribe_to_notifications()

    pubsub = redis.pubsub()
    await pubsub.subscribe('notifications:events')
    print("Subscribed to notifications:events channel")

    try:
        async for message in pubsub.listen():
            if message['type'] == 'message':
                try:
                    event_data = json.loads(message['data'])
                    print(f"Received notification event: {event_data}")

                    # Save to database
                    notification_data = await save_notification_to_db(event_data)
                    
                    if notification_data:
                        # Push via WebSocket
                        recipient_id = uuid.UUID(event_data['recipient_id'])
                        await notify_user(recipient_id, notification_data)
                        print(f"Notified user {recipient_id}")

                except json.JSONDecodeError as e:
                    print(f"Error decoding message: {e}")
                except Exception as e:
                    print(f"Error processing notification: {e}")
    except Exception as e:
        print(f"Error in subscribe_to_notifications: {e}")
        await asyncio.sleep(2)
        return await subscribe_to_notifications()


async def start_subscriber():
    """Start the Redis subscriber as a background task."""
    await subscribe_to_notifications()
