from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from enum import Enum


class CommunityCreate(BaseModel):
    name       : str = Field(..., min_length=3, max_length=100)
    description: str | None = None
    is_private : bool = False


class CommunityResponse(BaseModel):
    id          : UUID
    name        : str
    description : str | None
    created_by  : UUID
    is_private  : bool
    created_at  : datetime
    member_count: int = 0
    is_member   : bool = False
    is_moderator: bool = False

    model_config = {'from_attributes': True}


class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class MessageResponse(BaseModel):
    id          : UUID
    community_id: UUID
    user_id     : UUID
    username    : str
    content     : str
    created_at  : datetime

    model_config = {'from_attributes': True}