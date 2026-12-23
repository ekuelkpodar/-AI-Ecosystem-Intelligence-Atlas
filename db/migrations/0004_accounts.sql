-- Tables required by Better Auth 1.7 (generated with its own migration tool, column names unchanged), under our own names.
-- The app leaves "email" as a placeholder and never fills image, ipAddress, userAgent or any token column.
CREATE TABLE auth_users (
  "id" text NOT NULL PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL,
  "image" text,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE auth_sessions (
  "id" text NOT NULL PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES auth_users ("id") ON DELETE CASCADE
);
CREATE INDEX "auth_sessions_userId_idx" ON auth_sessions ("userId");
CREATE TABLE auth_accounts (
  "id" text NOT NULL PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES auth_users ("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL
);
CREATE INDEX "auth_accounts_userId_idx" ON auth_accounts ("userId");
CREATE TABLE auth_verifications (
  "id" text NOT NULL PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "auth_verifications_identifier_idx" ON auth_verifications ("identifier");

CREATE TABLE user_progress (
  user_id text PRIMARY KEY REFERENCES auth_users ("id") ON DELETE CASCADE,
  revision integer NOT NULL,
  state json NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
