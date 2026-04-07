from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, update
from uuid import UUID

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from core.redis import publish_notification_event
from models.community import CommunityMember, CommunityMemberRole
from models.thread import Thread, Like
from schemas.thread import ThreadCreate, ThreadUpdate, ThreadResponse
from websockets.manager import manager
from core.publisher import publish_notification

from sqlalchemy import select, and_, update, or_

router = APIRouter()


async def check_community_membership(
    community_id: UUID,
    user_id     : UUID,
    db          : AsyncSession,
    role        : str = None
) -> CommunityMember | None:
    """Helper — checks if user is member of community."""
    query = select(CommunityMember).where(
        and_(
            CommunityMember.community_id == community_id,
            CommunityMember.user_id == user_id
        )
    )
    result = await db.execute(query)
    return result.scalar_one_or_none()


@router.post('/', response_model=ThreadResponse, status_code=status.HTTP_201_CREATED)
async def create_thread(
    data: ThreadCreate,
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """
    Create a thread.
    If community_id is provided — must be a member.
    If no community_id — global thread, anyone can post.
    """
    if data.community_id:
        member = await check_community_membership(
            data.community_id, UUID(user.user_id), db
        )
        if not member and not user.is_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail='Must be a community member to post here'
            )

    thread = Thread(
        title        = data.title,
        content      = data.content,
        tags         = data.tags,
        author_id    = UUID(user.user_id),
        author_name  = user.username,
        community_id = data.community_id,
    )
    db.add(thread)
    await db.commit()
    await db.refresh(thread)

    thread_data = ThreadResponse(
        id            = thread.id,
        title         = thread.title,
        content       = thread.content,
        author_id     = thread.author_id,
        author_name   = thread.author_name,
        community_id  = thread.community_id,
        tags          = thread.tags,
        is_pinned     = thread.is_pinned,
        is_locked     = thread.is_locked,
        view_count    = thread.view_count,
        like_count    = thread.like_count,
        comment_count = thread.comment_count,
        created_at    = thread.created_at,
        updated_at    = thread.updated_at,
    )

    # Broadcast new thread to community room
    if data.community_id:
        await manager.broadcast(
            {
                'type'  : 'new_thread',
                'thread': thread_data.model_dump(mode='json'),
            },
            room_id=f"chat_{data.community_id}"
        )

        # Publish notifications to all community members except the author
        # Get all community members
        members_result = await db.execute(
            select(CommunityMember).where(
                CommunityMember.community_id == data.community_id
            )
        )
        members = members_result.scalars().all()

        for member in members:
            # Skip notification for the thread author
            if member.user_id != UUID(user.user_id):
                await publish_notification_event({
                    'notification_type': 'new_thread_in_community',
                    'recipient_id': str(member.user_id),
                    'actor_id': str(thread.author_id),
                    'actor_name': thread.author_name,
                    'target_type': 'thread',
                    'target_id': str(thread.id),
                })

        
    return thread_data

@router.get('/search', response_model=list[ThreadResponse])
async def search_threads(
    q   : str          = Query(..., min_length=1),
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
    skip: int          = Query(0, ge=0),
    limit: int         = Query(20, le=100),
):
    """Search threads by title, content or tags."""
    search = f"%{q}%"
    result = await db.execute(
        select(Thread)
        .where(
            or_(
                Thread.title.ilike(search),
                Thread.content.ilike(search),
                Thread.author_name.ilike(search),
            )
        )
        .order_by(Thread.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    threads = result.scalars().all()

    thread_ids = [t.id for t in threads]
    liked_result = await db.execute(
        select(Like.thread_id).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.thread_id.in_(thread_ids)
            )
        )
    )
    liked_ids = set(liked_result.scalars().all())

    return [
        ThreadResponse(
            id            = t.id,
            title         = t.title,
            content       = t.content,
            author_id     = t.author_id,
            author_name   = t.author_name,
            community_id  = t.community_id,
            tags          = t.tags or [],
            is_pinned     = t.is_pinned,
            is_locked     = t.is_locked,
            view_count    = t.view_count,
            like_count    = t.like_count,
            comment_count = t.comment_count,
            is_liked      = t.id in liked_ids,
            created_at    = t.created_at,
            updated_at    = t.updated_at,
        )
        for t in threads
    ]


