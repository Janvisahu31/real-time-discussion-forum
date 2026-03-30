CREATE SCHEMA IF NOT EXISTS auth_schema;
CREATE SCHEMA IF NOT EXISTS users_schema;
CREATE SCHEMA IF NOT EXISTS threads_schema;
CREATE SCHEMA IF NOT EXISTS notifications_schema;
CREATE SCHEMA IF NOT EXISTS search_schema;


GRANT ALL PRIVILEGES ON SCHEMA auth_schema TO stacktalk_user;
GRANT ALL PRIVILEGES ON SCHEMA users_schema TO stacktalk_user;
GRANT ALL PRIVILEGES ON SCHEMA threads_schema TO stacktalk_user;
GRANT ALL PRIVILEGES ON SCHEMA notifications_schema TO stacktalk_user;
GRANT ALL PRIVILEGES ON SCHEMA search_schema TO stacktalk_user;