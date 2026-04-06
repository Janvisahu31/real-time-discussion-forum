from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func, and_
from uuid import UUID

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from models.notification import Notification
from schemas.notification import NotificationResponse, NotificationCount

router = APIRouter()


@router.get('/', response_model=list[NotificationResponse])
async def get_notifications(
    db         : AsyncSession = Depends(get_db),
    user       : CurrentUser  = Depends(get_current_user),
    skip       : int  = 0,
    limit      : int  = 30,
    unread_only: bool = False,
):
    """Get notifications for current user — newest first."""
    query = select(Notification).where(
        Notification.recipient_id == UUID(user.user_id)
    )
    if unread_only:
        query = query.where(Notification.is_read == False)

    result = await db.execute(
        query
        .order_by(Notification.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    return result.scalars().all()
@router.get('/', response_model=list[NotificationResponse])
async def get_notifications(
    db         : AsyncSession = Depends(get_db),
    user       : CurrentUser  = Depends(get_current_user),
    skip       : int  = 0,
    limit      : int  = 30,
    unread_only: bool = False,
):
    """Get notifications for current user — newest first."""
    query = select(Notification).where(
        Notification.recipient_id == UUID(user.user_id)
    )
    if unread_only:
        query = query.where(Notification.is_read == False)

    result = await db.execute(
        query
        .order_by(Notification.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    return result.scalars().all()


@router.get('/count', response_model=NotificationCount)
async def get_notification_count(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """Get unread + total notification counts."""
    unread_result = await db.execute(
        select(func.count()).where(
            and_(
                Notification.recipient_id == UUID(user.user_id),
                Notification.is_read == False
            )
        )
    )
    total_result = await db.execute(
        select(func.count()).where(
            Notification.recipient_id == UUID(user.user_id)
        )
    )
    return NotificationCount(
        unread = unread_result.scalar(),
        total  = total_result.scalar(),
    )


@router.post('/{notification_id}/read')
async def mark_as_read(
    notification_id: UUID,
    db             : AsyncSession = Depends(get_db),
    user           : CurrentUser  = Depends(get_current_user),
):
    result = await db.execute(
        select(Notification).where(
            and_(
                Notification.id == notification_id,
                Notification.recipient_id == UUID(user.user_id)
            )
        )
    )
    notif = result.scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=404, detail='Notification not found')
    notif.is_read = True
    await db.commit()
    return {'message': 'Marked as read'}


@router.post('/read-all')
async def mark_all_read(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    await db.execute(
        update(Notification)
        .where(
            and_(
                Notification.recipient_id == UUID(user.user_id),
                Notification.is_read == False
            )
        )
        .values(is_read=True)
    )
    await db.commit()
    return {'message': 'All notifications marked as read'}


@router.delete('/clear')
async def clear_notifications(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    result = await db.execute(
        select(Notification).where(
            Notification.recipient_id == UUID(user.user_id)
        )
    )
    notifications = result.scalars().all()
    for n in notifications:
        await db.delete(n)
    await db.commit()
    return {'message': 'Notifications cleared'}

@router.delete('/{notification_id}')
async def delete_notification(
    notification_id: UUID,
    db             : AsyncSession = Depends(get_db),
    user           : CurrentUser  = Depends(get_current_user),
):
    """Delete a single notification."""
    result = await db.execute(
        select(Notification).where(
            and_(
                Notification.id == notification_id,
                Notification.recipient_id == UUID(user.user_id)
            )
        )
    )
    notif = result.scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=404, detail='Notification not found')
    await db.delete(notif)
    await db.commit()
    return {'message': 'Notification deleted'}