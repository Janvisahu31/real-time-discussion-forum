import pytest
import pytest_asyncio
from contextlib import asynccontextmanager
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy import text
from jose import jwt

from main import app
from core.database import Base, get_db
from core.config import settings


# =========================
# TEST DATABASE CONFIG
# =========================

TEST_DB_URL = settings.DATABASE_URL
TEST_SCHEMA = "threads_schema_test"

# Engine and session factory — created lazily inside the session fixture
# so they live on the correct event loop.
engine_test = None
SessionTest = None


async def override_get_db():
    async with SessionTest() as session:
        await session.execute(text(f"SET search_path TO {TEST_SCHEMA}, public"))
        yield session


# =========================
# DB SETUP / TEARDOWN
# =========================


# Replace the app lifespan with a no-op so tests don't try to run
# create_tables() or connect_redis() with the production engine.
@asynccontextmanager
async def _test_lifespan(app):
    yield


app.router.lifespan_context = _test_lifespan


@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_test_db():
    global engine_test, SessionTest

    engine_test = create_async_engine(TEST_DB_URL, echo=False)
    SessionTest = async_sessionmaker(
        engine_test, class_=AsyncSession, expire_on_commit=False
    )

    async with engine_test.begin() as conn:
        await conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {TEST_SCHEMA}"))
        await conn.execute(text(f"SET search_path TO {TEST_SCHEMA}, public"))
        await conn.run_sync(Base.metadata.create_all)

    yield

    async with engine_test.begin() as conn:
        await conn.execute(text(f"DROP SCHEMA IF EXISTS {TEST_SCHEMA} CASCADE"))

    await engine_test.dispose()


# =========================
# JWT HELPER
# =========================


def _make_token(user_id: str, username: str, role: str) -> str:
    """Create a real JWT token that get_current_user can decode."""
    payload = {
        "user_id": user_id,
        "email": f"{username}@example.com",
        "username": username,
        "role": role,
    }
    return jwt.encode(
        payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM
    )


# =========================
# MOCK USERS
# =========================


MEMBER_USER = {
    "user_id": "00000000-0000-0000-0000-000000000001",
    "username": "testmember",
    "role": "member",
}

ADMIN_USER = {
    "user_id": "00000000-0000-0000-0000-000000000002",
    "username": "testadmin",
    "role": "admin",
}

MODERATOR_USER = {
    "user_id": "00000000-0000-0000-0000-000000000003",
    "username": "testmod",
    "role": "moderator",
}


@pytest.fixture
def member_user():
    from core.dependencies import CurrentUser

    return CurrentUser(**MEMBER_USER, email=f"{MEMBER_USER['username']}@example.com")


@pytest.fixture
def admin_user():
    from core.dependencies import CurrentUser

    return CurrentUser(**ADMIN_USER, email=f"{ADMIN_USER['username']}@example.com")


@pytest.fixture
def moderator_user():
    from core.dependencies import CurrentUser

    return CurrentUser(
        **MODERATOR_USER, email=f"{MODERATOR_USER['username']}@example.com"
    )


# =========================
# CLIENT FIXTURES
# =========================


@pytest_asyncio.fixture
async def member_client():
    app.dependency_overrides[get_db] = override_get_db
    token = _make_token(**MEMBER_USER)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {token}"},
    ) as client:
        yield client

    app.dependency_overrides.pop(get_db, None)


@pytest_asyncio.fixture
async def admin_client():
    app.dependency_overrides[get_db] = override_get_db
    token = _make_token(**ADMIN_USER)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {token}"},
    ) as client:
        yield client

    app.dependency_overrides.pop(get_db, None)


@pytest_asyncio.fixture
async def moderator_client():
    app.dependency_overrides[get_db] = override_get_db
    token = _make_token(**MODERATOR_USER)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {token}"},
    ) as client:
        yield client

    app.dependency_overrides.pop(get_db, None)