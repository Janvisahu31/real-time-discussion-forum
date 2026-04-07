from urllib.parse import parse_qs

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from jose import JWTError, jwt
from core.config import settings
from .manager import manager

router = APIRouter()


@router.websocket('/ws/notifications/')
async def notification_stream(
    websocket: WebSocket,
    token    : str = Query(...),
):
    """
    Personal notification WebSocket.
    Each user connects to their own room: notif_{user_id}
    Redis consumer pushes notifications here in real time.
    """
    query_params = parse_qs(websocket.url.query)
    token = query_params.get("token", [None])[0]

    if not token:
        await websocket.close(code=403)
        return
    
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        user_id = payload.get('user_id')
        if not user_id:
            await websocket.close(code=4001, reason='Unauthorized')
            return
    except JWTError:
        await websocket.close(code=4001, reason='Unauthorized')
        return

    room_id = f"notif_{user_id}"
    await manager.connect(websocket, room_id)

    await manager.send_personal(
        {'type': 'connected', 'user_id': user_id},
        websocket
    )

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)