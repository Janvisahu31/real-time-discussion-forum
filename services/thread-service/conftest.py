import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy import text

from main import app
from core.database import Base, get_db
from core.dependencies import get_current_user
from core.config import settings


# =========================
# TEST DATABASE CONFIG
# =========================

TEST_DB_URL = settings.DATABASE_URL
TEST_SCHEMA = "threads_schema_test"

engine_test = create_async_engine(TEST_DB_URL, echo=False)
SessionTest = async_sessionmaker(engine_test, class_=AsyncSession, expire_on_commit=False)


async def override_get_db():
    async with SessionTest() as session:
        await session.execute(text(f"SET search_path TO {TEST_SCHEMA}, public"))
        yield session


# =========================
# DB SETUP / TEARDOWN
# =========================

@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_test_db():
    async with engine_test.begin() as conn:
        await conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {TEST_SCHEMA}"))
        await conn.execute(text(f"SET search_path TO {TEST_SCHEMA}, public"))
        await conn.run_sync(Base.metadata.create_all)

    yield

    async with engine_test.begin() as conn:
        await conn.execute(text(f"DROP SCHEMA IF EXISTS {TEST_SCHEMA} CASCADE"))


# =========================
# MOCK USERS
# =========================

def make_mock_user(user_id="test-user-id", username="testuser", role="member"):
    from core.dependencies import CurrentUser

    return CurrentUser(
        user_id=user_id,
        email=f"{username}@example.com",
        username=username,
        role=role,
    )


@pytest.fixture
def member_user():
    return make_mock_user("member-uuid-001", "testmember", "member")


@pytest.fixture
def admin_user():
    return make_mock_user("admin-uuid-001", "testadmin", "admin")


@pytest.fixture
def moderator_user():
    return make_mock_user("mod-uuid-001", "testmod", "moderator")


# =========================
# CLIENT FIXTURES
# =========================

@pytest_asyncio.fixture
async def member_client(member_user):
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: member_user

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as client:
        yield client

    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def admin_client(admin_user):
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: admin_user

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as client:
        yield client

    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def moderator_client(moderator_user):
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: moderator_user

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as client:
        yield client

    app.dependency_overrides.clear()