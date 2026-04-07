from urllib.parse import parse_qs

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from jose import JWTError, jwt
from core.config import settings
from .manager import manager

router = APIRouter()


@router.websocket('/ws/threads/{thread_id}/')
async def thread_updates(
    websocket: WebSocket,
    thread_id: str,
    token    : str = Query(...),
):
    """
    WebSocket endpoint for live thread updates.
    Clients connect to a thread room and receive
    real-time new comments and like count updates.
    """
    query_params = parse_qs(websocket.url.query)
    token = query_params.get("token", [None])[0]

    if not token:
        await websocket.close(code=1008)
        return
    
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        username = payload.get('username', 'unknown')
    except JWTError:
        await websocket.close(code=4001, reason='Unauthorized')
        return

    room_id = f"thread_{thread_id}"
    await manager.connect(websocket, room_id)

    try:
        while True:
            # Keep connection alive — client sends ping
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)