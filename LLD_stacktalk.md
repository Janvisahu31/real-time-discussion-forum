# Low-Level Design (LLD)
## Stacktalk — Advanced Real-Time Discussion Forum

**Version:** 1.0  
**Date:** April 2026

---

## 1. Auth Service — Low-Level Design

### 1.1 Models

#### User Model (`authentication/models.py`)
```
Table: auth_schema.users
├── id           UUID         PK, default=uuid4
├── email        VARCHAR(254) UNIQUE, NOT NULL
├── username     VARCHAR(50)  UNIQUE, NOT NULL
├── password     VARCHAR(128) NOT NULL (PBKDF2-SHA256 hash)
├── full_name    VARCHAR(150) default=''
├── role         ENUM         ('admin', 'member'), default='member'
├── is_active    BOOLEAN      default=True
├── is_staff     BOOLEAN      default=False
├── last_login   TIMESTAMP    nullable
├── created_at   TIMESTAMP    auto_now_add
└── updated_at   TIMESTAMP    auto_now

Indexes:
- email (unique)
- username (unique)
- role (for filtering)
```

#### Profile Model (`users/models.py`)
```
Table: auth_schema.profiles
├── id            UUID       PK, default=uuid4
├── user_id       UUID       FK → users.id, CASCADE, OneToOne
├── avatar        ImageField upload_to=avatars/user_{id}/, nullable
├── bio           TEXT       default=''
├── website       URL        default=''
├── location      VARCHAR(100) default=''
├── post_count    INTEGER    default=0
├── comment_count INTEGER    default=0
├── created_at    TIMESTAMP  auto_now_add
└── updated_at    TIMESTAMP  auto_now

Indexes:
- user_id (unique, OneToOne)
```

#### PasswordResetToken Model (`authentication/models.py`)
```
Table: auth_schema.password_reset_tokens
├── id         UUID         PK, default=uuid4
├── user_id    UUID         FK → users.id, CASCADE
├── token      VARCHAR(64)  UNIQUE, NOT NULL (secrets.token_urlsafe(48))
├── created_at TIMESTAMP    auto_now_add
├── expires_at TIMESTAMP    NOT NULL (created_at + 15 minutes)
└── is_used    BOOLEAN      default=False

Methods:
- is_valid() → bool: not is_used AND expires_at > now()
- create_for_user(user) → PasswordResetToken: invalidates old tokens, creates new
```

### 1.2 API Endpoints

```
POST   /api/auth/register/
  Input:  { email, username, full_name, password, password2 }
  Output: { message, user: UserSerializer, tokens: {access, refresh} }
  Logic:  Validate → create_user() → get_tokens_for_user()

POST   /api/auth/login/
  Input:  { email, password }
  Output: { message, user, tokens }
  Logic:  authenticate() → check is_active → get_tokens_for_user()
          → cache avatar in Redis

POST   /api/auth/logout/
  Auth:   Required
  Input:  { refresh }
  Output: { message }
  Logic:  RefreshToken(refresh).blacklist()

GET    /api/auth/me/
  Auth:   Required
  Output: UserSerializer (id, email, username, role, created_at)

POST   /api/auth/token/refresh/
  Input:  { refresh }
  Output: { access, refresh } (new tokens, old refresh blacklisted)

POST   /api/auth/forgot-password/
  Input:  { email }
  Output: { message } (always 200, even if email not found)
  Logic:  find user → PasswordResetToken.create_for_user() → send_mail()

GET    /api/auth/validate-reset-token/?token=
  Output: { valid: bool, username }

POST   /api/auth/reset-password/
  Input:  { token, password, password2 }
  Output: { message }
  Logic:  validate token → set_password() → token.is_used=True → blacklist all tokens

GET    /api/users/profile/
  Auth:   Required
  Output: PrivateUserSerializer (includes profile)

PUT    /api/users/profile/
  Auth:   Required
  Input:  { full_name, bio, website, location }
  Output: PrivateUserSerializer

POST   /api/users/profile/avatar/
  Auth:   Required
  Input:  multipart/form-data { avatar: File }
  Output: { avatar_url }
  Logic:  validate type/size → save to disk → refresh_from_db → build_absolute_uri
          → cache in Redis

GET    /api/users/batch/?ids=uuid1,uuid2
  Auth:   Required
  Output: { uuid1: {id, username, avatar, role}, ... }

GET    /api/users/search/?q=
  Auth:   Required
  Output: [PublicUserSerializer]
  Logic:  Q(username__icontains=q) | Q(full_name__icontains=q)

GET    /api/users/
  Auth:   Admin only
  Output: [AdminUserSerializer]

PATCH  /api/users/{id}/role/
  Auth:   Admin only
  Input:  { role: 'admin'|'member' }
  Logic:  cannot change own role

PATCH  /api/users/{id}/status/
  Auth:   Admin only
  Input:  { is_active: bool }

GET    /api/users/{username}/
  Auth:   Required
  Output: PublicUserSerializer
```

