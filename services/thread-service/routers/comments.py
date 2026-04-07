from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, update
from uuid import UUID
import re

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from core.redis import publish_notification_event
from models.thread import Thread, Comment, Like
from models.community import CommunityMember, CommunityMemberRole
from schemas.thread import CommentCreate, CommentUpdate, CommentResponse
from websockets.manager import manager
from core.publisher import publish_notification
from core.notifications import extract_mentions

router = APIRouter()

MAX_DEPTH = 3  # maximum nesting level


def extract_mentions(content: str) -> list[str]:
    """
    Extract mentioned usernames from content.
    Looks for @username pattern where username contains alphanumeric and underscores.
    """
    pattern = r'@(\w+)'
    mentions = re.findall(pattern, content)
    return list(set(mentions))  # Remove duplicates


async def resolve_mentioned_user_ids(
    thread_id: UUID,
    mentioned_usernames: list[str],
    db: AsyncSession,
    exclude_user_id: UUID | None = None
) -> list[tuple[UUID, str]]:
    """
    Resolve mentioned usernames to user IDs.

    Note: This is a simplified implementation that looks for users among
    comment authors in the thread. For full implementation, this should
    query the auth-service or maintain a user cache.

    Returns: List of (user_id, username) tuples for mentioned users.
    """
    if not mentioned_usernames:
        return []

    # Query for comments with matching author names in this thread
    result = await db.execute(
        select(Comment.author_id, Comment.author_name)
        .where(
            and_(
                Comment.thread_id == thread_id,
                Comment.author_name.in_(mentioned_usernames)
            )
        )
        .distinct()
    )

    mentioned_users = result.all()
    resolved_users = []

    for user_id, username in mentioned_users:
        # Skip self-mentions and duplicates
        if exclude_user_id is None or user_id != exclude_user_id:
            resolved_users.append((user_id, username))

    return resolved_users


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
        if depth >= MAX_DEPTH:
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

    # ── Publish notification events to Redis ─────────────

    # 1. Notify thread author — new comment on their thread
    await publish_notification(
        event_type   = 'comment_created',
        recipient_id = str(thread.author_id),
        actor_id     = user.user_id,
        actor_name   = user.username,
        message      = f'@{user.username} commented on your thread "{thread.title[:50]}"',
        thread_id    = str(thread_id),
        comment_id   = str(comment.id),
    )

    # 2. Notify parent comment author — reply to their comment
    if data.parent_id:
        parent_result = await db.execute(
            select(Comment).where(Comment.id == data.parent_id)
        )
        parent = parent_result.scalar_one_or_none()
        if parent:
            await publish_notification(
                event_type   = 'reply_created',
                recipient_id = str(parent.author_id),
                actor_id     = user.user_id,
                actor_name   = user.username,
                message      = f'@{user.username} replied to your comment',
                thread_id    = str(thread_id),
                comment_id   = str(comment.id),
            )

    # 3. Notify mentioned users
    mentions = extract_mentions(data.content)
    for username in set(mentions):
        if username != user.username:
            mentioned_result = await db.execute(
                select(Thread.author_id, Thread.author_name)
                .where(Thread.author_name == username)
                .limit(1)
            )
            row = mentioned_result.first()
            if row:
                await publish_notification(
                    event_type   = 'user_mentioned',
                    recipient_id = str(row.author_id),
                    actor_id     = user.user_id,
                    actor_name   = user.username,
                    message      = f'@{user.username} mentioned you in a comment',
                    thread_id    = str(thread_id),
                    comment_id   = str(comment.id),
                )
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

    # Publish notification event if this is a reply to another comment
    if data.parent_id and parent:
        await publish_notification_event({
            'notification_type': 'reply_to_comment',
            'recipient_id': str(parent.author_id),
            'actor_id': str(comment.author_id),
            'actor_name': comment.author_name,
            'target_type': 'comment',
            'target_id': str(parent.id),
        })

    # Publish notification events for mentions
    mentions = extract_mentions(data.content)
    if mentions:
        mentioned_users = await resolve_mentioned_user_ids(
            thread_id,
            mentions,
            db,
            exclude_user_id=comment.author_id
        )

        for user_id, username in mentioned_users:
            await publish_notification_event({
                'notification_type': 'mention',
                'recipient_id': str(user_id),
                'actor_id': str(comment.author_id),
                'actor_name': comment.author_name,
                'target_type': 'comment',
                'target_id': str(comment.id),
            })

    return comment_data


@router.put('/{comment_id}', response_model=CommentResponse)
async def update_comment(
    comment_id: UUID,
    data      : CommentUpdate,
    db        : AsyncSession = Depends(get_db),
    user      : CurrentUser  = Depends(get_current_user),
):
    result = await db.execute(select(Comment).where(Comment.id == comment_id))
    comment = result.scalar_one_or_none()

    if not comment:
        raise HTTPException(status_code=404, detail='Comment not found')

    is_author    = str(comment.author_id) == user.user_id
    is_admin     = user.is_admin
    is_moderator = user.role == 'moderator'

    # Check community moderator
    is_community_mod = False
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
        is_community_mod = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_author or is_admin or is_moderator or is_community_mod):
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

    # Publish notification only when liking — not unliking
    if liked:
        await publish_notification(
            event_type   = 'comment_liked',
            recipient_id = str(comment.author_id),
            actor_id     = user.user_id,
            actor_name   = user.username,
            message      = f'@{user.username} liked your comment',
            thread_id    = str(comment.thread_id),
            comment_id   = str(comment_id),
        )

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