from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from .config import settings

security = HTTPBearer()


class CurrentUser:
    def __init__(self, user_id: str, email: str, username: str, role: str):
        self.user_id  = user_id
        self.email    = email
        self.username = username
        self.role     = role

    @property
    def is_admin(self):
        return self.role == 'admin'


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> CurrentUser:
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
        user_id  : str = payload.get('user_id')
        email    : str = payload.get('email')
        username : str = payload.get('username')
        role     : str = payload.get('role', 'member')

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