@router.get('/', response_model=list[ThreadResponse])
async def list_threads(
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
    community_id: UUID | None  = Query(None),
    tag         : str | None   = Query(None),
    skip        : int          = Query(0, ge=0),
    limit       : int          = Query(20, le=100),
):
    """
    List threads with pagination.
    community_id=None → global threads only
    community_id=uuid → community threads (must be member)
    """
    query = select(Thread)

    if community_id:
        # Check membership
        member = await check_community_membership(
            community_id, UUID(user.user_id), db
        )
        if not member and not user.is_admin:
            raise HTTPException(status_code=403, detail='Must be a member')
        query = query.where(Thread.community_id == community_id)
    else:
        # Global threads only
        query = query.where(Thread.community_id == None)

    if tag:
        query = query.where(Thread.tags.contains([tag]))

    query = query.order_by(Thread.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    threads = result.scalars().all()

    # Check which threads current user has liked
    thread_ids = [t.id for t in threads]
    liked_result = await db.execute(
        select(Like.thread_id).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.thread_id.in_(thread_ids)
            )
        )
    )
    liked_ids = set(liked_result.scalars().all())

    return [
        ThreadResponse(
            id            = t.id,
            title         = t.title,
            content       = t.content,
            author_id     = t.author_id,
            author_name   = t.author_name,
            community_id  = t.community_id,
            tags          = t.tags or [],
            is_pinned     = t.is_pinned,
            is_locked     = t.is_locked,
            view_count    = t.view_count,
            like_count    = t.like_count,
            comment_count = t.comment_count,
            is_liked      = t.id in liked_ids,
            created_at    = t.created_at,
            updated_at    = t.updated_at,
        )
        for t in threads
    ]


@router.get('/{thread_id}', response_model=ThreadResponse)
async def get_thread(
    thread_id: UUID,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """Get a single thread and increment view count."""
    result = await db.execute(
        select(Thread).where(Thread.id == thread_id)
    )
    thread = result.scalar_one_or_none()

    if not thread:
        raise HTTPException(status_code=404, detail='Thread not found')

    # Check community membership if community thread
    if thread.community_id:
        member = await check_community_membership(
            thread.community_id, UUID(user.user_id), db
        )
        if not member and not user.is_admin:
            raise HTTPException(status_code=403, detail='Must be a member')

    # Increment view count
    await db.execute(
        update(Thread)
        .where(Thread.id == thread_id)
        .values(view_count=Thread.view_count + 1)
    )
    await db.commit()

    # Check if liked
    liked_result = await db.execute(
        select(Like).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.thread_id == thread_id
            )
        )
    )
    is_liked = liked_result.scalar_one_or_none() is not None

    return ThreadResponse(
        id            = thread.id,
        title         = thread.title,
        content       = thread.content,
        author_id     = thread.author_id,
        author_name   = thread.author_name,
        community_id  = thread.community_id,
        tags          = thread.tags or [],
        is_pinned     = thread.is_pinned,
        is_locked     = thread.is_locked,
        view_count    = thread.view_count + 1,
        like_count    = thread.like_count,
        comment_count = thread.comment_count,
        is_liked      = is_liked,
        created_at    = thread.created_at,
        updated_at    = thread.updated_at,
    )


@router.put('/{thread_id}', response_model=ThreadResponse)
async def update_thread(
    thread_id: UUID,
    data     : ThreadUpdate,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    result = await db.execute(select(Thread).where(Thread.id == thread_id))
    thread = result.scalar_one_or_none()

    if not thread:
        raise HTTPException(status_code=404, detail='Thread not found')

    is_author    = str(thread.author_id) == user.user_id
    is_admin     = user.is_admin
    is_moderator = user.role == 'moderator'

    # Check community moderator
    is_community_mod = False
    if thread.community_id:
        member = await check_community_membership(
            thread.community_id, UUID(user.user_id), db
        )
        is_community_mod = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_author or is_admin or is_moderator or is_community_mod):
        raise HTTPException(status_code=403, detail='Not authorized')

    if data.title   is not None: thread.title   = data.title
    if data.content is not None: thread.content = data.content
    if data.tags    is not None: thread.tags    = data.tags

    await db.commit()
    await db.refresh(thread)

    return ThreadResponse(
        id            = thread.id,
        title         = thread.title,
        content       = thread.content,
        author_id     = thread.author_id,
        author_name   = thread.author_name,
        community_id  = thread.community_id,
        tags          = thread.tags or [],
        is_pinned     = thread.is_pinned,
        is_locked     = thread.is_locked,
        view_count    = thread.view_count,
        like_count    = thread.like_count,
        comment_count = thread.comment_count,
        created_at    = thread.created_at,
        updated_at    = thread.updated_at,
    )


