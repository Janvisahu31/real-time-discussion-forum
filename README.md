# Stacktalk 🗨️

> **Advanced Real-Time Discussion Forum** — A production-grade microservices platform built with Django DRF, FastAPI, React, PostgreSQL, Redis, WebSocket, and Docker.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Live Features](#live-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Services](#services)
- [API Documentation](#api-documentation)
- [Database Design](#database-design)
- [Git Strategy](#git-strategy)
- [Design Patterns](#design-patterns)
- [Security](#security)
- [Testing](#testing)
- [Known Issues](#known-issues)
- [Future Improvements](#future-improvements)
- [Documentation](#documentation)

---

## Project Overview

Stacktalk is a full-stack, real-time discussion forum designed for developer communities. It demonstrates production-grade software engineering practices including microservices architecture, event-driven communication, asynchronous programming, JWT authentication, WebSocket real-time messaging, and containerized deployment.

The platform allows users to create and join communities, post discussions, engage through nested comment threads, chat in real-time, receive instant notifications, and search across all content simultaneously.

---

## Live Features

### Authentication
- Email and password registration with PBKDF2-SHA256 password hashing
- JWT login with access token (30 min) and refresh token (7 days)
- Automatic token refresh via Axios interceptors — invisible to users
- Server-side token blacklisting on logout
- Password reset via Gmail SMTP with 15-minute expiring single-use links
- Platform roles: Admin and Member

### Communities
- Any user can create a community and automatically becomes its Moderator
- Join and leave communities
- Community-specific threads visible to members only
- Real-time group chat via WebSocket
- Report system — reports route to community moderator, escalate to admin
- Moderators can delete and hide posts within their community only

### Threads and Comments
- Global threads visible to all authenticated users
- Community threads visible to members only
- Thread tagging and filtering by tag
- Multi-level nested comments up to 3 levels deep
- Like threads and comments (toggle, one like per user)
- Thread view count tracking
- Author avatars on threads and comments fetched live from auth service

### Real-Time
- New comments appear instantly for all users watching a thread
- Like count updates broadcast live
- Community group chat with join and leave announcements
- Personal notification stream with no polling
- Auto-reconnect on WebSocket disconnect

### Notifications
- Reply to your comment
- Comment on your thread
- Like on your thread or comment
- Mention via @username
- New thread in your community
- Real-time bell with unread count badge
- Full notifications page with unread filter and pagination

### Search
- Unified search across threads, communities, and users simultaneously
- Results tabbed by type
- Keyword highlighting in results
- Concurrent search requests with Promise.allSettled

### Profiles
- Avatar upload stored on disk with per-user folder
- Bio, location, website fields
- Tabbed profile page: My Profile, Edit, Communities, My Threads, Admin Panel
- Thread and comment stats
- Admin panel with full user management

---

## Architecture

```
Browser / Client
React SPA  ·  Vite  ·  React 18
REST (HTTP) + WebSocket (ws://)
          |
          | :80
    Nginx Gateway
Routing · SSL · Rate Limiting · WebSocket Upgrade
          |
    ______|______________________________
    |            |                      |
Auth :8001   Thread :8002         Notif :8003
Django DRF   FastAPI async        FastAPI async
    |            |                      |
JWT · Users  Threads · Comments   Redis consumer
Profiles     Communities          WS push
Avatars      Likes · Reports      Notif DB
Roles        WebSocket
Pwd reset
    |            |      publish         | subscribe
    |         Redis :6379 Pub/Sub · Cache
    |
PostgreSQL :5432
auth_schema      threads_schema       notifications_schema
users            communities          notifications
profiles         community_members
pwd_reset_tokens community_messages
                 threads
                 comments
                 likes
                 reports
```

### Key Architectural Decisions

| Decision | Choice | Reason |
|---|---|---|
| Architecture | Microservices | Independent scaling, best tool per domain |
| Auth framework | Django DRF | AbstractBaseUser, battle-tested auth, migrations |
| Async framework | FastAPI | Native async/await, WebSocket, Pydantic |
| Database isolation | Schemas per service | Logical isolation without multiple DB servers |
| Inter-service auth | Shared JWT secret | No network call to validate identity |
| Inter-service events | Redis pub/sub | Decoupled, fast, fire-and-forget |
| Avatar delivery | Redis cache + batch API | No logout needed on avatar change |

---

## Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Frontend | React | 18 |
| Build tool | Vite | 5 |
| HTTP client | Axios | 1.x |
| Client routing | React Router | 6 |
| Auth API | Django | 5 |
| Auth REST | Django REST Framework | 3.x |
| Thread / Notif API | FastAPI | 0.11x |
| ASGI server | Uvicorn | 0.3x |
| WSGI server | Gunicorn | 21.x |
| Auth ORM | Django ORM | built-in |
| Async ORM | SQLAlchemy | 2.0 |
| DB driver sync | psycopg2-binary | 2.9 |
| DB driver async | asyncpg | 0.29 |
| Database | PostgreSQL | 16 |
| Cache and Broker | Redis | 7 |
| Async Redis | aioredis | 2.x |
| JWT FastAPI | python-jose | 3.x |
| JWT Django | djangorestframework-simplejwt | 5.x |
| Validation | Pydantic | 2.x |
| Containerization | Docker + Compose | 24+ |
| API Gateway | Nginx | Alpine |
| Email | Gmail SMTP | — |
| Password hashing | PBKDF2-SHA256 | Django built-in |

---

## Project Structure

```
stacktalk/
├── README.md
├── docker-compose.yml
├── nginx/
│   └── nginx.conf
├── scripts/
│   └── init-db.sql
├── services/
│   ├── auth-service/               Django DRF — port 8001
│   │   ├── Dockerfile
│   │   ├── entrypoint.sh           runs migrations then starts gunicorn
│   │   ├── requirements.txt
│   │   ├── config/
│   │   │   ├── settings.py
│   │   │   ├── urls.py
│   │   │   └── wsgi.py
│   │   ├── authentication/         JWT, register, login, password reset
│   │   │   ├── models.py           User, PasswordResetToken
│   │   │   ├── serializers.py
│   │   │   ├── views.py
│   │   │   └── urls.py
│   │   └── users/                  Profiles, roles, avatar, batch endpoint
│   │       ├── models.py           Profile
│   │       ├── serializers.py
│   │       ├── views.py
│   │       ├── urls.py
│   │       ├── permissions.py      IsAdmin, IsOwnerOrAdmin
│   │       └── signals.py          auto-create profile on user create
│   │
│   ├── thread-service/             FastAPI — port 8002
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py         async engine, get_db dependency
│   │   │   ├── dependencies.py     JWT decode, CurrentUser
│   │   │   ├── redis.py
│   │   │   ├── publisher.py        publish events to Redis
│   │   │   └── notifications.py    extract_mentions helper
│   │   ├── models/
│   │   │   ├── community.py
│   │   │   ├── thread.py
│   │   │   └── report.py
│   │   ├── schemas/
│   │   ├── routers/
│   │   │   ├── communities.py
│   │   │   ├── threads.py
│   │   │   ├── comments.py
│   │   │   └── reports.py
│   │   └── websockets/
│   │       ├── manager.py          ConnectionManager singleton
│   │       ├── chat.py             /ws/chat/{community_id}
│   │       └── threads.py          /ws/threads/{thread_id}
│   │
│   └── notification-service/       FastAPI — port 8003
│       ├── Dockerfile
│       ├── requirements.txt
│       ├── main.py
│       ├── core/
│       │   ├── database.py
│       │   ├── dependencies.py
│       │   ├── redis.py
│       │   └── consumer.py         Redis subscriber background task
│       ├── models/
│       │   └── notification.py
│       ├── schemas/
│       ├── routers/
│       │   └── notifications.py
│       └── websockets/
│           ├── manager.py
│           └── handler.py          /ws/notifications
│
└── frontend/                       React — port 5173 dev / 80 prod
    ├── Dockerfile                  multi-stage: node build then nginx serve
    ├── nginx.conf                  SPA routing
    └── src/
        ├── api/
        │   ├── axiosInstance.js    auth service + interceptors
        │   ├── threadApi.js
        │   └── notificationApi.js
        ├── context/
        │   ├── AuthContext.jsx
        │   └── NotificationContext.jsx
        ├── hooks/
        │   ├── useWebSocket.js     auto-reconnect
        │   └── useUserProfiles.js  batch fetch + memory cache
        ├── components/
        │   ├── Layout.jsx
        │   ├── Navbar.jsx
        │   ├── NotificationBell.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── RoleGuard.jsx
        │   ├── profile/
        │   ├── threads/
        │   ├── community/
        │   └── ui/
        └── pages/
            ├── LoginPage.jsx
            ├── RegisterPage.jsx
            ├── ForgotPasswordPage.jsx
            ├── ResetPasswordPage.jsx
            ├── HomePage.jsx
            ├── ProfilePage.jsx
            ├── ThreadsPage.jsx
            ├── ThreadDetailPage.jsx
            ├── CreateThreadPage.jsx
            ├── SearchPage.jsx
            ├── NotificationsPage.jsx
            └── community/
```

---

## Getting Started

### Prerequisites

| Tool | Minimum Version |
|---|---|
| Python | 3.11+ |
| Node.js | 18+ |
| npm | 9+ |
| Docker | 24+ |
| Docker Compose | v2+ |
| Git | 2.x |

### Running with Docker (Recommended)

```bash
# Clone
git clone https://gitlab.com/yourusername/stacktalk.git
cd stacktalk

# Configure environment files (see Environment Variables section)

# Build and start everything
docker compose up --build -d

# View logs
docker compose logs -f

# Check all containers are healthy
docker compose ps

# Open in browser
# http://localhost
```

Stop everything:
```bash
docker compose down
```

Fresh start (wipes all data):
```bash
docker compose down -v
```

### Running Locally (Development)

```bash
# Start infrastructure only
docker compose up postgres redis nginx -d

# Auth service — terminal 1
cd services/auth-service
python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8001

# Thread service — terminal 2
cd services/thread-service
python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8002

# Notification service — terminal 3
cd services/notification-service
python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8003

# Frontend — terminal 4
cd frontend
npm install && npm run dev
# Open http://localhost:5173
```

### Making a user Admin

```bash
cd services/auth-service
python manage.py shell
```
```python
from authentication.models import User
u = User.objects.get(email='your@email.com')
u.role = 'admin'
u.save()
exit()
```

---

## Environment Variables

### Auth Service (`services/auth-service/.env`)

```env
SECRET_KEY=your-super-secret-django-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0

DB_NAME=stacktalk_db
DB_USER=stacktalk_user
DB_PASSWORD=stacktalk_pass
DB_HOST=localhost
DB_PORT=5432

CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-gmail@gmail.com
EMAIL_HOST_PASSWORD=your-16-char-app-password
DEFAULT_FROM_EMAIL=Stacktalk <your-gmail@gmail.com>
FRONTEND_URL=http://localhost:5173
```

### Thread Service (`services/thread-service/.env`)

```env
DEBUG=True
SECRET_KEY=thread-service-secret
DB_HOST=localhost
DB_PORT=5432
DB_NAME=stacktalk_db
DB_USER=stacktalk_user
DB_PASSWORD=stacktalk_pass
DB_SCHEMA=threads_schema
REDIS_URL=redis://localhost:6379/0
REDIS_CHANNEL=stacktalk_notifications
JWT_SECRET_KEY=your-super-secret-django-key
JWT_ALGORITHM=HS256
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
```

### Notification Service (`services/notification-service/.env`)

```env
DEBUG=True
SECRET_KEY=notification-service-secret
DB_HOST=localhost
DB_PORT=5432
DB_NAME=stacktalk_db
DB_USER=stacktalk_user
DB_PASSWORD=stacktalk_pass
DB_SCHEMA=notifications_schema
REDIS_URL=redis://localhost:6379/0
REDIS_CHANNEL=stacktalk_notifications
JWT_SECRET_KEY=your-super-secret-django-key
JWT_ALGORITHM=HS256
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
```

> When running in Docker change `DB_HOST=localhost` to `DB_HOST=postgres` and `REDIS_URL=redis://localhost:6379/0` to `REDIS_URL=redis://redis:6379/0` in all three files.

> For Gmail use an App Password not your real password. Enable 2-Step Verification in Google Account → Security → App Passwords.

> `JWT_SECRET_KEY` must be identical across auth, thread, and notification services. This is how services verify each other's tokens without network calls.

---

## Services

| Service | Port | Technology | Responsibility |
|---|---|---|---|
| Auth | 8001 | Django DRF + Gunicorn | JWT, users, profiles, avatar, password reset |
| Thread | 8002 | FastAPI + Uvicorn | Threads, comments, communities, WebSocket |
| Notification | 8003 | FastAPI + Uvicorn | Real-time notifications, Redis consumer |
| Frontend | 80 / 5173 | React + Nginx | Single-page application |
| PostgreSQL | 5432 | PostgreSQL 16 | Primary data store |
| Redis | 6379 | Redis 7 | Pub/Sub broker, avatar cache |
| Nginx | 80 | Nginx Alpine | API gateway, routing, media proxy |

---

## API Documentation

Swagger UI is available at:
- Thread service: `http://localhost:8002/docs`
- Notification service: `http://localhost:8003/docs`

### Quick Reference

```
Auth
POST   /api/auth/register/
POST   /api/auth/login/
POST   /api/auth/logout/
GET    /api/auth/me/
POST   /api/auth/token/refresh/
POST   /api/auth/forgot-password/
GET    /api/auth/validate-reset-token/?token=
POST   /api/auth/reset-password/

Users
GET    /api/users/profile/
PUT    /api/users/profile/
POST   /api/users/profile/avatar/
GET    /api/users/batch/?ids=uuid1,uuid2
GET    /api/users/search/?q=
GET    /api/users/                        (admin only)
PATCH  /api/users/{id}/role/             (admin only)
PATCH  /api/users/{id}/status/           (admin only)
GET    /api/users/{username}/

Threads
GET    /api/threads/search?q=
GET    /api/threads/my/threads
GET    /api/threads/
POST   /api/threads/
GET    /api/threads/{id}
PUT    /api/threads/{id}
DELETE /api/threads/{id}
POST   /api/threads/{id}/like

Comments
GET    /api/comments/thread/{id}
POST   /api/comments/thread/{id}
PUT    /api/comments/{id}
DELETE /api/comments/{id}
POST   /api/comments/{id}/like
POST   /api/comments/{id}/hide

Communities
GET    /api/communities/search?q=
GET    /api/communities/
POST   /api/communities/
GET    /api/communities/{id}
POST   /api/communities/{id}/join
POST   /api/communities/{id}/leave
GET    /api/communities/{id}/messages

Reports
POST   /api/reports/
GET    /api/reports/my-community
GET    /api/reports/admin
PATCH  /api/reports/{id}/resolve

Notifications
GET    /api/notifications/?unread_only=false
GET    /api/notifications/count
POST   /api/notifications/{id}/read
POST   /api/notifications/read-all
DELETE /api/notifications/{id}
DELETE /api/notifications/clear

WebSocket
ws://host/ws/chat/{community_id}?token=JWT
ws://host/ws/threads/{thread_id}?token=JWT
ws://host/ws/notifications?token=JWT
```

---

## Database Design

Three PostgreSQL schemas for service isolation:

| Schema | Tables |
|---|---|
| auth_schema | users, profiles, password_reset_tokens |
| threads_schema | communities, community_members, community_messages, threads, comments, likes, reports |
| notifications_schema | notifications |

Key design decisions:

- **UUID primary keys** on all tables — harder to enumerate, no sequential exposure, better for distributed systems
- **Nullable community_id on threads** — NULL means global thread visible to everyone, a UUID means community thread members only
- **Self-referential FK on comments** — parent_id points to another row in the same table enabling nested replies. depth stored to enforce 3-level limit without recursive queries
- **Denormalized counters** — like_count and comment_count stored on Thread and Comment directly. Avoids COUNT queries on every read, updated atomically on insert and delete
- **Denormalized author_name** — stored with every thread and comment at write time to avoid cross-service calls on reads

---

## Git Strategy

### Branch Model

```
main          production-ready, never push directly
  └── develop integration branch, all features merge here
        ├── feature/auth-jwt-registration
        ├── feature/thread-websocket-comments
        ├── feature/notifications-redis-consumer
        ├── fix/comment-duplicate-on-websocket
        └── chore/dockerize-all-services
```

### Branch Naming

```
feature/{service}-{description}      feature/auth-password-reset
fix/{service}-{description}          fix/thread-duplicate-comments
chore/{description}                  chore/dockerize-all-services
docs/{description}                   docs/add-api-reference
refactor/{description}               refactor/extract-notification-service
test/{description}                   test/auth-registration-edge-cases
```

### Commit Message Format (Conventional Commits)

```
type(scope): short description in present tense

[optional body explaining why, not what]

[optional footer: BREAKING CHANGE or issue reference]
```

**Types:**

| Type | When to use |
|---|---|
| feat | New feature |
| fix | Bug fix |
| chore | Maintenance, dependencies, config |
| docs | Documentation only |
| refactor | Code change without new feature or bug fix |
| test | Adding or updating tests |
| perf | Performance improvement |
| ci | CI/CD pipeline changes |

**Real commits from this project:**

```
feat(auth): add custom User model with UUID primary key and email login
feat(auth): add JWT register login logout and token refresh endpoints
feat(auth): add password reset via Gmail SMTP with 15-minute token expiry
feat(users): add profile model with avatar upload and auto-create via signals
feat(users): add tabbed profile page with admin panel and role management
feat(thread): add FastAPI service with async SQLAlchemy and asyncpg
feat(thread): add nested comments with self-referential FK and depth limit
feat(thread): add WebSocket group chat for communities via ConnectionManager
feat(thread): add Redis publisher for notification events
feat(notifications): extract as separate FastAPI service with Redis consumer
feat(notifications): add personal WebSocket room per user for real-time push
feat(search): add unified search across threads communities and users
fix(thread): prevent duplicate comments from WebSocket and local state
fix(cors): allow all localhost ports via regex pattern in dev
fix(notifications): add model_validator to populate alias fields in schema
chore(docker): add Dockerfiles for all four services
chore(docker): update docker-compose with full service stack and health checks
docs: add ADR BRD HLD LLD ER diagram and comprehensive README
```

### Pull Request Rules

1. Every feature branch opens a PR into `develop`
2. PR title follows conventional commit format
3. Self-review checklist before requesting review
4. Squash merge to keep main history clean
5. Never force-push to `main` or `develop`
6. Delete feature branch after merge

### Release Tagging

```bash
git tag -a v1.0.0 -m "Initial release — all core features complete"
git push origin v1.0.0
```

---

## Design Patterns

| Pattern | Where Used | What It Does |
|---|---|---|
| Repository Pattern | All services | Data access separated from business logic |
| Service Layer | get_tokens_for_user, publish_notification, build_comment_tree | Business logic in functions, not in views |
| Observer / Event-Driven | Thread publishes to Redis, Notification subscribes | Services communicate without knowing each other |
| Dependency Injection | FastAPI Depends() | DB session and current user injected into every route |
| Singleton | ConnectionManager, profileCache | One instance shared across all requests |
| Factory | UserManager.create_user() | Creates User instances with correct password hashing |
| Middleware Chain | Axios interceptors, Django middleware | Each layer inspects and modifies request or response |
| Strategy | IsAdmin, IsOwnerOrAdmin permission classes | Authorization logic swappable per endpoint |
| Facade | useWebSocket, useUserProfiles hooks | Complex logic behind simple React hook interface |
| Template Method | DRF ListAPIView | Override get_queryset and get_serializer_context |

---

## Security

| Concern | Implementation |
|---|---|
| Password hashing | PBKDF2-SHA256 with 600,000 iterations (Django default) |
| Access token expiry | 30 minutes |
| Refresh token expiry | 7 days |
| Token rotation | Every refresh issues new refresh token, old one blacklisted |
| Logout | Server-side blacklist — stolen refresh token cannot be reused |
| Password reset | secrets.token_urlsafe(48), 15-minute expiry, single-use flag |
| CORS | Explicit allowed origins per service, regex for dev localhost |
| File validation | MIME type check (image only) and 5MB size limit |
| Role enforcement | Server-side on every request — client-provided role never trusted |
| SQL injection | All queries via ORM parameterized — no raw SQL |
| Self-notification | Actor UUID checked against recipient UUID before creating notification |
| Email enumeration | Forgot password always returns 200 regardless of whether email exists |
| Secrets | All secrets in .env files which are in .gitignore |

---

## Testing

```bash
# Auth service unit tests
cd services/auth-service
python manage.py test

# Thread service tests
cd services/thread-service
pytest

# Frontend tests
cd frontend
npm test
```

Coverage areas:
- User registration with valid data, duplicate email, and weak password
- Login with correct credentials, wrong password, and inactive account
- JWT token refresh and blacklisting
- Password reset token creation, expiry enforcement, and single-use
- Permission classes for admin-only endpoints
- Thread CRUD and ownership checks
- Comment depth limit enforcement at 3 levels
- Like toggle preventing duplicates
- Community membership enforcement
- Moderator scope limited to own community

---

## Known Issues

| Issue | Status | Notes |
|---|---|---|
| WebSocket does not scale horizontally | Known | In-memory ConnectionManager. Needs Redis-backed manager for multi-server |
| Old threads show stale author name if user renames | By design | Denormalized author_name. Tradeoff for read performance |
| Notification events lost if service is down during event | Known | Redis pub/sub is fire-and-forget. Use persistent queue for guaranteed delivery |
| No email verification on registration | Roadmap | Users can register with any email address |
| Avatar update not reflected on old posts immediately | By design | Old posts fetch fresh avatar from auth service per browser session |

---

## Future Improvements

### Performance and Scale

- Redis-backed WebSocket manager to enable horizontal scaling of thread and notification services
- Elasticsearch for full-text search with relevance ranking replacing PostgreSQL ILIKE
- Celery task queue for async email delivery, notification processing, and image resizing
- CDN for avatar and media storage replacing local disk (AWS S3 or Cloudflare R2)
- PgBouncer connection pooler between services and PostgreSQL
- Redis caching for frequently read thread and community lists with write-through invalidation

### Features

- Email notifications (activity digest or real-time) via Celery and SendGrid
- Thread and comment edit history
- Polls inside threads
- Thread bookmarks / save for later
- @mention autocomplete dropdown while typing
- Two-factor authentication with TOTP
- OAuth sign in with Google and GitHub
- Moderation queue dashboard for pending reports
- Thread locking and pinning by moderators
- Rich text or Markdown editor for thread content
- Image attachments on threads and comments
- Multiple reaction types beyond single like
- Community discovery and trending sections

### DevOps and Production

- Kubernetes deployment with Helm charts and horizontal pod autoscaling
- GitLab CI/CD pipeline with lint, test, build, and deploy stages
- Grafana and Prometheus metrics for all services
- Centralized logging with ELK stack or Loki
- Per-user API rate limiting via Nginx or FastAPI middleware
- HTTPS with Let's Encrypt and automatic certificate renewal
- Automated PostgreSQL backups to S3 with point-in-time recovery
- HashiCorp Vault or AWS Secrets Manager replacing .env files
- Separate PostgreSQL databases per service for true microservice isolation
- Load testing with Locust to benchmark WebSocket connection limits

### Mobile

- React Native app for iOS and Android with push notifications
- Progressive Web App with service worker and offline support

---

## Documentation

| Document | Description |
|---|---|
| ADR_Architecture_Decision_Records.md | 10 decisions with context, rationale, alternatives, and consequences |
| BRD_Business_Requirements.md | 48 functional requirements, non-functional requirements, stakeholders |
| HLD_High_Level_Design.md | Architecture diagram, component descriptions, key flows, security |
| LLD_Low_Level_Design.md | Every model field, algorithms, full API spec, Docker dependency graph |
| ER_Diagram.html | Interactive entity relationship diagram for all three schemas |
| Stacktalk_Complete_Project_Notes.md | Full project notes with architecture and Q&A |
| Stacktalk_Deep_Technical_Notes.md | Code examples for every Django, FastAPI, React, JWT, WebSocket concept |

---

Built with Django · FastAPI · React · PostgreSQL · Redis · Docker