### 1.3 JWT Token Structure

```json
{
  "token_type": "access",
  "exp": 1775106817,
  "iat": 1775105017,
  "jti": "unique-token-id",
  "user_id": "uuid",
  "email": "user@example.com",
  "username": "username",
  "role": "member|admin",
  "avatar": "http://localhost:8001/media/avatars/..."
}
```

Signing: HMAC-SHA256 with `JWT_SECRET_KEY`

---

## 2. Thread Service — Low-Level Design

### 2.1 Models (`models/`)

#### Community (`models/community.py`)
```
Table: threads_schema.communities
├── id          UUID      PK
├── name        VARCHAR(100) UNIQUE, NOT NULL
├── description TEXT      nullable
├── created_by  UUID      NOT NULL (user_id from auth)
├── is_private  BOOLEAN   default=False
├── created_at  TIMESTAMP default=utcnow
└── updated_at  TIMESTAMP onupdate=utcnow

Relationships:
- members  → CommunityMember[] (cascade delete)
- threads  → Thread[]
- messages → CommunityMessage[] (cascade delete)
```

#### CommunityMember (`models/community.py`)
```
Table: threads_schema.community_members
├── id           UUID PK
├── community_id UUID FK → communities.id CASCADE
├── user_id      UUID NOT NULL
├── role         ENUM ('moderator', 'member') default='member'
└── joined_at    TIMESTAMP default=utcnow

Business rule: creator auto-assigned as 'moderator' on community create
```

#### CommunityMessage (`models/community.py`)
```
Table: threads_schema.community_messages
├── id           UUID PK
├── community_id UUID FK → communities.id CASCADE
├── user_id      UUID NOT NULL
├── username     VARCHAR(50) NOT NULL (denormalized for read performance)
├── content      TEXT NOT NULL
└── created_at   TIMESTAMP default=utcnow
```

#### Thread (`models/thread.py`)
```
Table: threads_schema.threads
├── id            UUID PK
├── title         VARCHAR(300) NOT NULL
├── content       TEXT NOT NULL
├── author_id     UUID NOT NULL
├── author_name   VARCHAR(50) NOT NULL (denormalized)
├── community_id  UUID FK → communities.id SET NULL, nullable
│                 NULL = global thread, UUID = community thread
├── tags          VARCHAR[] default=[]
├── is_pinned     BOOLEAN default=False
├── is_locked     BOOLEAN default=False
├── view_count    INTEGER default=0
├── like_count    INTEGER default=0 (denormalized counter)
├── comment_count INTEGER default=0 (denormalized counter)
├── created_at    TIMESTAMP default=utcnow
└── updated_at    TIMESTAMP onupdate=utcnow

Relationships:
- community → Community (nullable)
- comments  → Comment[] (cascade delete)
- likes     → Like[] (cascade delete)
```

#### Comment (`models/thread.py`)
```
Table: threads_schema.comments
├── id           UUID PK
├── thread_id    UUID FK → threads.id CASCADE
├── author_id    UUID NOT NULL
├── author_name  VARCHAR(50) NOT NULL
├── content      TEXT NOT NULL
├── parent_id    UUID FK → comments.id CASCADE, nullable
│                NULL = top-level, UUID = reply
├── depth        INTEGER default=0 (max 3)
├── like_count   INTEGER default=0
├── is_hidden    BOOLEAN default=False
├── created_at   TIMESTAMP default=utcnow
└── updated_at   TIMESTAMP onupdate=utcnow

Self-referential relationship:
- replies → Comment[] (where parent_id = this.id)
- parent  → Comment (where id = this.parent_id)
```

