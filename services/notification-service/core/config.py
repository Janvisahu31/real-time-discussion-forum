from decouple import config

class Settings:
    DEBUG           : bool  = config('DEBUG', default=False, cast=bool)
    SECRET_KEY      : str   = config('SECRET_KEY')

    DB_HOST         : str   = config('DB_HOST', default='localhost')
    DB_PORT         : str   = config('DB_PORT', default='5432')
    DB_NAME         : str   = config('DB_NAME')
    DB_USER         : str   = config('DB_USER')
    DB_PASSWORD     : str   = config('DB_PASSWORD')
    DB_SCHEMA       : str   = config('DB_SCHEMA', default='notifications_schema')

    REDIS_URL       : str   = config('REDIS_URL', default='redis://localhost:6379/0')
    REDIS_CHANNEL   : str   = config('REDIS_CHANNEL', default='stacktalk_notifications')

    JWT_SECRET_KEY  : str   = config('JWT_SECRET_KEY')
    JWT_ALGORITHM   : str   = config('JWT_ALGORITHM', default='HS256')

    CORS_ORIGINS    : list  = config('CORS_ORIGINS', default='http://localhost:5173').split(',')

    @property
    def DATABASE_URL(self) -> str:
        return (
            f"postgresql+asyncpg://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

settings = Settings()