from __future__ import annotations
from pydantic import BaseModel, field_validator
from uuid import UUID
from datetime import datetime
from typing import Optional
from models.notification import NotificationType


class NotificationResponse(BaseModel):
    id              : UUID
    recipient_id    : UUID
    actor_id        : UUID
    actor_name      : str
    type            : NotificationType
    thread_id       : Optional[UUID]
    comment_id      : Optional[UUID]
    community_id    : Optional[UUID]
    message         : str
    is_read         : bool
    created_at      : datetime

    # Aliases so NotificationsPage.jsx works without changes
    @property
    def notification_type(self):
        return self.type

    @property
    def target_id(self):
        return self.thread_id or self.comment_id

    @property
    def target_type(self):
        if self.comment_id:
            return 'comment'
        return 'thread'

    @property
    def updated_at(self):
        return self.created_at

    model_config = {
        'from_attributes': True,
        'populate_by_name': True,
    }


class NotificationCount(BaseModel):
    unread: int
    total : int