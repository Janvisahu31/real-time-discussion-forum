from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from models.report import ReportReason, ReportStatus


class ReportCreate(BaseModel):
    target_id   : UUID
    target_type : str
    community_id: UUID | None = None
    reason      : ReportReason
    description : str | None = None


class ReportResponse(BaseModel):
    id          : UUID
    reporter_id : UUID
    target_id   : UUID
    target_type : str
    community_id: UUID | None
    reason      : ReportReason
    status      : ReportStatus
    description : str | None
    created_at  : datetime

    model_config = {'from_attributes': True}


class ReportResolve(BaseModel):
    status: ReportStatus