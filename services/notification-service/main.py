import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from core.config import settings
from core.database import create_tables
from core.redis import connect_redis, disconnect_redis
from core.consumer import start_consumer
from routers.notifications import router as notifications_router
from websockets.handler import router as ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await create_tables()
    await connect_redis()

    # Start Redis consumer as background task
    consumer_task = asyncio.create_task(start_consumer())
    print('Notification service started')

    yield

    # Shutdown
    consumer_task.cancel()
    try:
        await consumer_task
    except asyncio.CancelledError:
        pass
    await disconnect_redis()
    print('Notification service stopped')


app = FastAPI(
    title='Stacktalk Notification Service',
    version='1.0.0',
    lifespan=lifespan,
)
origins = [
    "http://localhost:5173",
]


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^http://localhost:\d+$", 
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

app.include_router(notifications_router, prefix='/api/notifications', tags=['notifications'])
app.include_router(ws_router)


@app.get('/health')
async def health():
    return {'status': 'ok', 'service': 'notification-service'}