#### Like (`models/thread.py`)
```
Table: threads_schema.likes
├── id         UUID PK
├── user_id    UUID NOT NULL
├── thread_id  UUID FK → threads.id CASCADE, nullable
└── comment_id UUID FK → comments.id CASCADE, nullable

Constraint: exactly one of thread_id or comment_id is set
Toggle logic: if like exists → delete (unlike), else → create (like)
```

#### Report (`models/report.py`)
```
Table: threads_schema.reports
├── id           UUID PK
├── reporter_id  UUID NOT NULL
├── target_id    UUID NOT NULL
├── target_type  VARCHAR(20) ('thread' or 'comment')
├── community_id UUID FK → communities.id SET NULL, nullable
├── reason       ENUM ('spam','harassment','hate_speech','misinformation','other')
├── description  TEXT nullable
├── status       ENUM ('pending','resolved','dismissed') default='pending'
├── resolved_by  UUID nullable
├── created_at   TIMESTAMP default=utcnow
└── updated_at   TIMESTAMP onupdate=utcnow
```

### 2.2 Key Algorithms

#### Nested Comment Tree Builder
```python
def build_comment_tree(comments: list[Comment], parent_id=None) -> list[CommentResponse]:
    result = []
    for comment in comments:
        if comment.parent_id == parent_id:
            comment_response = CommentResponse(...)
            comment_response.replies = build_comment_tree(comments, comment.id)
            result.append(comment_response)
    return result

# Usage: fetch ALL comments for thread in ONE query, then build tree in Python
# Time complexity: O(n²) — acceptable for comment counts per thread
```

#### Permission Check for Moderation
```python
async def can_moderate(user, thread_or_comment, db):
    if user.role == 'admin':
        return True
    if thread.community_id:
        member = await db.execute(
            select(CommunityMember).where(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == user.user_id,
                CommunityMember.role == 'moderator'
            )
        )
        return member is not None
    return False
```

### 2.3 WebSocket Rooms

```
Room naming convention:
- chat_{community_id}   → community group chat
- thread_{thread_id}    → live thread updates (new comments, likes)

ConnectionManager.rooms = {
    "chat_abc123":   [ws1, ws2, ws3],
    "thread_xyz789": [ws4, ws5],
}

Message types broadcast to rooms:
- {type: 'message', content, username, timestamp}      → chat room
- {type: 'user_joined', username, room_size}           → chat room
- {type: 'user_left', username, room_size}             → chat room
- {type: 'new_comment', comment: CommentResponse}      → thread room
- {type: 'new_thread', thread: ThreadResponse}         → chat room
- {type: 'like_update', thread_id, like_count, liked}  → thread room
```

### 2.4 Redis Event Payload Format

```json
{
  "event_type": "comment_created | reply_created | thread_liked | comment_liked | user_mentioned | community_post",
  "recipient_id": "uuid",
  "actor_id": "uuid",
  "actor_name": "username",
  "message": "human readable notification text",
  "thread_id": "uuid | null",
  "comment_id": "uuid | null",
  "community_id": "uuid | null"
}
```

---

## 3. Notification Service — Low-Level Design

### 3.1 Model

#### Notification (`models/notification.py`)
```
Table: notifications_schema.notifications
├── id           UUID PK
├── recipient_id UUID NOT NULL
├── actor_id     UUID NOT NULL
├── actor_name   VARCHAR(50) NOT NULL
├── type         ENUM ('reply','comment','like_thread','like_comment','mention','community_post')
├── thread_id    UUID nullable
├── comment_id   UUID nullable
├── community_id UUID nullable
├── message      TEXT NOT NULL
├── is_read      BOOLEAN default=False
└── created_at   TIMESTAMP default=utcnow

Index: recipient_id (for fast user-specific queries)
```

### 3.2 Consumer Logic

```
start_consumer():
    1. Connect to Redis
    2. Subscribe to 'stacktalk_notifications' channel
    3. Loop forever:
       a. Receive message from channel
       b. Parse JSON payload
       c. Skip if recipient_id == actor_id (no self-notifications)
       d. Map event_type to NotificationType enum
       e. Open DB session
       f. INSERT into notifications table
       g. COMMIT
       h. Look up WebSocket room 'notif_{recipient_id}'
       i. If room exists → send_json(notification data)
    4. On error: sleep 3s, reconnect

WebSocket room: notif_{user_id}
Each user has exactly one personal room.
Room created when user connects to /ws/notifications.
Room deleted when user disconnects.
```

