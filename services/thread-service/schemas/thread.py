from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime


class ThreadCreate(BaseModel):
    title       : str = Field(..., min_length=5, max_length=300)
    content     : str = Field(..., min_length=10)
    tags        : list[str] = []
    community_id: UUID | None = None


class ThreadUpdate(BaseModel):
    title  : str | None = Field(None, min_length=5, max_length=300)
    content: str | None = Field(None, min_length=10)
    tags   : list[str] | None = None


class ThreadResponse(BaseModel):
    id           : UUID
    title        : str
    content      : str
    author_id    : UUID
    author_name  : str
    community_id : UUID | None
    tags         : list[str]
    is_pinned    : bool
    is_locked    : bool
    view_count   : int
    like_count   : int
    comment_count: int
    is_liked     : bool = False
    created_at   : datetime
    updated_at   : datetime

    model_config = {'from_attributes': True}


class CommentCreate(BaseModel):
    content  : str = Field(..., min_length=1, max_length=5000)
    parent_id: UUID | None = None


class CommentUpdate(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000)


class CommentResponse(BaseModel):
    id         : UUID
    thread_id  : UUID
    author_id  : UUID
    author_name: str
    content    : str
    parent_id  : UUID | None
    depth      : int
    like_count : int
    is_liked   : bool = False
    is_hidden  : bool
    created_at : datetime
    updated_at : datetime
    replies    : list['CommentResponse'] = []

    model_config = {'from_attributes': True}