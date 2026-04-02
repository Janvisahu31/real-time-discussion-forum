import uuid
from datetime import datetime
from sqlalchemy import String, Text, ForeignKey, DateTime, Boolean, Integer, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from core.database import Base


class Thread(Base):
    __tablename__ = 'threads'

    id           : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title        : Mapped[str]            = mapped_column(String(300), nullable=False)
    content      : Mapped[str]            = mapped_column(Text, nullable=False)
    author_id    : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), nullable=False)
    author_name  : Mapped[str]            = mapped_column(String(50), nullable=False)

    # nullable — NULL means global thread
    community_id : Mapped[uuid.UUID|None] = mapped_column(UUID(as_uuid=True), ForeignKey('communities.id', ondelete='SET NULL'), nullable=True)

    tags         : Mapped[list]           = mapped_column(ARRAY(String), default=[])
    is_pinned    : Mapped[bool]           = mapped_column(Boolean, default=False)
    is_locked    : Mapped[bool]           = mapped_column(Boolean, default=False)
    view_count   : Mapped[int]            = mapped_column(Integer, default=0)
    like_count   : Mapped[int]            = mapped_column(Integer, default=0)
    comment_count: Mapped[int]            = mapped_column(Integer, default=0)
    created_at   : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow)
    updated_at   : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    community : Mapped['Community|None']  = relationship('Community', back_populates='threads')
    comments  : Mapped[list['Comment']]   = relationship('Comment', back_populates='thread', cascade='all, delete-orphan')
    likes     : Mapped[list['Like']]      = relationship('Like', back_populates='thread', cascade='all, delete-orphan')


class Comment(Base):
    __tablename__ = 'comments'

    id         : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    thread_id  : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), ForeignKey('threads.id', ondelete='CASCADE'), nullable=False)
    author_id  : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), nullable=False)
    author_name: Mapped[str]            = mapped_column(String(50), nullable=False)
    content    : Mapped[str]            = mapped_column(Text, nullable=False)

    # Self-referential FK — enables nested comments
    parent_id  : Mapped[uuid.UUID|None] = mapped_column(UUID(as_uuid=True), ForeignKey('comments.id', ondelete='CASCADE'), nullable=True)
    depth      : Mapped[int]            = mapped_column(Integer, default=0)
    like_count : Mapped[int]            = mapped_column(Integer, default=0)
    is_hidden  : Mapped[bool]           = mapped_column(Boolean, default=False)
    created_at : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow)
    updated_at : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    thread   : Mapped['Thread']           = relationship('Thread', back_populates='comments')
    replies  : Mapped[list['Comment']]    = relationship('Comment', back_populates='parent')
    parent   : Mapped['Comment|None']     = relationship('Comment', back_populates='replies', remote_side='Comment.id')
    likes    : Mapped[list['Like']]       = relationship('Like', back_populates='comment', cascade='all, delete-orphan')


class Like(Base):
    __tablename__ = 'likes'

    id         : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id    : Mapped[uuid.UUID]      = mapped_column(UUID(as_uuid=True), nullable=False)

    # One of these is set — never both
    thread_id  : Mapped[uuid.UUID|None] = mapped_column(UUID(as_uuid=True), ForeignKey('threads.id',  ondelete='CASCADE'), nullable=True)
    comment_id : Mapped[uuid.UUID|None] = mapped_column(UUID(as_uuid=True), ForeignKey('comments.id', ondelete='CASCADE'), nullable=True)
    created_at : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    thread  : Mapped['Thread|None']  = relationship('Thread',  back_populates='likes')
    comment : Mapped['Comment|None'] = relationship('Comment', back_populates='likes')


from models.community import Community