@router.delete('/{thread_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_thread(
    thread_id: UUID,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """
    Delete a thread.
    Author can delete own thread.
    Moderator can delete threads in their community.
    Admin can delete anything.
    """
    result = await db.execute(select(Thread).where(Thread.id == thread_id))
    thread = result.scalar_one_or_none()

    if not thread:
        raise HTTPException(status_code=404, detail='Thread not found')

    is_author    = str(thread.author_id) == user.user_id
    is_admin     = user.is_admin

    # Check moderator of this community
    is_moderator = False
    if thread.community_id:
        member = await check_community_membership(
            thread.community_id, UUID(user.user_id), db
        )
        is_moderator = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_author or is_admin or is_moderator):
        raise HTTPException(status_code=403, detail='Not authorized')

    await db.delete(thread)
    await db.commit()


@router.post('/{thread_id}/like', status_code=status.HTTP_200_OK)
async def toggle_like_thread(
    thread_id: UUID,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """Toggle like on a thread — like if not liked, unlike if liked."""
    result = await db.execute(select(Thread).where(Thread.id == thread_id))
    thread = result.scalar_one_or_none()

    if not thread:
        raise HTTPException(status_code=404, detail='Thread not found')

    like_result = await db.execute(
        select(Like).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.thread_id == thread_id
            )
        )
    )
    existing_like = like_result.scalar_one_or_none()

    if existing_like:
        await db.delete(existing_like)
        thread.like_count = max(0, thread.like_count - 1)
        liked = False
    else:
        like = Like(user_id=UUID(user.user_id), thread_id=thread_id)
        db.add(like)
        thread.like_count += 1
        liked = True

    await db.commit()

    # Broadcast like update via WebSocket
    await manager.broadcast(
        {
            'type'      : 'like_update',
            'thread_id' : str(thread_id),
            'like_count': thread.like_count,
            'liked'     : liked,
        },
        room_id=f"thread_{thread_id}"
    )

    # Publish notification only when liking — not unliking
    if liked:
        await publish_notification(
            event_type   = 'thread_liked',
            recipient_id = str(thread.author_id),
            actor_id     = user.user_id,
            actor_name   = user.username,
            message      = f'@{user.username} liked your thread "{thread.title[:50]}"',
            thread_id    = str(thread_id),
        )

    return {'liked': liked, 'like_count': thread.like_count}


@router.get('/my/threads', response_model=list[ThreadResponse])
async def get_my_threads(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
    skip: int          = Query(0, ge=0),
    limit: int         = Query(20, le=100),
):
    """Get all threads created by the current user."""
    result = await db.execute(
        select(Thread)
        .where(Thread.author_id == UUID(user.user_id))
        .order_by(Thread.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    threads = result.scalars().all()

    # Check likes
    thread_ids = [t.id for t in threads]
    liked_result = await db.execute(
        select(Like.thread_id).where(
            and_(
                Like.user_id == UUID(user.user_id),
                Like.thread_id.in_(thread_ids)
            )
        )
    )
    liked_ids = set(liked_result.scalars().all())

    return [
        ThreadResponse(
            id            = t.id,
            title         = t.title,
            content       = t.content,
            author_id     = t.author_id,
            author_name   = t.author_name,
            community_id  = t.community_id,
            tags          = t.tags or [],
            is_pinned     = t.is_pinned,
            is_locked     = t.is_locked,
            view_count    = t.view_count,
            like_count    = t.like_count,
            comment_count = t.comment_count,
            is_liked      = t.id in liked_ids,
            created_at    = t.created_at,
            updated_at    = t.updated_at,
        )
        for t in threads
    ]

