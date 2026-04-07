# Business Requirements Document (BRD)
## Stacktalk — Advanced Real-Time Discussion Forum

**Version:** 1.0  
**Date:** April 2026  
**Status:** Final

---

## 1. Executive Summary

Stacktalk is an advanced real-time discussion forum that enables users to create communities, post discussions, engage through comments, and communicate via real-time messaging. The platform supports role-based access control, real-time notifications, and unified search across all content types.

---

## 2. Business Objectives

| ID | Objective |
|---|---|
| BO-01 | Provide a scalable platform for developer communities to discuss, share knowledge, and collaborate |
| BO-02 | Enable real-time communication to increase user engagement |
| BO-03 | Support moderated communities to maintain content quality |
| BO-04 | Provide administrators with tools to manage users and platform health |

---

## 3. Stakeholders

| Role | Responsibility |
|---|---|
| Platform Admin | Manages users, roles, and platform-wide settings |
| Community Moderator | Manages content within their community |
| Member | Creates content, participates in discussions |
| Guest (unauthenticated) | No access — registration required |

---

## 4. Functional Requirements

### 4.1 User Management

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Users shall register with email and password | Must Have |
| FR-02 | Users shall log in using JWT-based authentication | Must Have |
| FR-03 | System shall issue access token (30 min) and refresh token (7 days) on login | Must Have |
| FR-04 | Users shall update their profile (name, avatar, bio, location, website) | Must Have |
| FR-05 | Users shall reset their password via email link (expires 15 min) | Must Have |
| FR-06 | Users shall upload a profile avatar (max 5MB, jpg/png/gif/webp) | Should Have |

### 4.2 Role and Permission Management

| ID | Requirement | Priority |
|---|---|---|
| FR-07 | System shall support roles: Admin and Member (platform-level) | Must Have |
| FR-08 | System shall support Moderator role at community level | Must Have |
| FR-09 | Admin shall promote or demote any user's platform role | Must Have |
| FR-10 | Admin shall activate or deactivate any user account | Must Have |
| FR-11 | Creator of a community automatically becomes its Moderator | Must Have |
| FR-12 | Moderator can delete, hide, or ban posts only within their community | Must Have |
| FR-13 | Admin can perform moderator actions across all communities | Must Have |

### 4.3 Communities

| ID | Requirement | Priority |
|---|---|---|
| FR-14 | Any authenticated user shall create a community | Must Have |
| FR-15 | Users shall join or leave communities | Must Have |
| FR-16 | Community threads shall be visible to members only | Must Have |
| FR-17 | Communities shall have a real-time group chat | Must Have |
| FR-18 | Community moderators shall view and resolve reports within their community | Must Have |

### 4.4 Threads and Comments

| ID | Requirement | Priority |
|---|---|---|
| FR-19 | Authenticated users shall create global threads (visible to all) | Must Have |
| FR-20 | Community members shall create community-specific threads | Must Have |
| FR-21 | System shall display threads with pagination (20 per page) | Must Have |
| FR-22 | Users shall comment on threads | Must Have |
| FR-23 | System shall support multi-level nested comments (max 3 levels) | Must Have |
| FR-24 | Users shall like threads and comments (one like per user) | Must Have |
| FR-25 | Users shall edit and delete their own posts | Must Have |
| FR-26 | Thread view count shall increment on each view | Should Have |
| FR-27 | Users shall report threads and comments with a reason | Must Have |

### 4.5 Real-Time Communication

| ID | Requirement | Priority |
|---|---|---|
| FR-28 | New comments shall appear on all connected clients instantly via WebSocket | Must Have |
| FR-29 | Like count updates shall broadcast to all connected clients instantly | Must Have |
| FR-30 | Community group chat messages shall deliver in real time | Must Have |
| FR-31 | WebSocket connections shall auto-reconnect on disconnect | Should Have |

### 4.6 Notifications

| ID | Requirement | Priority |
|---|---|---|
| FR-32 | Users shall receive real-time notification when someone replies to their comment | Must Have |
| FR-33 | Users shall receive notification when someone comments on their thread | Must Have |
| FR-34 | Users shall receive notification when someone likes their thread | Must Have |
| FR-35 | Users shall receive notification when someone likes their comment | Must Have |
| FR-36 | Users shall receive notification when mentioned via @username | Must Have |
| FR-37 | Community members shall receive notification when a new thread is posted | Should Have |
| FR-38 | Users shall mark notifications as read individually or all at once | Must Have |
| FR-39 | Users shall delete notifications | Should Have |

### 4.7 Search

| ID | Requirement | Priority |
|---|---|---|
| FR-40 | Users shall search threads by title, content, and tags | Must Have |
| FR-41 | Users shall search communities by name and description | Must Have |
| FR-42 | Users shall search users by username and full name | Must Have |
| FR-43 | Search results shall be tabbed by content type (All, Threads, Communities, Users) | Should Have |
| FR-44 | Matching keywords shall be highlighted in search results | Should Have |

### 4.8 Dashboards

| ID | Requirement | Priority |
|---|---|---|
| FR-45 | Admin dashboard shall show all users with role management controls | Must Have |
| FR-46 | Profile page shall show user's communities with role in each | Must Have |
| FR-47 | Profile page shall show user's created threads with stats | Must Have |
| FR-48 | Profile page shall show moderator's community reports | Should Have |

---

## 5. Non-Functional Requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | API response time | < 200ms for 95% of requests |
| NFR-02 | WebSocket message delivery | < 100ms latency |
| NFR-03 | System uptime | 99.5% |
| NFR-04 | Concurrent WebSocket connections | Support 500+ |
| NFR-05 | Password security | PBKDF2-SHA256 hashing |
| NFR-06 | Token security | Access token: 30 min, Refresh: 7 days |
| NFR-07 | File upload size | Max 5MB for avatars |
| NFR-08 | Containerization | All services must run in Docker |
| NFR-09 | API documentation | Auto-generated via OpenAPI/Swagger |

---

## 6. Constraints

- Backend must use Django DRF and FastAPI
- Frontend must use React
- Database must be PostgreSQL
- All services must be containerized with Docker
- Must implement asynchronous operations
- Must use JWT for authentication

---

## 7. Assumptions

- Users have a modern browser with WebSocket support
- Gmail SMTP is available for password reset emails
- Development environment runs on localhost
- Production deployment uses a single server (horizontal scaling deferred)

---

## 8. Out of Scope (v1.0)

- Mobile native apps (iOS/Android)
- Payment/subscription features
- Video/audio calls
- Email notifications (except password reset)
- Full-text search with Elasticsearch (using PostgreSQL ILIKE)
- Horizontal scaling / Kubernetes deployment
- CDN for media files
- Two-factor authentication