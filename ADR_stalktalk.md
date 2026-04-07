# Architecture Decision Records (ADR)
## Stacktalk — Advanced Real-Time Discussion Forum

---

## ADR-001: Microservices Architecture

**Date:** 2026-03-01  
**Status:** Accepted

### Context
We need to build a scalable discussion forum with real-time messaging, notifications, user management, and search. We must decide between a monolithic and microservices architecture.

### Decision
We will use a microservices architecture with four services:
- Auth Service (Django DRF)
- Thread Service (FastAPI)
- Notification Service (FastAPI)
- Search integrated into Thread Service

### Rationale
- Different services have different scaling needs. Thread service handles high read traffic; notification service handles event bursts.
- Auth and thread concerns are fundamentally different domains.
- Allows choosing the right technology per service (Django for auth ORM, FastAPI for async real-time).
- Teams can work independently on each service.

### Consequences
- Added complexity in deployment and inter-service communication.
- Need a shared JWT secret for cross-service authentication.
- Redis required as an event bus.
- Nginx required as an API gateway.

---

## ADR-002: Django DRF for Auth and User Service

**Date:** 2026-03-01  
**Status:** Accepted

### Context
We need a framework for the authentication and user management service.

### Decision
Use Django 5 with Django REST Framework.

### Rationale
- Django's `AbstractBaseUser` provides battle-tested password hashing (PBKDF2-SHA256), session management, and permission mixins.
- Django ORM has a mature migration system — critical for auth schema changes.
- `djangorestframework-simplejwt` integrates seamlessly.
- Django admin panel is useful for user management in development.
- Building secure auth from scratch in FastAPI would take significantly longer and risk security gaps.

### Alternatives Considered
- **FastAPI for all services** — Rejected because FastAPI has no equivalent of `AbstractBaseUser`. Password hashing, token blacklisting, and user management would require building from scratch.
- **Auth0/Keycloak** — Rejected because the requirement specifies building JWT auth ourselves.

### Consequences
- Auth service is synchronous (Django is sync by default).
- Must use `gunicorn` as the WSGI server.
- Django channels needed for any WebSocket in Django (not used — WebSockets delegated to FastAPI).

---

## ADR-003: FastAPI for Thread and Notification Services

**Date:** 2026-03-01  
**Status:** Accepted

### Context
Thread and notification services need to handle concurrent WebSocket connections and high-throughput async operations.

### Decision
Use FastAPI with `asyncpg` and SQLAlchemy async for thread and notification services.

### Rationale
- FastAPI is async-native using Python's `asyncio`.
- WebSocket support is built into FastAPI/Starlette.
- `asyncpg` is the fastest async PostgreSQL driver.
- Pydantic provides automatic request validation and response serialization.
- Auto-generated OpenAPI/Swagger documentation.
- A single thread can handle thousands of concurrent WebSocket connections without blocking.

### Alternatives Considered
- **Django Channels** — Rejected due to added complexity (ASGI layer, channel layers config). FastAPI is simpler and faster for pure async workloads.
- **Node.js/Express** — Rejected to keep the entire backend in Python for consistency.

### Consequences
- SQLAlchemy async models instead of Django ORM.
- Manual table creation (`create_all`) or Alembic for migrations.
- Need to drop and recreate tables during development when schema changes (no migration history).

---

## ADR-004: PostgreSQL with Separate Schemas Per Service

**Date:** 2026-03-01  
**Status:** Accepted

### Context
Microservices ideally have separate databases. We need to decide on database isolation strategy.

### Decision
Use one PostgreSQL instance with separate schemas per service:
- `auth_schema` — users, tokens, profiles
- `threads_schema` — threads, comments, likes, communities
- `notifications_schema` — notifications

### Rationale
- True separate databases add significant operational overhead for a project of this scale.
- Schema isolation provides logical separation — services cannot accidentally access each other's tables.
- `SET search_path TO schema_name, public` directs each service to its own tables.
- Single backup/restore process.
- Easier to manage in development.

### Alternatives Considered
- **Single schema** — Rejected due to no isolation between services.
- **Separate PostgreSQL instances** — Rejected due to operational complexity (3 servers, 3 backups, 3 connection pools).

### Consequences
- All services share the same PostgreSQL connection string but use different `search_path`.
- Schema must be created before tables (handled in `init-db.sql`).

---

## ADR-005: Redis for Pub/Sub and Caching

**Date:** 2026-03-01  
**Status:** Accepted

### Context
Services need to communicate for real-time events. Thread service needs to notify notification service when events occur.

### Decision
Use Redis as:
1. Pub/Sub message broker between services
2. Avatar URL cache
3. Session cache

### Rationale
- Redis pub/sub is sub-millisecond latency (in-memory).
- Services remain decoupled — thread service doesn't know notification service exists.
- `aioredis` provides async Redis client compatible with FastAPI.
- Redis already needed for Django session caching.
- One infrastructure component serves multiple purposes.