### 3.3 API Endpoints

```
GET  /api/notifications/?skip=0&limit=30&unread_only=false
POST /api/notifications/{id}/read
POST /api/notifications/read-all
GET  /api/notifications/count  → { unread: int, total: int }
DELETE /api/notifications/{id}
DELETE /api/notifications/clear

WS /ws/notifications?token=JWT
   → joins room notif_{user_id}
   → receives: { type: 'notification', id, notif_type, actor_name, message, ... }
```

---

## 4. Frontend — Low-Level Design

### 4.1 State Management

```
AuthContext (global):
├── user: UserObject | null
├── loading: boolean
├── login(email, password) → Promise
├── register(formData) → Promise
└── logout() → Promise

NotificationContext (global):
├── unreadCount: number
├── setUnreadCount(n) → void
└── fetchUnreadCount() → Promise

Local component state (useState):
├── threads: Thread[]
├── comments: Comment[]
├── communities: Community[]
└── notifications: Notification[]
```

### 4.2 API Routing

```
axiosInstance.js    → baseURL: ''   → /api/auth/*, /api/users/*
threadApi.js        → baseURL: ''   → /api/threads/*, /api/communities/*
notificationApi.js  → baseURL: ''   → /api/notifications/*

All relative URLs → Nginx routes to correct service
```

### 4.3 WebSocket URL Pattern

```javascript
// Production (through Nginx)
`ws://${window.location.host}/ws/chat/${communityId}?token=${token}`
`ws://${window.location.host}/ws/threads/${threadId}?token=${token}`
`ws://${window.location.host}/ws/notifications?token=${token}`
```

### 4.4 Key Component Interactions

```
App
├── AuthProvider
│   └── NotificationProvider
│       ├── Navbar (NotificationBell, search, user menu)
│       └── Routes
│           ├── ProtectedRoute (checks user, redirects to /login)
│           │   ├── Layout (Navbar + main content)
│           │   │   ├── HomePage
│           │   │   ├── ThreadsPage → ThreadCard[] → useUserProfiles
│           │   │   ├── ThreadDetailPage → CommentSection → CommentItem[]
│           │   │   ├── CommunityPage → ChatWindow (useWebSocket)
│           │   │   ├── ProfilePage → Tabs → [Identity|Edit|Communities|Threads|Admin]
│           │   │   ├── SearchPage → [ThreadResults|CommunityResults|UserResults]
│           │   │   └── NotificationsPage
│           └── LoginPage / RegisterPage / ForgotPasswordPage / ResetPasswordPage
```

### 4.5 Avatar Fetch Strategy

```
useUserProfiles(userIds: string[]):
1. Filter userIds not in profileCache (module-level object)
2. If all cached: return from cache immediately
3. If uncached: GET /api/users/batch/?ids=uuid1,uuid2,...
4. Store results in profileCache
5. Return merged cached + fresh results

profileCache = {}  // lives for entire browser session

Cache key: user_id (UUID string)
Cache value: { id, username, avatar, role, full_name }
```

---

## 5. Docker Compose Service Dependencies

```
postgres  ← (no deps)
redis     ← (no deps)
auth-service      ← depends_on: postgres (healthy), redis (healthy)
thread-service    ← depends_on: postgres (healthy), redis (healthy)
notification-svc  ← depends_on: postgres (healthy), redis (healthy)
frontend          ← depends_on: auth-service, thread-service, notification-service
nginx             ← depends_on: all services
```

---

## 6. Error Handling Strategy

| Layer | Strategy |
|---|---|
| Django views | Serializer validation → 400, Permission denied → 403, Not found → 404 |
| FastAPI routes | Pydantic validation → 422, HTTPException → custom status |
| JWT errors | JWTError caught → 401 Unauthorized |
| Redis publish | Wrapped in try/except, fails silently (non-critical) |
| WebSocket | WebSocketDisconnect caught, connection removed from room |
| Axios | Response interceptor catches 401, auto-refreshes token |
| React components | try/catch in async handlers, error state displayed to user |
| Email send | fail_silently=False for SMTP, error returned to user |