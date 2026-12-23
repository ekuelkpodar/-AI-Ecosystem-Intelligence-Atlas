/**
 * Optional accounts (Better Auth, GitHub sign-in). Off unless every variable below is set; guest mode is the default.
 *
 * We keep as little as possible: GitHub is asked for no scopes, so it returns public profile data only, and from that
 * we store the account number and username. No email address, avatar, OAuth token, IP address or browser details.
 */
import { betterAuth } from "better-auth";
import type { NextRequest } from "next/server";
import { pool } from "../db/pool";

const REQUIRED = ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"] as const;
let warned = false;

export function accountsEnabled(): boolean {
  const missing = REQUIRED.filter((k) => !process.env[k]);
  if (!missing.length && process.env.BETTER_AUTH_SECRET!.length < 32) missing.push("BETTER_AUTH_SECRET");
  // DATABASE_URL alone is a normal setup; any of the others means someone intended to turn accounts on.
  if (missing.length && REQUIRED.some((k) => k !== "DATABASE_URL" && process.env[k]) && !warned) {
    warned = true;
    console.warn(`Accounts stay off. Missing or too short: ${missing.join(", ")} (the secret needs 32 characters).`);
  }
  return missing.length === 0;
}

function build() {
  return betterAuth({
    database: pool(),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    telemetry: { enabled: false },
    user: { modelName: "auth_users" },
    session: { modelName: "auth_sessions" },
    account: { modelName: "auth_accounts", accountLinking: { enabled: false } },
    verification: { modelName: "auth_verifications" },
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
        disableDefaultScope: true,
        // Better Auth needs a unique email. `.invalid` is reserved and can never receive mail.
        mapProfileToUser: (p) => ({ name: p.login, email: `github-${p.id}@users.invalid`, emailVerified: false, image: undefined }),
      },
    },
    databaseHooks: {
      account: {
        create: { before: async (a) => ({ data: { ...a, ...NO_TOKENS } }) },
        update: { before: async (a) => ({ data: { ...a, ...NO_TOKENS } }) },
      },
      session: { create: { before: async (s) => ({ data: { ...s, ipAddress: null, userAgent: null } }) } },
    },
    // The route applies this app's own per-address limit, which stores nothing.
    rateLimit: { enabled: false },
    // Set explicitly: when left out, the library skips both checks if NODE_ENV is "test" or a variable named TEST is truthy.
    advanced: { ipAddress: { disableIpTracking: true }, disableOriginCheck: false, disableCSRFCheck: false },
  });
}
const NO_TOKENS = { accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null };

let instance: { key: string; auth: ReturnType<typeof build> } | null = null;
/** Call only when accountsEnabled(). */
export function authServer() {
  const key = REQUIRED.map((k) => process.env[k]).join("\n");
  if (instance?.key !== key) instance = { key, auth: build() };
  return instance.auth;
}

export interface AccountUser { id: string; name: string; created_at: string }

/** The signed-in user, from the session cookie only. Nothing in a request body or URL can choose the user. */
export async function currentUser(req: NextRequest): Promise<AccountUser | null> {
  const s = await authServer().api.getSession({ headers: req.headers });
  return s ? { id: s.user.id, name: s.user.name, created_at: s.user.createdAt.toISOString() } : null;
}
