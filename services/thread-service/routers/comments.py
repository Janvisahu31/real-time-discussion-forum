from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, update
from uuid import UUID

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from models.thread import Thread, Comment, Like
from models.community import CommunityMember, CommunityMemberRole
from schemas.thread import CommentCreate, CommentUpdate, CommentResponse
from websockets.manager import manager

router = APIRouter()

MAX_DEPTH = 3  # maximum nesting level


def build_comment_tree(comments: list[Comment], parent_id=None, depth=0) -> list[CommentResponse]:
    """
    Recursively builds nested comment tree.
    parent_id=None → top level comments
    """
    result = []
    for comment in comments:
        if str(comment.parent_id) == str(parent_id) or (comment.parent_id is None and parent_id is None):
            comment_response = CommentResponse(
                id          = comment.id,
                thread_id   = comment.thread_id,
                author_id   = comment.author_id,
                author_name = comment.author_name,
                content     = comment.content if not comment.is_hidden else '[This comment has been hidden]',
                parent_id   = comment.parent_id,
                depth       = comment.depth,
                like_count  = comment.like_count,
                is_hidden   = comment.is_hidden,
                created_at  = comment.created_at,
                updated_at  = comment.updated_at,
                replies     = build_comment_tree(comments, comment.id, depth + 1),
            )
            result.append(comment_response)
    return result


@router.get('/thread/{thread_id}', response_model=list[CommentResponse])
async def get_thread_comments(
    thread_id: UUID,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """Get all comments for a thread as a nested tree."""
    result = await db.execute(
        select(Comment)
        .where(Comment.thread_id == thread_id)
        .order_by(Comment.created_at.asc())
    )
    comments = result.scalars().all()
    return build_comment_tree(comments)


@router.post('/thread/{thread_id}', response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
async def create_comment(
    thread_id: UUID,
    data     : CommentCreate,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """
    Create a comment on a thread.
    Supports nested replies via parent_id.
    Max depth is 3 levels.
    """
    # Check thread exists
    thread_result = await db.execute(select(Thread).where(Thread.id == thread_id))
    thread = thread_result.scalar_one_or_none()

    if not thread:
        raise HTTPException(status_code=404, detail='Thread not found')

    if thread.is_locked:
        raise HTTPException(status_code=403, detail='Thread is locked')

    # Calculate depth
    depth = 0
    if data.parent_id:
        parent_result = await db.execute(
            select(Comment).where(Comment.id == data.parent_id)
        )
        parent = parent_result.scalar_one_or_none()
        if not parent:
            raise HTTPException(status_code=404, detail='Parent comment not found')
        depth = parent.depth + 1
        if depth > MAX_DEPTH:
            raise HTTPException(
                status_code=400,
                detail=f'Maximum comment depth of {MAX_DEPTH} reached'
            )

    comment = Comment(
        thread_id   = thread_id,
        author_id   = UUID(user.user_id),
        author_name = user.username,
        content     = data.content,
        parent_id   = data.parent_id,
        depth       = depth,
    )
    db.add(comment)

    # Update comment count on thread
    await db.execute(
        update(Thread)
        .where(Thread.id == thread_id)
        .values(comment_count=Thread.comment_count + 1)
    )

    await db.commit()
    await db.refresh(comment)

    comment_data = CommentResponse(
        id          = comment.id,
        thread_id   = comment.thread_id,
        author_id   = comment.author_id,
        author_name = comment.author_name,
        content     = comment.content,
        parent_id   = comment.parent_id,
        depth       = comment.depth,
        like_count  = comment.like_count,
        is_hidden   = comment.is_hidden,
        created_at  = comment.created_at,
        updated_at  = comment.updated_at,
    )

    # Broadcast new comment to thread room
    await manager.broadcast(
        {
            'type'   : 'new_comment',
            'comment': comment_data.model_dump(mode='json'),
        },
        room_id=f"thread_{thread_id}"
    )

    return comment_data


@router.put('/{comment_id}', response_model=CommentResponse)
async def update_comment(
    comment_id: UUID,
    data      : CommentUpdate,
    db        : AsyncSession = Depends(get_db),
    user      : CurrentUser  = Depends(get_current_user),
):
    """Update own comment."""
    result = await db.execute(select(Comment).where(Comment.id == comment_id))
    comment = result.scalar_one_or_none()

    if not comment:
        raise HTTPException(status_code=404, detail='Comment not found')

    if str(comment.author_id) != user.user_id and not user.is_admin:
        raise HTTPException(status_code=403, detail='Not authorized')

    comment.content = data.content
    await db.commit()
    await db.refresh(comment)

    return CommentResponse(
        id          = comment.id,
        thread_id   = comment.thread_id,
        author_id   = comment.author_id,
        author_name = comment.author_name,
        content     = comment.content,
        parent_id   = comment.parent_id,
        depth       = comment.depth,
        like_count  = comment.like_count,
        is_hidden   = comment.is_hidden,
        created_at  = comment.created_at,
        updated_at  = comment.updated_at,
    )


@router.delete('/{comment_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: UUID,
    db        : AsyncSession = Depends(get_db),
    user      : CurrentUser  = Depends(get_current_user),
):
    """
    Delete a comment.
    Author, moderator of community, or admin can delete.
    """
    result = await db.execute(select(Comment).where(Comment.id == comment_id))
    comment = result.scalar_one_or_none()

    if not comment:
        raise HTTPException(status_code=404, detail='Comment not found')

    is_author = str(comment.author_id) == user.user_id
    is_admin  = user.is_admin

    # Check if moderator of thread's community
    is_moderator = False
    thread_result = await db.execute(select(Thread).where(Thread.id == comment.thread_id))
    thread = thread_result.scalar_one_or_none()

    if thread and thread.community_id:
        member_result = await db.execute(
            select(CommunityMember).where(
                and_(
                    CommunityMember.community_id == thread.community_id,
                    CommunityMember.user_id == UUID(user.user_id)
                )
            )
        )
        member = member_result.scalar_one_or_none()
        is_moderator = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_author or is_admin or is_moderator):
        raise HTTPException(status_code=403, detail='Not authorized')

    await db.delete(comment)

    # Update comment count
    if thread:
        await db.execute(
            update(Thread)
            .where(Thread.id == comment.thread_id)
            .values(comment_count=Thread.comment_count - 1)
        )

    await db.commit()


@router.post('/{comment_id}/like')
async def toggle_like_comment(
    comment_id: UUID,
    db        : AsyncSession = Depends(get_db),
    user      : CurrentUser  = Depends(get_current_user),
):
    """Toggle like on a comment."""
    result = await db.execute(select(Comment).where(Comment.id == comment_id))
    comment = result.scalar_one_or_none()

    if not comment:
        raise HTTPException(status_code=404, detail='Comment not found')

    like_result = await db.execute(
        select(Like).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.comment_id == comment_id
            )
        )
    )
    existing_like = like_result.scalar_one_or_none()

    if existing_like:
        await db.delete(existing_like)
        comment.like_count = max(0, comment.like_count - 1)
        liked = False
    else:
        like = Like(user_id=UUID(user.user_id), comment_id=comment_id)
        db.add(like)
        comment.like_count += 1
        liked = True

    await db.commit()

    return {'liked': liked, 'like_count': comment.like_count}


