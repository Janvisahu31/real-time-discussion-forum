from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from core.config import settings
from core.database import create_tables
from core.redis import connect_redis, disconnect_redis
from routers import communities, threads, comments, reports
from websockets.chat import router as chat_router
from websockets.threads import router as threads_ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs on startup and shutdown."""
    # Startup
    await create_tables()
    await connect_redis()
    print('Thread service started')
    yield
    # Shutdown
    await disconnect_redis()
    print('Thread service stopped')


app = FastAPI(
    title='Stacktalk Thread Service',
    version='1.0.0',
    lifespan=lifespan,
)

origins = [
    "http://localhost:5173",
]

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^http://localhost:\d+$", 
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

# REST routers
app.include_router(communities.router, prefix='/api/communities', tags=['communities'])
app.include_router(threads.router,     prefix='/api/threads',     tags=['threads'])
app.include_router(comments.router,    prefix='/api/comments',    tags=['comments'])
app.include_router(reports.router,     prefix='/api/reports',     tags=['reports'])

# WebSocket routers
app.include_router(chat_router)
app.include_router(threads_ws_router)


@app.get('/health')
async def health():
    return {'status': 'ok', 'service': 'thread-service'}