# High-Level Design (HLD)
## Stacktalk — Advanced Real-Time Discussion Forum

**Version:** 1.0  
**Date:** April 2026

---

## 1. System Overview

Stacktalk is a microservices-based real-time discussion forum. The system consists of four independent services orchestrated by an Nginx API gateway, backed by PostgreSQL and Redis, with a React single-page application as the frontend.

---

## 2. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser / Client                      │
│                   React SPA (Vite + React 18)                │
│              REST (HTTP) + WebSocket (ws://)                 │
└─────────────────────┬───────────────────────────────────────┘
                      │ port 80
┌─────────────────────▼───────────────────────────────────────┐
│                   Nginx — API Gateway                        │
│         Routing · SSL Termination · Rate Limiting            │
│                                                              │
│  /api/auth/*    /api/users/*    → Auth Service (8001)        │
│  /api/threads/* /api/communities/* → Thread Service (8002)  │
│  /api/notifications/* → Notification Service (8003)         │
│  /ws/chat/*  /ws/threads/* → Thread Service WebSocket       │
│  /ws/notifications → Notification Service WebSocket          │
│  /* → Frontend (React build)                                 │
└──────┬──────────────┬──────────────┬────────────────────────┘
       │              │              │
┌──────▼──────┐ ┌─────▼──────┐ ┌───▼────────────┐
│Auth Service │ │Thread Svc  │ │Notification Svc│
│Django DRF   │ │FastAPI     │ │FastAPI         │
│Port 8001    │ │Port 8002   │ │Port 8003       │
│             │ │            │ │                │
│- JWT auth   │ │- Threads   │ │- Redis consumer│
│- Users      │ │- Comments  │ │- WS push       │
│- Profiles   │ │- Communities│ │- Notif store  │
│- Avatars    │ │- Likes     │ │                │
│- Roles      │ │- Reports   │ └───────┬────────┘
│- Pwd reset  │ │- WebSocket │         │
└──────┬──────┘ └─────┬──────┘         │
       │              │    publish      │ subscribe
       │         ┌────▼────────────────▼────┐
       │         │    Redis (port 6379)       │
       │         │  Pub/Sub · Cache · Queue  │
       │         └───────────────────────────┘
       │
┌──────▼──────────────────────────────────────────────────────┐
│                    PostgreSQL (port 5432)                    │
│                                                             │
│  auth_schema          threads_schema    notifications_schema │
│  ├── users            ├── threads       └── notifications   │
│  ├── profiles         ├── comments                          │
│  └── pwd_reset_tokens ├── communities                       │
│                       ├── community_members                 │
│                       ├── community_messages                │
│                       ├── likes                             │
│                       └── reports                           │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Component Descriptions

### 3.1 React Frontend
- Single-page application built with React 18 and Vite
- Three Axios instances (one per backend service)
- Context API for global auth and notification state
- Custom hooks: `useWebSocket`, `useUserProfiles`
- React Router for client-side navigation
- WebSocket connections for real-time updates

### 3.2 Nginx API Gateway
- Single public entry point (port 80)
- Routes requests by URL path prefix
- Handles WebSocket protocol upgrade
- Serves React static build directly
- Proxies media files from auth service

### 3.3 Auth Service (Django DRF — port 8001)
- Custom User model with `AbstractBaseUser`
- JWT authentication with SimpleJWT
- Profile management with avatar upload
- Password reset via Gmail SMTP
- Role management (Admin/Member)
- Batch user endpoint for avatar fetching

### 3.4 Thread Service (FastAPI — port 8002)
- Async SQLAlchemy with asyncpg driver
- Thread and comment CRUD
- Community management
- Likes and reports
- WebSocket connection manager
- Redis publisher for notification events

### 3.5 Notification Service (FastAPI — port 8003)
- Redis subscriber (background asyncio task)
- Notification persistence in PostgreSQL
- Personal WebSocket room per user (`notif_{user_id}`)
- Notification CRUD (read, mark all read, delete)

### 3.6 PostgreSQL
- Version 16, Alpine image
- Three separate schemas for service isolation
- Initialized via `scripts/init-db.sql`
- Django migrations for auth schema
- SQLAlchemy `create_all` for threads/notifications schemas

### 3.7 Redis
- Version 7, Alpine image
- Pub/Sub channel: `stacktalk_notifications`
- Avatar URL cache: `user_avatar_{user_id}` (7-day TTL)
- Append-only persistence enabled

---

## 4. Key Flows

### 4.1 Authentication Flow
```
1. User POST /api/auth/login/ with email + password
2. Django validates credentials
3. JWT created with custom claims (user_id, username, role, email)
4. Access token (30 min) + Refresh token (7 days) returned
5. Frontend stores in localStorage
6. All subsequent requests include Authorization: Bearer {token}
7. On 401: Axios interceptor auto-refreshes token
```

### 4.2 Real-Time Comment Flow
```
1. User A opens thread page → connects ws://host/ws/threads/{id}
2. User B POST /api/comments/thread/{id}
3. Thread service saves comment to DB
4. Thread service broadcasts {type: 'new_comment'} to thread room
5. User A receives comment instantly via WebSocket
6. Thread service publishes event to Redis
7. Notification service receives event → saves notification → pushes to User A's notif room
```

### 4.3 Cross-Service JWT Validation
```
Thread service receives request:
Authorization: Bearer eyJhbGc...

jwt.decode(token, JWT_SECRET_KEY, algorithms=['HS256'])
→ {user_id: 'abc', username: 'hello', role: 'admin'}

No call to auth service needed.
```

---

## 5. Technology Stack Summary

| Layer | Technology | Version |
|---|---|---|
| Frontend | React | 18 |
| Build tool | Vite | 5 |
| HTTP client | Axios | 1.x |
| Routing | React Router | 6 |
| Auth API | Django | 5 |
| Auth API framework | Django REST Framework | 3.x |
| Thread/Notif API | FastAPI | 0.11x |
| ASGI server | Uvicorn | 0.3x |
| WSGI server | Gunicorn | 21.x |
| Auth ORM | Django ORM | built-in |
| Thread ORM | SQLAlchemy | 2.0 |
| DB driver (sync) | psycopg2-binary | 2.9 |
| DB driver (async) | asyncpg | 0.29 |
| Database | PostgreSQL | 16 |
| Cache/Broker | Redis | 7 |
| Async Redis | aioredis | 2.x |
| JWT | python-jose | 3.x |
| JWT (Django) | djangorestframework-simplejwt | 5.x |
| Containerization | Docker + Compose | 24+ |
| Gateway | Nginx | Alpine |
| Email | Gmail SMTP | - |

---

## 6. Security Design

| Concern | Implementation |
|---|---|
| Password storage | PBKDF2-SHA256 (Django built-in) |
| Authentication | JWT with 30-min access tokens |
| Token refresh | Rotating refresh tokens (7 days), blacklist on use |
| Logout | Refresh token blacklisted server-side |
| Password reset | Secure random token (48 bytes), 15-min expiry, single-use |
| CORS | Explicit allowed origins per service |
| File upload | Type validation + 5MB size limit |
| Role enforcement | Server-side on every request — never trust client |
| SQL injection | ORM parameterized queries (no raw SQL) |

---

## 7. Deployment Architecture (Docker)

```
docker-compose.yml
├── postgres          (infrastructure)
├── redis             (infrastructure)
├── auth-service      (gunicorn, 3 workers)
├── thread-service    (uvicorn, 2 workers)
├── notification-service (uvicorn, 2 workers)
├── frontend          (nginx static)
└── nginx             (gateway, port 80)

Volumes:
├── pgdata            (PostgreSQL data persistence)
├── redisdata         (Redis AOF persistence)
└── media_files       (shared between auth-service and nginx)

Network:
└── stacktalk-network (bridge, all services communicate by service name)
```