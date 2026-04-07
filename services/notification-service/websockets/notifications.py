import json
import jwt
import uuid
from fastapi import APIRouter, WebSocketException, Depends
from fastapi.websockets import WebSocket
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from core.database import get_db, AsyncSessionLocal
from core.config import settings
from models.notification import Notification

router = APIRouter()

# Track connected WebSocket clients by user_id
connected_clients: dict[uuid.UUID, list[WebSocket]] = {}


async def get_user_id_from_token(token: str) -> uuid.UUID:
    """Extract user_id from JWT token."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise Exception("Invalid token")
        return uuid.UUID(user_id)
    except Exception:
        raise Exception("Invalid token")


async def broadcast_to_user(user_id: uuid.UUID, message: dict):
    """Send a message to all WebSocket connections for a specific user."""
    if user_id not in connected_clients:
        return

    disconnected = []
    for ws in connected_clients[user_id]:
        try:
            await ws.send_json(message)
        except Exception as e:
            disconnected.append(ws)

    # Remove disconnected clients
    for ws in disconnected:
        try:
            connected_clients[user_id].remove(ws)
        except:
            pass


@router.websocket('/ws/notifications/')
async def websocket_notifications_endpoint(websocket: WebSocket, token: str = None):
    """WebSocket endpoint for real-time notifications."""
    if not token:
        await websocket.close(code=1008, reason="Missing token")
        return

    try:
        user_id = await get_user_id_from_token(token)
    except Exception:
        await websocket.close(code=1008, reason="Invalid token")
        return

    await websocket.accept()

    # Register client
    if user_id not in connected_clients:
        connected_clients[user_id] = []
    connected_clients[user_id].append(websocket)

    try:
        while True:
            data = await websocket.receive_text()
            # Handle heartbeat pings
            if data == 'ping':
                await websocket.send_text('pong')
    except Exception as e:
        # Client disconnected
        pass
    finally:
        try:
            connected_clients[user_id].remove(websocket)
            if not connected_clients[user_id]:
                del connected_clients[user_id]
        except:
            pass
        await websocket.close()


async def notify_user(user_id: uuid.UUID, notification_data: dict):
    """Push a notification to a connected user."""
    message = {
        'type': 'notification',
        **notification_data
    }
    await broadcast_to_user(user_id, message)
