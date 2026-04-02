import uuid
from datetime import datetime
from sqlalchemy import String, Text, ForeignKey, DateTime, Boolean, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
import enum
from core.database import Base


class CommunityMemberRole(str, enum.Enum):
    MODERATOR = 'moderator'
    MEMBER    = 'member'


class Community(Base):
    __tablename__ = 'communities'

    id          : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name        : Mapped[str]       = mapped_column(String(100), unique=True, nullable=False)
    description : Mapped[str]       = mapped_column(Text, nullable=True)
    created_by  : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    is_private  : Mapped[bool]      = mapped_column(Boolean, default=False)
    created_at  : Mapped[datetime]  = mapped_column(DateTime, default=datetime.utcnow)
    updated_at  : Mapped[datetime]  = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    members  : Mapped[list['CommunityMember']] = relationship('CommunityMember', back_populates='community', cascade='all, delete-orphan')
    threads  : Mapped[list['Thread']]          = relationship('Thread', back_populates='community')
    messages : Mapped[list['CommunityMessage']] = relationship('CommunityMessage', back_populates='community', cascade='all, delete-orphan')


class CommunityMember(Base):
    __tablename__ = 'community_members'

    id           : Mapped[uuid.UUID]          = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    community_id : Mapped[uuid.UUID]          = mapped_column(UUID(as_uuid=True), ForeignKey('communities.id', ondelete='CASCADE'), nullable=False)
    user_id      : Mapped[uuid.UUID]          = mapped_column(UUID(as_uuid=True), nullable=False)
    role         : Mapped[CommunityMemberRole] = mapped_column(SAEnum(CommunityMemberRole), default=CommunityMemberRole.MEMBER)
    joined_at    : Mapped[datetime]           = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    community : Mapped['Community'] = relationship('Community', back_populates='members')


class CommunityMessage(Base):
    """Group chat messages inside a community."""
    __tablename__ = 'community_messages'

    id           : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    community_id : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey('communities.id', ondelete='CASCADE'), nullable=False)
    user_id      : Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    username     : Mapped[str]       = mapped_column(String(50), nullable=False)
    content      : Mapped[str]       = mapped_column(Text, nullable=False)
    created_at   : Mapped[datetime]  = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    community : Mapped['Community'] = relationship('Community', back_populates='messages')


from models.thread import Thread