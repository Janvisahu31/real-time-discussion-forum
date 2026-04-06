import uuid
from datetime import datetime
from sqlalchemy import String, Text, Boolean, DateTime, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID
import enum
from core.database import Base


class NotificationType(str, enum.Enum):
    REPLY          = 'reply'
    COMMENT        = 'comment'
    LIKE_THREAD    = 'like_thread'
    LIKE_COMMENT   = 'like_comment'
    MENTION        = 'mention'
    COMMUNITY_POST = 'community_post'


class Notification(Base):
    __tablename__ = 'notifications'

    id           : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    actor_id     : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    actor_name   : Mapped[str]       = mapped_column(String(50), nullable=False)
    type         : Mapped[NotificationType] = mapped_column(SAEnum(NotificationType), nullable=False)
    thread_id    : Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    comment_id   : Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    community_id : Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    message      : Mapped[str]  = mapped_column(Text, nullable=False)
    is_read      : Mapped[bool] = mapped_column(Boolean, default=False)
    created_at   : Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)