### Alternatives Considered
- **RabbitMQ** — Rejected due to added complexity. Redis pub/sub is sufficient for this use case.
- **Direct HTTP calls between services** — Rejected because it creates tight coupling and synchronous dependencies.
- **Kafka** — Overkill for this scale.

### Consequences
- Events are fire-and-forget. If notification service is down, events are lost (acceptable for notifications).
- Redis must be running for real-time features to work.

---

## ADR-006: JWT for Cross-Service Authentication

**Date:** 2026-03-01  
**Status:** Accepted

### Context
Services need to know who the user is without calling the auth service on every request.

### Decision
Use JWT tokens with shared secret across all services. Embed `user_id`, `username`, `role`, `email` as custom claims.

### Rationale
- Stateless — no network call needed to validate identity.
- Any service can decode and trust the token using the shared secret.
- Role is embedded — permission checks don't require DB lookups.
- Standard approach for microservices authentication.

### Alternatives Considered
- **Session tokens with Redis** — Rejected because every request would need a Redis lookup (network call).
- **Service-to-service HTTP calls to auth** — Rejected due to latency and tight coupling.
- **API keys** — Rejected because they don't carry user identity claims.

### Consequences
- All services must share `JWT_SECRET_KEY` — must be kept in sync.
- Rotating the secret requires restarting all services.
- If a token is compromised, it's valid until expiry (mitigated by 30-minute access token lifetime).

---

## ADR-007: WebSocket Connection Manager Pattern

**Date:** 2026-03-02  
**Status:** Accepted

### Context
Multiple users connect to the same thread or community chat room. Messages sent by one user must be delivered to all others in real time.

### Decision
Implement a `ConnectionManager` singleton class that maintains a dictionary of `room_id → [WebSocket connections]`.

### Rationale
- Simple and effective for single-server deployment.
- Room abstraction allows different room types (thread rooms, chat rooms, notification rooms) using the same manager.
- Singleton pattern ensures all routes share the same connection pool.

### Alternatives Considered
- **Redis pub/sub for WebSocket broadcast** — Would be needed for multi-server scaling. Deferred to future work.
- **Socket.IO** — Rejected to avoid JavaScript dependency in the Python backend.

### Consequences
- WebSocket connections are in-memory — does not scale horizontally (single server only).
- For production horizontal scaling, would need Redis-backed connection manager.

---

## ADR-008: Separate Notification Service

**Date:** 2026-03-10  
**Status:** Accepted

### Context
Initially considered adding notification logic inside the thread service. Decided to extract into a separate service.

### Decision
Notification service is a separate FastAPI service that subscribes to Redis events from thread service.

### Rationale
- Single Responsibility Principle — thread service handles threads, notification service handles notifications.
- Notification service can be scaled independently.
- If notification service goes down, thread posting still works (graceful degradation).
- Clean event-driven architecture — thread service publishes events, notification service subscribes.

### Consequences
- Additional service to deploy and maintain.
- Notifications are eventually consistent — small delay between event and notification delivery.

---

## ADR-009: Avatar Storage Strategy

**Date:** 2026-03-15  
**Status:** Accepted

### Context
Users upload profile pictures. We need to decide where to store them and how other services access them.

### Decision
- Store avatar files on disk using Django's `ImageField` in `media/avatars/user_{id}/`.
- Cache avatar URL in Redis (`user_avatar_{user_id}`, 7-day TTL) on upload/login.
- Frontend fetches avatars from auth service via batch endpoint (`/api/users/batch/`).
- Thread service reads avatar URL from Redis when posting (optional, for performance).

### Rationale
- Storing files in Django gives full control (resize, format validation, access control).
- Redis cache prevents repeated DB calls for avatar lookups.
- Batch endpoint allows frontend to fetch avatars for multiple users in one call.
- No logout required when avatar changes — Redis key updated immediately.

### Alternatives Considered
- **Store avatar URL in JWT** — Rejected because avatar changes would require logout/login to take effect.
- **Store avatar URL in thread/comment records** — Rejected because it duplicates data and old posts show outdated avatars.
- **S3/Cloud storage** — Deferred to production. Local disk sufficient for development.

### Consequences
- Media files need to be in a Docker volume shared between auth service and Nginx.
- In production, should migrate to S3 or similar object storage.

---

## ADR-010: React SPA with Vite

**Date:** 2026-03-01  
**Status:** Accepted

### Context
Need a frontend framework for the discussion forum UI.

### Decision
Use React 18 with Vite as the build tool.

### Rationale
- React's component model is ideal for a complex UI with many interactive elements.
- Vite provides extremely fast hot module replacement for development.
- Context API (built-in) is sufficient for global state — no Redux needed.
- Large ecosystem — react-router-dom, axios, etc.

### Consequences
- SPA routing requires Nginx to serve `index.html` for all routes (`try_files $uri /index.html`).
- Build output is static files — can be served by any web server.