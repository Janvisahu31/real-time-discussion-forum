from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from jose import JWTError, jwt
from datetime import datetime
import json

from core.database import get_db
from core.config import settings
from models.community import CommunityMember, CommunityMessage, Community
from .manager import manager

router = APIRouter()


async def get_user_from_token(token: str) -> dict | None:
    """Decode JWT from WebSocket query param."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return {
            'user_id':  payload.get('user_id'),
            'username': payload.get('username'),
            'role':     payload.get('role', 'member'),
        }
    except JWTError:
        return None


@router.websocket('/ws/chat/{community_id}/')
async def community_chat(
    websocket : WebSocket,
    community_id: str,
    token     : str = Query(...),
    db        : AsyncSession = Depends(get_db),
):
    """
    WebSocket endpoint for community group chat.
    Only members of the community can connect.
    """
    # Authenticate
    user = await get_user_from_token(token)
    if not user:
        await websocket.close(code=4001, reason='Unauthorized')
        return

    # Check membership
    result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == user['user_id']
            )
        )
    )
    member = result.scalar_one_or_none()

    if not member and user['role'] != 'admin':
        await websocket.close(code=4003, reason='Not a member of this community')
        return

    # Connect to room
    room_id = f"chat_{community_id}"
    await manager.connect(websocket, room_id)

    # Announce join
    await manager.broadcast({
        'type'     : 'user_joined',
        'username' : user['username'],
        'room_size': manager.get_room_size(room_id),
        'timestamp': datetime.utcnow().isoformat(),
    }, room_id)

    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            content = payload.get('content', '').strip()

            if not content:
                continue

            # Save message to DB
            message = CommunityMessage(
                community_id=community_id,
                user_id=user['user_id'],
                username=user['username'],
                content=content,
            )
            db.add(message)
            await db.commit()
            await db.refresh(message)

            # Broadcast to all in room
            await manager.broadcast({
                'type'      : 'message',
                'id'        : str(message.id),
                'user_id'   : user['user_id'],
                'username'  : user['username'],
                'content'   : content,
                'timestamp' : message.created_at.isoformat(),
            }, room_id)

    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)
        await manager.broadcast({
            'type'     : 'user_left',
            'username' : user['username'],
            'room_size': manager.get_room_size(room_id),
            'timestamp': datetime.utcnow().isoformat(),
        }, room_id)