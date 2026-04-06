from fastapi import WebSocket
from typing import Dict, List


class ConnectionManager:
    def __init__(self):
        self.rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        if room_id not in self.rooms:
            self.rooms[room_id] = []
        self.rooms[room_id].append(websocket)

    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.rooms:
            if websocket in self.rooms[room_id]:
                self.rooms[room_id].remove(websocket)
            if not self.rooms[room_id]:
                del self.rooms[room_id]

    async def broadcast(self, message: dict, room_id: str):
        if room_id not in self.rooms:
            return
        disconnected = []
        for connection in self.rooms[room_id]:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.append(connection)
        for conn in disconnected:
            if conn in self.rooms.get(room_id, []):
                self.rooms[room_id].remove(conn)

    async def send_personal(self, message: dict, websocket: WebSocket):
        await websocket.send_json(message)

    def get_room_size(self, room_id: str) -> int:
        return len(self.rooms.get(room_id, []))


manager = ConnectionManager()