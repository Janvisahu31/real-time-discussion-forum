import uuid
from datetime import datetime
from sqlalchemy import String, Text, ForeignKey, DateTime, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID
import enum
from core.database import Base


class ReportReason(str, enum.Enum):
    SPAM        = 'spam'
    HARASSMENT  = 'harassment'
    HATE_SPEECH = 'hate_speech'
    MISINFORMATION = 'misinformation'
    OTHER       = 'other'


class ReportStatus(str, enum.Enum):
    PENDING   = 'pending'
    RESOLVED  = 'resolved'
    DISMISSED = 'dismissed'


class Report(Base):
    __tablename__ = 'reports'

    id          : Mapped[uuid.UUID]       = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    reporter_id : Mapped[uuid.UUID]       = mapped_column(UUID(as_uuid=True), nullable=False)

    # What is being reported
    target_id   : Mapped[uuid.UUID]       = mapped_column(UUID(as_uuid=True), nullable=False)
    target_type : Mapped[str]             = mapped_column(String(20), nullable=False)  # 'thread' or 'comment'

    # Which community (null = global thread report → goes to admin)
    community_id: Mapped[uuid.UUID|None]  = mapped_column(UUID(as_uuid=True), ForeignKey('communities.id', ondelete='SET NULL'), nullable=True)

    reason      : Mapped[ReportReason]    = mapped_column(SAEnum(ReportReason), nullable=False)
    description : Mapped[str]            = mapped_column(Text, nullable=True)
    status      : Mapped[ReportStatus]   = mapped_column(SAEnum(ReportStatus), default=ReportStatus.PENDING)
    resolved_by : Mapped[uuid.UUID|None] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at  : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow)
    updated_at  : Mapped[datetime]       = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)