@router.post('/{comment_id}/hide', status_code=status.HTTP_200_OK)
async def hide_comment(
    comment_id: UUID,
    db        : AsyncSession = Depends(get_db),
    user      : CurrentUser  = Depends(get_current_user),
):
    """
    Hide a comment — moderator or admin only.
    Comment stays in DB but content is replaced with a placeholder.
    """
    result = await db.execute(select(Comment).where(Comment.id == comment_id))
    comment = result.scalar_one_or_none()

    if not comment:
        raise HTTPException(status_code=404, detail='Comment not found')

    is_admin = user.is_admin
    is_moderator = False

    thread_result = await db.execute(select(Thread).where(Thread.id == comment.thread_id))
    thread = thread_result.scalar_one_or_none()

    if thread and thread.community_id:
        member_result = await db.execute(
            select(CommunityMember).where(
                and_(
                    CommunityMember.community_id == thread.community_id,
                    CommunityMember.user_id == UUID(user.user_id)
                )
            )
        )
        member = member_result.scalar_one_or_none()
        is_moderator = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_admin or is_moderator):
        raise HTTPException(status_code=403, detail='Not authorized')

    comment.is_hidden = not comment.is_hidden
    await db.commit()

    action = 'hidden' if comment.is_hidden else 'unhidden'
    return {'message': f'Comment {action}', 'is_hidden': comment.is_hidden}