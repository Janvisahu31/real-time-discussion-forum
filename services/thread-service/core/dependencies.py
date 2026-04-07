from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from .config import settings

security = HTTPBearer()


class CurrentUser:
    """Represents the authenticated user extracted from JWT."""
    def __init__(self, user_id: str, email: str, username: str, role: str):
        self.user_id  = user_id
        self.email    = email
        self.username = username
        self.role     = role

    @property
    def is_admin(self):
        return self.role == 'admin'
    
    @property
    def is_moderator(self):
        return self.role in ('moderator', 'admin')


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> CurrentUser:
    """
    Decodes JWT token from Authorization header.
    Raises 401 if token is invalid or expired.
    """
    token = credentials.credentials

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail='Invalid or expired token',
        headers={'WWW-Authenticate': 'Bearer'},
    )

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )

        user_id:  str = payload.get('user_id')
        email:    str = payload.get('email')
        username: str = payload.get('username')
        role:     str = payload.get('role', 'member')

        if user_id is None:
            raise credentials_exception

        return CurrentUser(
            user_id=user_id,
            email=email,
            username=username,
            role=role
        )

    except JWTError:
        raise credentials_exception


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer(auto_error=False))
) -> CurrentUser | None:
    """
    Same as get_current_user but returns None instead of
    raising error — used for public endpoints that show
    extra info to logged-in users.
    """
    if not credentials:
        return None
    try:
        return await get_current_user(credentials)
    except HTTPException:
        return None