from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text
from .config import settings


# Async engine — never blocks
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)

# Session factory
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy models."""
    pass


async def get_db():
    """
    Dependency — yields a DB session per request.
    Automatically closes session when request is done.
    """
    async with AsyncSessionLocal() as session:
        try:
            # Set search path to notifications_schema
            await session.execute(
                text(f"SET search_path TO {settings.DB_SCHEMA}, public")
            )
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables():
    """
    Creates all tables on startup.
    Only runs if tables don't exist yet.
    """
    async with engine.begin() as conn:
        # Make sure schema exists
        await conn.execute(
            text(f"CREATE SCHEMA IF NOT EXISTS {settings.DB_SCHEMA}")
        )
        await conn.execute(
            text(f"SET search_path TO {settings.DB_SCHEMA}, public")
        )
        # Create all tables
        await conn.run_sync(Base.metadata.create_all)
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text
from .config import settings

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            await session.execute(
                text(f"SET search_path TO {settings.DB_SCHEMA}, public")
            )
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables():
    async with engine.begin() as conn:
        await conn.execute(
            text(f"CREATE SCHEMA IF NOT EXISTS {settings.DB_SCHEMA}")
        )
        await conn.execute(
            text(f"SET search_path TO {settings.DB_SCHEMA}, public")
        )
        await conn.run_sync(Base.metadata.create_all)