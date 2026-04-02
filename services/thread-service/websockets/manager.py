from fastapi import WebSocket



class ConnectionManager:
    """
    Manages active WebSocket connections grouped by room.
    A room is either a community_id (for group chat)
    or a thread_id (for live thread updates).
    """

    def __init__(self):
        # room_id → list of active WebSocket connections
        self.rooms: dict[str, list[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        if room_id not in self.rooms:
            self.rooms[room_id] = []
        self.rooms[room_id].append(websocket)

    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.rooms:
            self.rooms[room_id].remove(websocket)
            if not self.rooms[room_id]:
                del self.rooms[room_id]

    async def broadcast(self, message: dict, room_id: str):
        """Send a message to all connections in a room."""
        if room_id not in self.rooms:
            return
        disconnected = []
        for connection in self.rooms[room_id]:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.append(connection)
        # Clean up dead connections
        for conn in disconnected:
            self.rooms[room_id].remove(conn)

    async def send_personal(self, message: dict, websocket: WebSocket):
        """Send a message to one specific connection."""
        await websocket.send_json(message)

    def get_room_size(self, room_id: str) -> int:
        return len(self.rooms.get(room_id, []))


# Global instance — shared across all routes
manager = ConnectionManager()