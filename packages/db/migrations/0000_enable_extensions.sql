-- Custom SQL migration file, put your code below! --

-- Case-insensitive text for email columns (users.email, invitations.email).
-- Must run before the table migration that declares `citext` columns.
CREATE EXTENSION IF NOT EXISTS "citext";