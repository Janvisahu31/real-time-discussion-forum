from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func, or_
from uuid import UUID

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from models.community import Community, CommunityMember, CommunityMemberRole, CommunityMessage
from schemas.community import CommunityCreate, CommunityResponse, MessageResponse

router = APIRouter()


@router.post('/', response_model=CommunityResponse, status_code=status.HTTP_201_CREATED)
async def create_community(
    data    : CommunityCreate,
    db      : AsyncSession = Depends(get_db),
    user    : CurrentUser  = Depends(get_current_user),
):
    """
    Create a new community.
    Creator automatically becomes moderator.
    """
    # Check name is not taken
    existing = await db.execute(
        select(Community).where(Community.name == data.name)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Community name already taken'
        )

    # Create community
    community = Community(
        name        = data.name,
        description = data.description,
        is_private  = data.is_private,
        created_by  = UUID(user.user_id),
    )
    db.add(community)
    await db.flush()  # get community.id before commit

    # Auto-assign creator as moderator
    member = CommunityMember(
        community_id = community.id,
        user_id      = UUID(user.user_id),
        role         = CommunityMemberRole.MODERATOR,
    )
    db.add(member)
    await db.commit()
    await db.refresh(community)

    return CommunityResponse(
        id           = community.id,
        name         = community.name,
        description  = community.description,
        created_by   = community.created_by,
        is_private   = community.is_private,
        created_at   = community.created_at,
        member_count = 1,
        is_member    = True,
        is_moderator = True,
    )


@router.get('/', response_model=list[CommunityResponse])
async def list_communities(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """List all public communities with membership info."""
    result = await db.execute(select(Community))
    communities = result.scalars().all()

    response = []
    for community in communities:
        # Count members
        count_result = await db.execute(
            select(func.count()).where(
                CommunityMember.community_id == community.id
            )
        )
        member_count = count_result.scalar()

        # Check if current user is member
        member_result = await db.execute(
            select(CommunityMember).where(
                and_(
                    CommunityMember.community_id == community.id,
                    CommunityMember.user_id == UUID(user.user_id)
                )
            )
        )
        member = member_result.scalar_one_or_none()

        response.append(CommunityResponse(
            id           = community.id,
            name         = community.name,
            description  = community.description,
            created_by   = community.created_by,
            is_private   = community.is_private,
            created_at   = community.created_at,
            member_count = member_count,
            is_member    = member is not None,
            is_moderator = member.role == CommunityMemberRole.MODERATOR if member else False,
        ))

    return response

@router.get('/search', response_model=list[CommunityResponse])
async def search_communities(
    q   : str          = Query(..., min_length=1),
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """Search communities by name or description."""
    search = f"%{q}%"
    result = await db.execute(
        select(Community).where(
            or_(
                Community.name.ilike(search),
                Community.description.ilike(search),
            )
        )
        .order_by(Community.name)
    )
    communities = result.scalars().all()

    response = []
    for community in communities:
        count_result = await db.execute(
            select(func.count()).where(
                CommunityMember.community_id == community.id
            )
        )
        member_count = count_result.scalar()

        member_result = await db.execute(
            select(CommunityMember).where(
                and_(
                    CommunityMember.community_id == community.id,
                    CommunityMember.user_id == UUID(user.user_id)
                )
            )
        )
        member = member_result.scalar_one_or_none()

        response.append(CommunityResponse(
            id           = community.id,
            name         = community.name,
            description  = community.description,
            created_by   = community.created_by,
            is_private   = community.is_private,
            created_at   = community.created_at,
            member_count = member_count,
            is_member    = member is not None,
            is_moderator = member.role == CommunityMemberRole.MODERATOR if member else False,
        ))

    return response


@router.get('/{community_id}', response_model=CommunityResponse)
async def get_community(
    community_id: UUID,
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
):
    """Get a single community by ID."""
    result = await db.execute(
        select(Community).where(Community.id == community_id)
    )
    community = result.scalar_one_or_none()

    if not community:
        raise HTTPException(status_code=404, detail='Community not found')

    count_result = await db.execute(
        select(func.count()).where(CommunityMember.community_id == community_id)
    )
    member_count = count_result.scalar()

    member_result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == UUID(user.user_id)
            )
        )
    )
    member = member_result.scalar_one_or_none()

    return CommunityResponse(
        id           = community.id,
        name         = community.name,
        description  = community.description,
        created_by   = community.created_by,
        is_private   = community.is_private,
        created_at   = community.created_at,
        member_count = member_count,
        is_member    = member is not None,
        is_moderator = member.role == CommunityMemberRole.MODERATOR if member else False,
    )


@router.post('/{community_id}/join', status_code=status.HTTP_200_OK)
async def join_community(
    community_id: UUID,
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
):
    """Join a community as a member."""
    # Check community exists
    result = await db.execute(
        select(Community).where(Community.id == community_id)
    )
    community = result.scalar_one_or_none()
    if not community:
        raise HTTPException(status_code=404, detail='Community not found')

    # Check not already a member
    member_result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == UUID(user.user_id)
            )
        )
    )
    if member_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail='Already a member')

    member = CommunityMember(
        community_id = community_id,
        user_id      = UUID(user.user_id),
        role         = CommunityMemberRole.MEMBER,
    )
    db.add(member)
    await db.commit()

    return {'message': f'Joined {community.name}'}


@router.post('/{community_id}/leave', status_code=status.HTTP_200_OK)
async def leave_community(
    community_id: UUID,
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
):
    """Leave a community."""
    member_result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == UUID(user.user_id)
            )
        )
    )
    member = member_result.scalar_one_or_none()

    if not member:
        raise HTTPException(status_code=400, detail='Not a member')

    # Moderator/creator cannot just leave
    if member.role == CommunityMemberRole.MODERATOR:
        raise HTTPException(
            status_code=400,
            detail='Moderators cannot leave. Transfer ownership first.'
        )

    await db.delete(member)
    await db.commit()

    return {'message': 'Left community'}


@router.get('/{community_id}/messages', response_model=list[MessageResponse])
async def get_chat_history(
    community_id: UUID,
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
    limit       : int = 50,
):
    """Get last N chat messages for a community."""
    # Must be a member
    member_result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == UUID(user.user_id)
            )
        )
    )
    if not member_result.scalar_one_or_none() and not user.is_admin:
        raise HTTPException(status_code=403, detail='Must be a member to view chat')

    result = await db.execute(
        select(CommunityMessage)
        .where(CommunityMessage.community_id == community_id)
        .order_by(CommunityMessage.created_at.desc())
        .limit(limit)
    )
    messages = result.scalars().all()
    return list(reversed(messages))

