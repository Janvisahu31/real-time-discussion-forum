from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from uuid import UUID

from core.database import get_db
from core.dependencies import get_current_user, CurrentUser
from models.report import Report, ReportStatus
from models.community import CommunityMember, CommunityMemberRole
from schemas.report import ReportCreate, ReportResponse, ReportResolve

router = APIRouter()


@router.post('/', response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
async def create_report(
    data: ReportCreate,
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """Report a thread or comment."""
    # Prevent duplicate reports
    existing = await db.execute(
        select(Report).where(
            and_(
                Report.reporter_id == UUID(user.user_id),
                Report.target_id == data.target_id,
            )
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail='You already reported this')

    report = Report(
        reporter_id  = UUID(user.user_id),
        target_id    = data.target_id,
        target_type  = data.target_type,
        community_id = data.community_id,
        reason       = data.reason,
        description  = data.description,
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return report


@router.get('/my-community', response_model=list[ReportResponse])
async def get_community_reports(
    community_id: UUID,
    db          : AsyncSession = Depends(get_db),
    user        : CurrentUser  = Depends(get_current_user),
):
    """
    Get reports for a community — moderator or admin only.
    Moderators only see their own community's reports.
    """
    member_result = await db.execute(
        select(CommunityMember).where(
            and_(
                CommunityMember.community_id == community_id,
                CommunityMember.user_id == UUID(user.user_id)
            )
        )
    )
    member = member_result.scalar_one_or_none()

    is_moderator = member and member.role == CommunityMemberRole.MODERATOR
    if not is_moderator and not user.is_admin:
        raise HTTPException(status_code=403, detail='Not authorized')

    result = await db.execute(
        select(Report)
        .where(Report.community_id == community_id)
        .order_by(Report.created_at.desc())
    )
    return result.scalars().all()


@router.get('/admin', response_model=list[ReportResponse])
async def get_all_reports(
    db  : AsyncSession = Depends(get_db),
    user: CurrentUser  = Depends(get_current_user),
):
    """Admin only — get all reports across all communities."""
    if not user.is_admin:
        raise HTTPException(status_code=403, detail='Admin only')

    result = await db.execute(
        select(Report).order_by(Report.created_at.desc())
    )
    return result.scalars().all()


@router.patch('/{report_id}/resolve', response_model=ReportResponse)
async def resolve_report(
    report_id: UUID,
    data     : ReportResolve,
    db       : AsyncSession = Depends(get_db),
    user     : CurrentUser  = Depends(get_current_user),
):
    """Resolve or dismiss a report — moderator or admin."""
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail='Report not found')

    is_admin = user.is_admin
    is_moderator = False

    if report.community_id:
        member_result = await db.execute(
            select(CommunityMember).where(
                and_(
                    CommunityMember.community_id == report.community_id,
                    CommunityMember.user_id == UUID(user.user_id)
                )
            )
        )
        member = member_result.scalar_one_or_none()
        is_moderator = member and member.role == CommunityMemberRole.MODERATOR

    if not (is_admin or is_moderator):
        raise HTTPException(status_code=403, detail='Not authorized')

    report.status      = data.status
    report.resolved_by = UUID(user.user_id)
    await db.commit()
    await db.refresh(report)
    return report